import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCapture } from "@/features/census/queries";
import { EvidenceGrid } from "@/features/evidence/components/evidence-grid";
import { CedulaEditor } from "@/features/review/components/cedula-editor";
import { CedulaSummary } from "@/features/review/components/cedula-summary";
import { ReviewForm } from "@/features/review/components/review-form";
import { ReviewPhotos } from "@/features/review/components/review-photos";
import { ReviewHistory } from "@/features/review/components/review-history";
import { getReviewHistory } from "@/features/review/queries";
import { STATUS_LABELS } from "@/lib/catalogs";
import { requireCan } from "@/lib/dal";

export default async function ReviewDetailPage(props: PageProps<"/review/[unitId]">) {
  await requireCan("submission:review");
  const { unitId } = await props.params;

  const capture = await getCapture(unitId);
  // A unit with no submission, or one still being drafted, has nothing to review yet.
  if (!capture || !capture.submissionId || capture.version === null || capture.status === "DRAFT") notFound();

  const history = await getReviewHistory(capture.submissionId);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-2">
        <Link href="/review" className="text-sm text-muted-foreground underline">
          ← Volver a la cola
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">{capture.folio}</p>
            <h1 className="text-2xl font-semibold">{capture.values.name}</h1>
            <p className="text-sm text-muted-foreground">
              {capture.authorName}
              {capture.submittedAt && ` · enviada ${capture.submittedAt.toLocaleString("es-MX")}`}
            </p>
          </div>
          <Badge variant={capture.status === "APPROVED" ? "default" : "secondary"}>
            {STATUS_LABELS[capture.status]}
          </Badge>
        </div>
      </header>

      {capture.status === "SUBMITTED" ? (
        <ReviewForm unitId={capture.unitId} version={capture.version} />
      ) : (
        <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
          Esta cédula ya fue revisada ({STATUS_LABELS[capture.status].toLowerCase()}).
        </p>
      )}

      {(() => {
        const summary = (
          <CedulaSummary
            values={capture.values}
            folio={capture.folio}
            responsible={capture.authorName ?? "—"}
            visitedAt={capture.visitedAt}
          />
        );
        // Corrections only while the cedula waits for review, like the photos.
        return capture.status === "SUBMITTED" ? (
          <CedulaEditor
            unitId={capture.unitId}
            version={capture.version}
            initialValues={capture.values}
            folio={capture.folio}
            visitedAt={capture.visitedAt?.toISOString() ?? null}
            responsible={capture.authorName ?? "—"}
            summary={summary}
          />
        ) : (
          summary
        );
      })()}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">22. Evidencia fotográfica</h2>
          <div className="flex items-center gap-2">
            {capture.evidence.length > 0 && (
              <Button asChild variant="outline" size="sm">
                <a href={`/api/reports/unidades/${unitId}/photos`} download>
                  <Download /> Descargar todas
                </a>
              </Button>
            )}
            <Badge variant="secondary">
              {capture.evidence.length}/{capture.minPhotos}
            </Badge>
          </div>
        </div>
        {capture.status === "SUBMITTED" ? (
          <ReviewPhotos
            unitId={capture.unitId}
            submissionId={capture.submissionId}
            photos={capture.evidence}
            minPhotos={capture.minPhotos}
            maxPhotos={capture.maxPhotos}
          />
        ) : (
          <EvidenceGrid photos={capture.evidence} />
        )}
      </section>

      {history.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">Historial de revisión</h2>
          <ReviewHistory entries={history} />
        </section>
      )}
    </div>
  );
}
