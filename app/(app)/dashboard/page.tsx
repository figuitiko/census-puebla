import { Download } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExportAllPdfs } from "@/features/reports/components/export-all-pdfs";
import { DashboardShell } from "@/features/dashboard/components/dashboard-shell";
import { RegistryTable } from "@/features/dashboard/components/registry-table";
import { StatTile, formatPercent } from "@/features/dashboard/components/stat-tile";
import { StatusChart } from "@/features/dashboard/components/status-chart";
import { UnitMap } from "@/features/dashboard/components/unit-map-lazy";
import { filtersToQuery, parseFilters } from "@/features/dashboard/filters";
import { computeMetrics, stateByAssignee, stateTotals } from "@/features/dashboard/metrics";
import { getCampaignRows } from "@/features/dashboard/queries";
import { applyFilters, filterOptions, searchRows } from "@/features/dashboard/rows";
import { ListSearch, PaginationNav } from "@/components/list-controls";
import { requireUser } from "@/lib/dal";
import { PAGE_SIZE, paginate, parseQuery } from "@/lib/pagination";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  // Encuestadores only get their own list; ADMIN, COORDINADOR and VISOR see all data.
  if (user.role === "ENCUESTADOR") redirect("/campo");

  const data = await getCampaignRows();
  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 p-6">
        <h1 className="text-2xl font-semibold">Tablero</h1>
        <p className="text-sm text-muted-foreground">Todavía no hay campaña configurada.</p>
      </div>
    );
  }

  const params = await searchParams;
  // Only ADMIN sees anything about sent / approved cedulas. Everyone else gets no state info and no state filter.
  const showProgress = user.role === "ADMIN";
  const filters = showProgress ? parseFilters(params) : { ...parseFilters(params), state: null };
  const rows = applyFilters(data.rows, filters);
  const exportQuery = filtersToQuery(filters);
  // Search and pages only scope the registry table: metrics, chart, map and exports keep the page filters.
  const q = parseQuery(params.q);
  const found = searchRows(rows, q);
  const { page, pageCount, skip } = paginate(params.page, found.length);
  const tableRows = found.slice(skip, skip + PAGE_SIZE);
  const filterParams = Object.fromEntries(new URLSearchParams(exportQuery));
  const { minPhotos } = data.campaign;
  const m = computeMetrics(rows, minPhotos);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Tablero</h1>
        <p className="text-sm text-muted-foreground">
          {data.campaign.name} · {rows.length} de {data.rows.length} unidades
        </p>
      </header>

      <DashboardShell filters={filters} options={filterOptions(data.rows)} showStateFilter={showProgress}>
        {showProgress && (
          <>
          {/* Three DISTINCT metrics. They answer different questions and are never merged. */}
          <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-3">
            <StatTile
              hero
              label="Cobertura"
              value={formatPercent(m.coverage.value)}
              ratio={m.coverage.value}
              caption={
                <>
                  {m.coverage.done} de {m.coverage.of} unidades en alcance enviadas o aprobadas
                  {m.discovered > 0 && ` · ${m.discovered} descubiertas aparte`}
                </>
              }
            />
            <StatTile
              label="Aprobación"
              value={formatPercent(m.approval.value)}
              ratio={m.approval.value}
              caption={`${m.approval.done} aprobadas de ${m.approval.of} que se enviaron alguna vez`}
            />
            <StatTile
              label="Expedientes listos"
              value={formatPercent(m.readiness.value)}
              ratio={m.readiness.value}
              caption={`${m.readiness.done} de ${m.readiness.of} aprobadas y localizadas, con ${minPhotos} fotos y coordenadas`}
            />
          </section>
          </>
        )}

        <section aria-label="Datos recabados" className="grid gap-4 sm:grid-cols-2">
          <StatTile
            label="Viviendas registradas"
            value={m.dwellings.known.toLocaleString("es-MX")}
            caption={
              showProgress ? (
                <>
                  En {m.dwellings.reportedUnits} cédulas enviadas
                  {m.dwellings.unknownUnits > 0 && ` · ${m.dwellings.unknownUnits} sin dato`}
                </>
              ) : undefined
            }
          />
          <StatTile
            label="Avance de fotografías"
            value={formatPercent(m.photos.value)}
            ratio={m.photos.value}
            caption={`${m.photos.done} de ${m.photos.of} fotos requeridas en unidades localizadas`}
          />
        </section>

        {showProgress && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estado de las unidades por encuestador</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusChart rows={stateByAssignee(rows)} totals={stateTotals(rows)} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mapa de unidades</CardTitle>
          </CardHeader>
          <CardContent>
            <UnitMap units={rows} showState={showProgress} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">Registro</CardTitle>
            {/* Same filters as the page, so the file matches what is on screen. */}
            <div className="flex items-center gap-2">
              {/* Only started cedulas have a dossier worth exporting; same filters as the table. */}
              <ExportAllPdfs units={rows.filter((row) => row.state !== "NOT_STARTED").map(({ id, folio }) => ({ id, folio }))} />
              <Button asChild variant="outline" size="sm">
                <a href={`/api/reports/registry${exportQuery}`} download>
                  <Download /> Exportar XLSX
                </a>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ListSearch
              action={`/dashboard${exportQuery}`}
              q={q}
              placeholder="Buscar folio, conjunto, colonia o encuestador"
              hidden={filterParams}
            />
            <RegistryTable rows={tableRows} minPhotos={minPhotos} showState={showProgress} />
            <PaginationNav basePath="/dashboard" q={q} page={page} pageCount={pageCount} extra={filterParams} scroll={false} />
          </CardContent>
        </Card>
      </DashboardShell>

      {user.role === "VISOR" && (
        <p className="text-xs text-muted-foreground">
          Vista de solo lectura con todos los datos, incluidas las cédulas aún no aprobadas.{" "}
          <Link href="/" className="underline">
            Inicio
          </Link>
        </p>
      )}
    </div>
  );
}
