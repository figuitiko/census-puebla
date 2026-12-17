import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnalytics } from "@/features/analytics/analytics";
import { BarList } from "@/features/analytics/components/bar-list";
import { ProgressChart } from "@/features/analytics/components/progress-chart";
import { ReviewQualityChart } from "@/features/analytics/components/review-quality-chart";
import { StatTile, formatPercent } from "@/features/dashboard/components/stat-tile";
import { requireUser } from "@/lib/dal";
import { isProgressReportsEnabled } from "@/lib/features";

const formatDuration = (hours: number | null) => {
  if (hours === null) return "—";
  return hours < 48 ? `${Math.round(hours)} h` : `${(hours / 24).toLocaleString("es-MX", { maximumFractionDigits: 1 })} días`;
};

export default async function ReportsPage() {
  const user = await requireUser();
  if (user.role === "ENCUESTADOR") redirect("/campo");

  const data = await getAnalytics();
  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 p-6">
        <h1 className="text-2xl font-semibold">Reportes</h1>
        <p className="text-sm text-muted-foreground">Todavía no hay campaña configurada.</p>
      </div>
    );
  }

  const { quality } = data;
  const n = data.reportedUnits;
  const showProgress = isProgressReportsEnabled();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Reportes</h1>
        {showProgress && (
          <p className="text-sm text-muted-foreground">
            {data.campaignName} · los datos del levantamiento cuentan {n} {n === 1 ? "cédula enviada o aprobada" : "cédulas enviadas o aprobadas"}
          </p>
        )}
      </header>

      {showProgress && (
        <>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Avance de la campaña</CardTitle>
            <CardDescription>Cédulas enviadas y aprobadas acumuladas, contra el ritmo lineal para cubrir todas las unidades en alcance.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProgressChart points={data.timeline} />
          </CardContent>
        </Card>

        <section aria-label="Calidad de la revisión" className="grid gap-4 sm:grid-cols-3">
          <StatTile
            label="Aprobadas a la primera"
            value={formatPercent(quality.firstPass.value)}
            ratio={quality.firstPass.value}
            caption={`${quality.firstPass.done} de ${quality.firstPass.of} aprobadas nunca fueron devueltas`}
          />
          <StatTile
            label="Tasa de devolución"
            value={formatPercent(quality.returnRate.value)}
            ratio={quality.returnRate.value}
            caption={`${quality.returnRate.done} devoluciones en ${quality.returnRate.of} decisiones de revisión`}
          />
          <StatTile
            label="Tiempo de revisión"
            value={formatDuration(quality.avgReviewHours)}
            caption="Promedio desde el último envío hasta la aprobación"
          />
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revisión por encuestador</CardTitle>
            <CardDescription>Decisiones de revisión sobre las cédulas de cada quien. Más devueltas = más retrabajo.</CardDescription>
          </CardHeader>
          <CardContent>
            <ReviewQualityChart rows={quality.byAuthor} />
          </CardContent>
        </Card>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Viviendas por junta auxiliar</CardTitle>
            <CardDescription>
              {data.dwellingsTotal.toLocaleString("es-MX")} viviendas registradas
              {data.dwellingsOtherJuntas > 0 && ` · se muestran las 10 mayores, ${data.dwellingsOtherJuntas} juntas más no aparecen`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.dwellingsByJunta} noun={["vivienda", "viviendas"]} of={data.dwellingsTotal} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estado de las áreas verdes</CardTitle>
            <CardDescription>
              Unidades con áreas verdes, por condición · {data.greenAreasTotal.toLocaleString("es-MX")} áreas en total
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.greenCondition} of={data.greenCondition.reduce((a, i) => a + i.value, 0)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Unidades privadas no habitacionales</CardTitle>
            <CardDescription>Total de locales y oficinas dentro de las unidades habitacionales.</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.privateUnits} noun={["unidad", "unidades"]} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Figuras de organización</CardTitle>
            <CardDescription>Unidades que reportan cada figura (una unidad puede tener varias).</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.orgFigures} of={n} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fuente de la información</CardTitle>
            <CardDescription>De dónde salió el dato de cada cédula.</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.sources} of={data.sources.reduce((a, i) => a + i.value, 0)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Respaldo documental</CardTitle>
            <CardDescription>Cédulas con un documento que sustenta el dato.</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={data.docEvidence} of={n} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
