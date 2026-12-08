import { getCampaign } from "@/lib/campaign";
import {
  GREEN_CONDITION_LABELS,
  ORG_FIGURE_LABELS,
  PRIVATE_UNIT_LABELS,
  SOURCE_LABELS,
} from "@/lib/catalogs";
import { capitalizeName } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export type BarItem = { key: string; label: string; value: number };

export type TimelinePoint = {
  /** YYYY-MM-DD in the campaign timezone */
  day: string;
  /** Cumulative cedulas sent. null = future day. */
  sent: number | null;
  /** Cumulative cedulas approved. null = future day. */
  approved: number | null;
  /** Linear pace needed to cover every in-scope unit by the campaign end. */
  target: number;
};

export type AuthorQuality = { key: string; label: string; approved: number; returned: number };

export type Analytics = {
  campaignName: string;
  /** SUBMITTED + APPROVED: the base of every content chart. RETURNED is being corrected, DRAFT is unfinished. */
  reportedUnits: number;
  timeline: TimelinePoint[];
  quality: {
    /** Return decisions over all review decisions. */
    returnRate: { done: number; of: number; value: number | null };
    /** Approved cedulas that were never returned, over approved. */
    firstPass: { done: number; of: number; value: number | null };
    /** Mean hours from the last submit to the approval, over approved cedulas. */
    avgReviewHours: number | null;
    byAuthor: AuthorQuality[];
  };
  dwellingsByJunta: BarItem[];
  dwellingsOtherJuntas: number;
  dwellingsTotal: number;
  greenCondition: BarItem[];
  greenAreasTotal: number;
  privateUnits: BarItem[];
  orgFigures: BarItem[];
  sources: BarItem[];
  docEvidence: BarItem[];
};

const DAY_MS = 86_400_000;
const MAX_DAYS = 400;
const TOP_JUNTAS = 10;

const ratio = (n: number, d: number) => (d === 0 ? null : n / d);

const dayKey = (date: Date, timezone: string) => date.toLocaleDateString("en-CA", { timeZone: timezone });
const utcKey = (date: Date) => date.toISOString().slice(0, 10);

function tally<T extends string>(values: T[], labels: Record<T, string>): BarItem[] {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return (Object.keys(labels) as T[])
    .map((key) => ({ key, label: labels[key], value: counts.get(key) ?? 0 }))
    .sort((a, b) => b.value - a.value);
}

function buildTimeline(args: {
  startsOn: Date;
  endsOn: Date;
  timezone: string;
  inScope: number;
  sentDays: string[];
  approvedDays: string[];
}): TimelinePoint[] {
  const { startsOn, endsOn, timezone, inScope, sentDays, approvedDays } = args;
  const start = utcKey(startsOn);
  const today = dayKey(new Date(), timezone);
  const lastEvent = [...sentDays, ...approvedDays].sort().at(-1) ?? start;
  const plannedEnd = utcKey(endsOn) < start ? start : utcKey(endsOn);
  // Never hide real progress: stretch the axis if the campaign overruns its end date.
  const end = [plannedEnd, today < plannedEnd ? plannedEnd : today, lastEvent].sort().at(-1)!;

  const days: string[] = [];
  for (
    let t = new Date(`${start}T00:00:00Z`).getTime();
    days.length < MAX_DAYS && utcKey(new Date(t)) <= end;
    t += DAY_MS
  ) {
    days.push(utcKey(new Date(t)));
  }

  const plannedLast = days.indexOf(plannedEnd);
  const span = Math.max(1, plannedLast === -1 ? days.length - 1 : plannedLast);
  const upTo = (events: string[], day: string) => events.filter((e) => e <= day).length;

  return days.map((day, i) => ({
    day,
    sent: day <= today ? upTo(sentDays, day) : null,
    approved: day <= today ? upTo(approvedDays, day) : null,
    target: Math.round(Math.min(1, i / span) * inScope * 10) / 10,
  }));
}

export async function getAnalytics(): Promise<Analytics | null> {
  const campaign = await getCampaign();
  if (!campaign) return null;

  const [inScope, submissions] = await Promise.all([
    prisma.campaignUnit.count({ where: { campaignId: campaign.id, inScope: true } }),
    prisma.censusSubmission.findMany({
      where: { unit: { campaignId: campaign.id }, status: { not: "DRAFT" } },
      select: {
        status: true,
        submittedAt: true,
        approvedAt: true,
        dwellings: true,
        otherUnits: true,
        greenAreas: true,
        greenAreaCount: true,
        greenCondition: true,
        source: true,
        hasDocEvidence: true,
        author: { select: { id: true, name: true } },
        unit: { select: { complex: { select: { juntaAuxiliar: true } } } },
        privateUnits: { select: { type: true, quantity: true } },
        orgFigures: { select: { figure: true } },
        reviews: { select: { decision: true } },
      },
    }),
  ]);

  const reported = submissions.filter((s) => s.status === "SUBMITTED" || s.status === "APPROVED");
  const approved = submissions.filter((s) => s.status === "APPROVED");

  // --- Pace -----------------------------------------------------------------
  const timeline = buildTimeline({
    startsOn: campaign.startsOn,
    endsOn: campaign.endsOn,
    timezone: campaign.timezone,
    inScope,
    sentDays: submissions.flatMap((s) => (s.submittedAt ? [dayKey(s.submittedAt, campaign.timezone)] : [])),
    approvedDays: approved.flatMap((s) => (s.approvedAt ? [dayKey(s.approvedAt, campaign.timezone)] : [])),
  });

  // --- Review quality ---------------------------------------------------------
  const decisions = submissions.flatMap((s) => s.reviews.map((r) => r.decision));
  const returns = decisions.filter((d) => d === "RETURNED").length;
  const firstPass = approved.filter((s) => !s.reviews.some((r) => r.decision === "RETURNED")).length;
  const turnarounds = approved.flatMap((s) =>
    s.submittedAt && s.approvedAt ? [(s.approvedAt.getTime() - s.submittedAt.getTime()) / 3_600_000] : [],
  );

  const authors = new Map<string, AuthorQuality>();
  for (const s of submissions) {
    const entry = authors.get(s.author.id) ?? {
      key: s.author.id,
      label: capitalizeName(s.author.name),
      approved: 0,
      returned: 0,
    };
    for (const r of s.reviews) {
      if (r.decision === "APPROVED") entry.approved++;
      else entry.returned++;
    }
    authors.set(s.author.id, entry);
  }
  const byAuthor = [...authors.values()]
    .filter((a) => a.approved + a.returned > 0)
    .sort((a, b) => b.approved + b.returned - (a.approved + a.returned) || a.label.localeCompare(b.label, "es"));

  // --- Dwellings by junta auxiliar ----------------------------------------------
  const byJunta = new Map<string, number>();
  for (const s of reported) {
    if (s.dwellings === null) continue;
    const junta = s.unit.complex.juntaAuxiliar?.trim() || "Sin junta auxiliar";
    byJunta.set(junta, (byJunta.get(junta) ?? 0) + s.dwellings);
  }
  const juntas = [...byJunta]
    .map(([label, value]) => ({ key: label, label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "es"));
  const dwellingsTotal = juntas.reduce((acc, j) => acc + j.value, 0);

  // --- Green areas ----------------------------------------------------------------
  const withGreen = reported.filter((s) => s.greenAreas === "YES");

  // --- Private non-residential units (field 12) -----------------------------------
  const privateTotals = new Map<keyof typeof PRIVATE_UNIT_LABELS, number>();
  for (const s of reported)
    for (const p of s.privateUnits) privateTotals.set(p.type, (privateTotals.get(p.type) ?? 0) + (p.quantity ?? 0));

  // --- Documents ------------------------------------------------------------------------
  const docCounts = { yes: 0, no: 0, unknown: 0 };
  for (const s of reported) {
    if (s.hasDocEvidence === true) docCounts.yes++;
    else if (s.hasDocEvidence === false) docCounts.no++;
    else docCounts.unknown++;
  }

  return {
    campaignName: campaign.name,
    reportedUnits: reported.length,
    timeline,
    quality: {
      returnRate: { done: returns, of: decisions.length, value: ratio(returns, decisions.length) },
      firstPass: { done: firstPass, of: approved.length, value: ratio(firstPass, approved.length) },
      avgReviewHours: turnarounds.length ? turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length : null,
      byAuthor,
    },
    dwellingsByJunta: juntas.slice(0, TOP_JUNTAS),
    dwellingsOtherJuntas: Math.max(0, juntas.length - TOP_JUNTAS),
    dwellingsTotal,
    greenCondition: tally(
      withGreen.flatMap((s) => (s.greenCondition ? [s.greenCondition] : [])),
      GREEN_CONDITION_LABELS,
    ),
    greenAreasTotal: withGreen.reduce((acc, s) => acc + (s.greenAreaCount ?? 0), 0),
    privateUnits: (Object.keys(PRIVATE_UNIT_LABELS) as (keyof typeof PRIVATE_UNIT_LABELS)[]).map((key) => ({
      key,
      label: PRIVATE_UNIT_LABELS[key],
      value: privateTotals.get(key) ?? 0,
    })),
    orgFigures: tally(
      reported.flatMap((s) => s.orgFigures.map((o) => o.figure)),
      ORG_FIGURE_LABELS,
    ),
    sources: tally(
      reported.flatMap((s) => (s.source ? [s.source] : [])),
      SOURCE_LABELS,
    ),
    docEvidence: [
      { key: "yes", label: "Con respaldo documental", value: docCounts.yes },
      { key: "no", label: "Sin respaldo", value: docCounts.no },
      { key: "unknown", label: "Sin dato", value: docCounts.unknown },
    ],
  };
}
