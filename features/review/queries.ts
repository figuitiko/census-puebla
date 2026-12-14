import { getCampaign } from "@/lib/campaign";
import { paginate } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export async function countPendingReviews() {
  const campaign = await getCampaign();
  if (!campaign) return 0;
  return prisma.campaignUnit.count({ where: { campaignId: campaign.id, submission: { status: "SUBMITTED" } } });
}

export const REVIEW_STATUSES = ["SUBMITTED", "RETURNED", "APPROVED"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/**
 * Everything past DRAFT, ordered by folio (zero-padded, so the text order is the numeric order) and paginated
 * in SQL. The estado filter is how a reviewer isolates what is pending.
 */
export async function listReviewQueue(query: { q: string; status?: ReviewStatus; page: string | string[] | undefined }) {
  const campaign = await getCampaign();
  if (!campaign) return { rows: [], total: 0, page: 1, pageCount: 1 };

  const where = {
    campaignId: campaign.id,
    submission: { status: query.status ?? { not: "DRAFT" as const } },
    ...(query.q && { complex: { name: { contains: query.q, mode: "insensitive" as const } } }),
  };
  const total = await prisma.campaignUnit.count({ where });
  const { page, pageCount, skip, take } = paginate(query.page, total);

  const found = await prisma.campaignUnit.findMany({
    where,
    select: {
      id: true,
      folio: true,
      complex: { select: { name: true, colonia: true } },
      submission: {
        select: {
          status: true,
          submittedAt: true,
          author: { select: { name: true } },
          _count: { select: { evidence: { where: { kind: "PHOTO", status: "CONFIRMED" } } } },
        },
      },
    },
    orderBy: { folio: "asc" },
    skip,
    take,
  });

  const rows = found.flatMap((row) => (row.submission ? [{ ...row, submission: row.submission }] : []));
  return { rows, total, page, pageCount };
}

export function getReviewHistory(submissionId: string) {
  return prisma.review.findMany({
    where: { submissionId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      decision: true,
      comment: true,
      createdAt: true,
      reviewer: { select: { name: true } },
    },
  });
}
