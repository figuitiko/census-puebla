"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/dal";
import { can } from "@/lib/permissions";
import { CONFLICT as EDIT_CONFLICT, isConflict, persistCedula } from "@/features/census/persist";
import { cedulaSchema, normalize, submitIssues } from "@/features/census/schema";
import { prisma } from "@/lib/prisma";

export type ReviewResult = { ok: true } | { ok: false; error: string };

const CONFLICT = "Esta cédula cambió desde que la abriste. Recargá la página.";
const MAX_COMMENT = 2000;

/**
 * Approve or return a SUBMITTED cedula. Returning REQUIRES a comment (the encuestador needs to know
 * what to fix). The status change and the Review row share one transaction guarded by `version`.
 */
export async function reviewCedula(
  unitId: string,
  expectedVersion: number,
  decision: "APPROVED" | "RETURNED",
  comment: string,
): Promise<ReviewResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Tu sesión venció, volvé a iniciar sesión" };
  if (!can(user, "submission:review")) return { ok: false, error: "No tenés permiso para revisar" };

  if (decision !== "APPROVED" && decision !== "RETURNED") return { ok: false, error: "Decisión inválida" };
  const text = comment.trim().slice(0, MAX_COMMENT);
  if (decision === "RETURNED" && !text) {
    return { ok: false, error: "El comentario es obligatorio al devolver" };
  }

  const submission = await prisma.censusSubmission.findUnique({
    where: { unitId },
    select: { id: true, status: true, version: true },
  });
  if (!submission) return { ok: false, error: "Cédula no encontrada" };
  if (submission.status !== "SUBMITTED") return { ok: false, error: "Esta cédula no está pendiente de revisión" };
  if (submission.version !== expectedVersion) return { ok: false, error: CONFLICT };

  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.censusSubmission.updateMany({
        where: { id: submission.id, version: expectedVersion, status: "SUBMITTED" },
        data: {
          status: decision,
          approvedAt: decision === "APPROVED" ? new Date() : null,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new Error("CONFLICT");

      await tx.review.create({
        data: { submissionId: submission.id, reviewerId: user.id, decision, comment: text || null },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "CONFLICT") return { ok: false, error: CONFLICT };
    throw error;
  }

  revalidatePath("/review");
  revalidatePath("/campo");
  return { ok: true };
}

/**
 * A reviewer corrects the ANSWERS of a cedula that is waiting for review (the author and status do not change).
 * Same validation as a submit: a SUBMITTED cedula must stay complete, so a correction cannot blank a required
 * answer. Photos are corrected separately (authorizeEvidence). Guarded by `version`.
 */
export async function correctCedula(unitId: string, expectedVersion: number, input: unknown): Promise<ReviewResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Tu sesión venció, volvé a iniciar sesión" };
  if (!can(user, "submission:review")) return { ok: false, error: "No tenés permiso para corregir" };

  const unit = await prisma.campaignUnit.findUnique({
    where: { id: unitId },
    select: { id: true, complexId: true, assignedToId: true, submission: { select: { id: true, status: true, version: true } } },
  });
  if (!unit?.submission) return { ok: false, error: "Cédula no encontrada" };
  if (unit.submission.status !== "SUBMITTED") return { ok: false, error: "Solo se corrigen cédulas pendientes de revisión" };
  if (unit.submission.version !== expectedVersion) return { ok: false, error: EDIT_CONFLICT };

  const parsed = cedulaSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const values = normalize(parsed.data);

  const issues = submitIssues(values);
  if (issues.length > 0) return { ok: false, error: issues[0].message };

  try {
    await persistCedula({ ...unit, submission: unit.submission }, user.id, values);
  } catch (error) {
    if (isConflict(error)) return { ok: false, error: EDIT_CONFLICT };
    throw error;
  }

  revalidatePath(`/review/${unitId}`);
  revalidatePath("/review");
  return { ok: true };
}
