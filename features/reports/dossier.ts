import { getCapture, type CaptureData } from "@/features/census/queries";

export type Dossier = {
  capture: CaptureData;
};

export async function getDossier(unitId: string): Promise<Dossier | null> {
  const capture = await getCapture(unitId);
  if (!capture) return null;
  return { capture };
}
