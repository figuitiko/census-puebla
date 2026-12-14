"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SectionA, SectionB, SectionC, SectionD, SectionE } from "@/features/census/components/sections";
import { STEPS, type CedulaValues } from "@/features/census/schema";
import { correctCedula } from "../actions";

type Props = {
  unitId: string;
  version: number;
  initialValues: CedulaValues;
  folio: string;
  visitedAt: string | null;
  responsible: string;
  /** Server-rendered read-only view, shown until the reviewer starts editing. */
  summary: ReactNode;
};

/** Read-only summary with an "Editar" switch that swaps it for the same section fields the encuestador uses. */
export function CedulaEditor({ unitId, version, initialValues, folio, visitedAt, responsible, summary }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState(initialValues);

  function set<K extends keyof CedulaValues>(key: K, value: CedulaValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setBusy(true);
    const result = await correctCedula(unitId, version, values);
    setBusy(false);
    if (!result.ok) return toast.error(result.error);

    toast.success("Correcciones guardadas");
    setEditing(false);
    router.refresh(); // new version for the approve/return form
  }

  function cancel() {
    setValues(initialValues);
    setEditing(false);
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil /> Corregir datos
          </Button>
        </div>
        {summary}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset disabled={busy} className="flex flex-col gap-8">
        {[
          <SectionA key="A" values={values} set={set} folio={folio} visitedAt={visitedAt} responsible={responsible} />,
          <SectionB key="B" values={values} set={set} />,
          <SectionC key="C" values={values} set={set} />,
          <SectionD key="D" values={values} set={set} />,
          // Photos are corrected in their own block below, so the slot stays empty here.
          <SectionE key="E" values={values} set={set} photos={null} />,
        ].map((section, index) => (
          <section key={STEPS[index].key} className="flex flex-col gap-4 rounded-lg border p-4">
            <h2 className="text-base font-semibold">
              {STEPS[index].key}. {STEPS[index].title}
            </h2>
            {section}
          </section>
        ))}
      </fieldset>
      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-background py-3">
        <Button type="button" variant="outline" disabled={busy} onClick={cancel}>
          Cancelar
        </Button>
        <Button type="button" disabled={busy} onClick={() => void save()}>
          {busy ? "Guardando…" : "Guardar correcciones"}
        </Button>
      </div>
    </div>
  );
}
