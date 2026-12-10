import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Plain GET form: no client JS, the query lives in the URL (shareable, back button works). Omitting `page`
 * resets to page 1 on every new search.
 */
export function ListSearch({ action, q, placeholder }: { action: string; q: string; placeholder: string }) {
  return (
    <form action={action} className="flex gap-2">
      <Input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="max-w-sm" />
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
      {q && (
        <Button asChild variant="ghost">
          <Link href={action}>Limpiar</Link>
        </Button>
      )}
    </form>
  );
}

export function PaginationNav({ basePath, q, page, pageCount }: { basePath: string; q: string; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;

  const href = (target: number) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `${basePath}?${text}` : basePath;
  };
  const disabled = (off: boolean) => (off ? "pointer-events-none opacity-50" : "");

  return (
    <nav aria-label="Paginación" className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Página {page} de {pageCount}
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={href(page - 1)} aria-disabled={page <= 1} className={disabled(page <= 1)}>
            Anterior
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={href(page + 1)} aria-disabled={page >= pageCount} className={disabled(page >= pageCount)}>
            Siguiente
          </Link>
        </Button>
      </div>
    </nav>
  );
}
