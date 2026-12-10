import Link from "next/link";
import { StatusFilter } from "./status-filter";
import { ListSearch, PaginationNav } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { countPendingReviews, listReviewQueue, REVIEW_STATUSES } from "@/features/review/queries";
import { STATUS_LABELS } from "@/lib/catalogs";
import { requireCan } from "@/lib/dal";
import { capitalizeName } from "@/lib/format";
import { paginate, parseQuery } from "@/lib/pagination";

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  await requireCan("submission:review");
  const params = await searchParams;
  const q = parseQuery(params.q);
  // Whitelist the URL input: anything unknown means "all".
  const status = REVIEW_STATUSES.find((value) => value === params.status);
  // The queue is capped (QUEUE_LIMIT) and sorted in memory by status rank, so it is sliced here, not in SQL.
  const [fullQueue, pending] = await Promise.all([listReviewQueue(q, status), countPendingReviews()]);
  const { page, pageCount, skip, take } = paginate(params.page, fullQueue.length);
  const queue = fullQueue.slice(skip, skip + take);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Revisión</h1>
        <p className="text-sm text-muted-foreground">{pending} pendientes de revisar</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <ListSearch action="/review" q={q} placeholder="Buscar por conjunto…" hidden={status ? { status } : {}} />
        <StatusFilter
          q={q}
          status={status ?? ""}
          options={REVIEW_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }))}
        />
      </div>

      {queue.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {q || status ? "Sin resultados con esos filtros" : "Todavía no hay cédulas enviadas."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Folio</TableHead>
              <TableHead>Conjunto</TableHead>
              <TableHead>Encuestador</TableHead>
              <TableHead>Enviada</TableHead>
              <TableHead>Fotos</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.map(({ id, folio, complex, submission }) => (
              <TableRow key={id}>
                <TableCell className="font-mono">
                  <Link href={`/review/${id}`} className="underline">
                    {folio}
                  </Link>
                </TableCell>
                <TableCell className="font-medium">{complex.name}</TableCell>
                <TableCell>{capitalizeName(submission.author.name)}</TableCell>
                <TableCell>{submission.submittedAt?.toLocaleDateString("es-MX") ?? "—"}</TableCell>
                <TableCell>{submission._count.evidence}</TableCell>
                <TableCell>
                  <Badge variant={submission.status === "SUBMITTED" ? "default" : "secondary"}>
                    {STATUS_LABELS[submission.status]}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <PaginationNav basePath="/review" q={q} page={page} pageCount={pageCount} extra={status ? { status } : {}} />
    </div>
  );
}
