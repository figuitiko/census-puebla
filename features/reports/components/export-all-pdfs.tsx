"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { zipSync } from "fflate";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Unit = { id: string; folio: string };

const CONCURRENCY = 3; // each PDF is rendered on demand by the server: a few at a time, not all at once

async function fetchPdf(id: string): Promise<Uint8Array | null> {
  // One retry: a cold lambda or a blip should not cost the user a missing file.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`/api/reports/unidades/${id}/pdf`);
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
    } catch {
      // fall through to the retry
    }
  }
  return null;
}

/**
 * Builds one ZIP with every unit's dossier PDF. Driven from the browser (one request per PDF, reusing the
 * per-unit route) instead of one big server request: a single request would hit the function time limit and
 * the 4.5MB response cap long before ~100 PDFs are done, and a client loop also gives a real progress count.
 */
export function ExportAllPdfs({ units }: { units: Unit[] }) {
  const [progress, setProgress] = useState<number | null>(null);

  async function run() {
    const files: Record<string, Uint8Array> = {};
    const failed: string[] = [];
    let next = 0;
    let done = 0;
    setProgress(0);

    async function worker() {
      while (next < units.length) {
        const unit = units[next++];
        const pdf = await fetchPdf(unit.id);
        if (pdf) files[`expediente_${unit.folio}.pdf`] = pdf;
        else failed.push(unit.folio);
        setProgress(++done);
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, units.length) }, worker));

    // A partial ZIP would look complete, so the missing folios are written inside it too.
    if (failed.length > 0) {
      files["FALTANTES.txt"] = new TextEncoder().encode(`No se pudieron generar:\n${failed.join("\n")}\n`);
    }
    const zip = zipSync(files, { level: 1 });
    const url = URL.createObjectURL(new Blob([new Uint8Array(zip)], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `expedientes_${new Date().toISOString().slice(0, 10)}.zip`;
    link.click();
    URL.revokeObjectURL(url);

    setProgress(null);
    if (failed.length > 0) toast.error(`${failed.length} PDF no se pudieron generar: ${failed.join(", ")}`);
    else toast.success(`${units.length} PDF descargados`);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={progress !== null || units.length === 0}
      onClick={() => void run()}
    >
      {progress === null ? <Download /> : <Loader2 className="animate-spin" />}
      {progress === null ? "Descargar PDFs" : `Generando ${progress}/${units.length}`}
    </Button>
  );
}
