import { getUser } from "@/lib/dal";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canOpenUnit } from "./queries";

/**
 * Loads the unit and checks the caller may edit its cedula. Returns a result instead of redirecting
 * so server actions AND route handlers can share it.
 */
export async function authorizeEdit(unitId: string) {
  const user = await getUser();
  if (!user) return { ok: false, error: "Tu sesión venció, volvé a iniciar sesión" } as const;

  const unit = await prisma.campaignUnit.findUnique({
    where: { id: unitId },
    select: {
      id: true,
      complexId: true,
      assignedToId: true,
      submission: { select: { id: true, status: true, version: true } },
    },
  });

  if (!unit || !canOpenUnit(user, unit)) return { ok: false, error: "No tenés acceso a esta unidad" } as const;

  const status = unit.submission?.status ?? "DRAFT";
  if (!can(user, "submission:edit", { assigneeId: unit.assignedToId, status })) {
    return { ok: false, error: "Esta cédula ya no se puede editar" } as const;
  }
  return { ok: true, user, unit } as const;
}

/**
 * Who may add or remove PHOTOS. Everyone who can edit the cedula, plus reviewers while the cedula
 * waits for review (so they can fix the evidence themselves instead of returning it). The cedula
 * answers stay locked for them: this only widens photos, not `authorizeEdit`.
 */
export async function authorizeEvidence(unitId: string) {
  const edit = await authorizeEdit(unitId);
  if (edit.ok) return edit;

  const user = await getUser();
  if (!user || !can(user, "submission:review")) return edit;

  const unit = await prisma.campaignUnit.findUnique({
    where: { id: unitId },
    select: {
      id: true,
      complexId: true,
      assignedToId: true,
      submission: { select: { id: true, status: true, version: true } },
    },
  });
  if (!unit || unit.submission?.status !== "SUBMITTED") return edit;
  return { ok: true, user, unit } as const;
}
