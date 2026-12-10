import Link from "next/link";
import { getCampaign, toDateInput } from "@/lib/campaign";
import { can } from "@/lib/permissions";
import { requireCan } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateUnitDialog } from "./create-unit-dialog";
import { EditUnitDialog } from "./edit-unit-dialog";
import { UnitAssignment } from "./unit-assignment";

const PAGE_SIZE = 10;

export default async function UnitsPage({ searchParams }: PageProps<"/units">) {
  const user = await requireCan("unit:assign");
  const campaign = await getCampaign();

  if (!campaign) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">Unidades</h1>
        <p className="text-sm text-muted-foreground">
          Todavía no hay campaña.{" "}
          {can(user, "admin:manage") && (
            <Link href="/admin/campaign" className="underline">
              Crearla
            </Link>
          )}
        </p>
      </div>
    );
  }

  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const where = {
    campaignId: campaign.id,
    ...(q && { complex: { name: { contains: q, mode: "insensitive" as const } } }),
  };
  const href = (target: number) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/units?${text}` : "/units";
  };

  const total = await prisma.campaignUnit.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const raw = Number(params.page);
  // Whitelist the URL input: junk or out-of-range falls back to a valid page instead of an empty table.
  const page = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), pageCount) : 1;

  const [units, encuestadores] = await Promise.all([
    prisma.campaignUnit.findMany({
      where,
      include: { complex: true },
      orderBy: { folio: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.user.findMany({
      where: { role: "ENCUESTADOR", active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const canEdit = can(user, "admin:manage");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Unidades</h1>
          <p className="text-sm text-muted-foreground">
            {campaign.name} · {total} {q ? "resultados" : "unidades"}
          </p>
        </div>
        {canEdit && <CreateUnitDialog />}
      </header>

      {/* Plain GET form: no client JS, the query lives in the URL (shareable, back button works). Omitting
          `page` resets to page 1 on every new search. */}
      <form action="/units" className="flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por conjunto…" aria-label="Buscar por conjunto" className="max-w-sm" />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
        {q && (
          <Button asChild variant="ghost">
            <Link href="/units">Limpiar</Link>
          </Button>
        )}
      </form>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Folio</TableHead>
            <TableHead>Conjunto</TableHead>
            <TableHead>Asignación y fecha</TableHead>
            {canEdit && <TableHead className="w-12" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {units.length === 0 && (
            <TableRow>
              <TableCell colSpan={canEdit ? 4 : 3} className="py-8 text-center text-muted-foreground">
                {q ? `Sin resultados para “${q}”` : "Todavía no hay unidades"}
              </TableCell>
            </TableRow>
          )}
          {units.map((unit) => (
            <TableRow key={unit.id}>
              <TableCell className="align-top">
                <div className="flex flex-col items-start gap-1">
                  <span className="font-mono">{unit.folio}</span>
                  {!unit.inScope && <Badge variant="secondary">Descubierta</Badge>}
                </div>
              </TableCell>
              <TableCell className="max-w-72 whitespace-normal align-top">
                <div className="font-medium">{unit.complex.name}</div>
                <div className="text-xs text-muted-foreground">
                  {[unit.complex.colonia, unit.complex.juntaAuxiliar].filter(Boolean).join(" · ") || "—"}
                </div>
              </TableCell>
              <TableCell>
                <UnitAssignment
                  unitId={unit.id}
                  assigneeId={unit.assignedToId}
                  plannedDate={toDateInput(unit.plannedDate)}
                  encuestadores={encuestadores}
                />
              </TableCell>
              {canEdit && (
                <TableCell>
                  <EditUnitDialog
                    unitId={unit.id}
                    folio={unit.folio}
                    inScope={unit.inScope}
                    complex={{
                      name: unit.complex.name,
                      address: unit.complex.address,
                      juntaAuxiliar: unit.complex.juntaAuxiliar,
                      colonia: unit.complex.colonia,
                    }}
                  />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {pageCount > 1 && (
        <nav aria-label="Paginación" className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Página {page} de {pageCount}
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={href(page - 1)} aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none opacity-50" : ""}>
                Anterior
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={href(page + 1)} aria-disabled={page >= pageCount} className={page >= pageCount ? "pointer-events-none opacity-50" : ""}>
                Siguiente
              </Link>
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
