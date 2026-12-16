"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorizeEdit } from "./authorize";
import { CONFLICT, isConflict, persistCedula } from "./persist";
import { getCapture } from "./queries";
import { cedulaSchema, normalize, submitIssues, type Issue } from "./schema";

export type SaveResult =
  | { ok: true; version: number; submissionId: string }
  | { ok: false; error: string; issues?: Issue[] };

/** Drafts may be incomplete, but every answer present must be well-formed. */
export async function saveCedula(
  unitId: string,
  expectedVersion: number | null,
  input: unknown,
): Promise<SaveResult> {
  const auth = await authorizeEdit(unitId);
  if (!auth.ok) return { ok: false, error: auth.error };
  const { user, unit } = auth;

  const parsed = cedulaSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const v = normalize(parsed.data);

  if ((unit.submission?.version ?? null) !== expectedVersion) return { ok: false, error: CONFLICT };

  try {
    const saved = await persistCedula(unit, user.id, v);

    revalidatePath("/campo");
    return { ok: true, ...saved };
  } catch (error) {
    if (isConflict(error)) return { ok: false, error: CONFLICT };
    throw error;
  }
}

/** Validates what is STORED (not client state) against the submit rules, then locks the cedula. */
export async function submitCedula(unitId: string, expectedVersion: number): Promise<SaveResult> {
  const auth = await authorizeEdit(unitId);
  if (!auth.ok) return { ok: false, error: auth.error };
  const { unit } = auth;

  if (!unit.submission) return { ok: false, error: "Guardá la cédula antes de enviarla" };
  if (unit.submission.status !== "DRAFT" && unit.submission.status !== "RETURNED") {
    return { ok: false, error: "Esta cédula ya fue enviada" };
  }
  if (unit.submission.version !== expectedVersion) return { ok: false, error: CONFLICT };

  const capture = await getCapture(unitId);
  if (!capture) return { ok: false, error: "Unidad no encontrada" };

  const issues = submitIssues(capture.values);
  // Field 25: every unit needs the minimum of confirmed photos.
  // MIN_PHOTOS defaults to CONTRACT_MIN_PHOTOS (lib/campaign-rules.ts); /admin/campaign warns if overridden lower.
  if (capture.evidence.length < capture.minPhotos) {
    issues.push({
      step: 4,
      message: `21. Cargá al menos ${capture.minPhotos} fotos (tenés ${capture.evidence.length})`,
    });
  }
  if (issues.length > 0) {
    return { ok: false, error: "Faltan datos para enviar la cédula", issues };
  }

  const { count } = await prisma.censusSubmission.updateMany({
    where: {
      id: unit.submission.id,
      version: expectedVersion,
      status: { in: ["DRAFT", "RETURNED"] },
    },
    data: { status: "SUBMITTED", submittedAt: new Date(), version: { increment: 1 } },
  });
  if (count === 0) return { ok: false, error: CONFLICT };

  revalidatePath("/campo");
  return { ok: true, version: expectedVersion + 1, submissionId: unit.submission.id };
}
