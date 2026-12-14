import { prisma } from "@/lib/prisma";
import type { CedulaValues } from "./schema";

function submissionData(v: CedulaValues) {
  return {
    dwellings: v.dwellings,
    otherUnits: v.otherUnits,
    greenAreas: v.greenAreas,
    greenAreaCount: v.greenAreaCount,
    greenType: v.greenType,
    greenCondition: v.greenCondition,
    orgNotes: v.orgNotes || null,
    source: v.source,
    hasDocEvidence: v.hasDocEvidence,
    docType: v.docType || null,
    observations: v.observations || null,
  };
}

export const CONFLICT = "Esta cédula cambió desde que la abriste. Recargá la página para ver la versión actual.";

type PersistUnit = {
  id: string;
  complexId: string;
  assignedToId: string | null;
  submission: { id: string; version: number } | null;
};

/**
 * Writes the cedula (complex data + answers + child rows) in one transaction guarded by `version`.
 * Plain module on purpose: a "use server" file would expose every export as a callable action, and this
 * function has no permission check. Callers (author save, reviewer correction) authorize first.
 * Throws Error("CONFLICT") or a P2002 on a lost version race; see `isConflict`.
 */
export async function persistCedula(unit: PersistUnit, actorId: string, v: CedulaValues) {
  return prisma.$transaction(async (tx) => {
    await tx.housingComplex.update({
      where: { id: unit.complexId },
      data: {
        name: v.name,
        address: v.address || null,
        juntaAuxiliar: v.juntaAuxiliar || null,
        colonia: v.colonia || null,
        lat: v.lat,
        lng: v.lng,
      },
    });

    let submissionId: string;
    let nextVersion: number;
    if (unit.submission) {
      const { count } = await tx.censusSubmission.updateMany({
        where: { id: unit.submission.id, version: unit.submission.version },
        data: { ...submissionData(v), version: { increment: 1 } },
      });
      if (count === 0) throw new Error("CONFLICT");
      submissionId = unit.submission.id;
      nextVersion = unit.submission.version + 1;
    } else {
      const created = await tx.censusSubmission.create({
        data: {
          ...submissionData(v),
          unitId: unit.id,
          authorId: unit.assignedToId ?? actorId,
          visitedAt: new Date(), // field 2: set at first save
        },
      });
      submissionId = created.id;
      nextVersion = created.version;
    }

    await tx.privateUnitCount.deleteMany({ where: { submissionId } });
    await tx.organizationSelection.deleteMany({ where: { submissionId } });

    if (v.otherUnits === "YES") {
      await tx.privateUnitCount.createMany({
        data: Object.entries(v.privateUnits).map(([type, quantity]) => ({
          submissionId,
          type: type as keyof typeof v.privateUnits,
          quantity,
        })),
      });
    }
    await tx.organizationSelection.createMany({
      data: v.orgFigures.map((figure) => ({ submissionId, figure })),
    });

    return { version: nextVersion, submissionId };
  });
}

/** Lost the version race, or a concurrent first save hit the unique unitId index. */
export function isConflict(error: unknown) {
  return error instanceof Error && (error.message === "CONFLICT" || (error as { code?: string }).code === "P2002");
}
