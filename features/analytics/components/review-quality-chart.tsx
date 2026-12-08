import type { AuthorQuality } from "../analytics";

/**
 * Review decisions per encuestador: approved vs returned, part-to-whole. Reuses the state tokens on purpose:
 * "approved" and "returned" ARE those workflow states everywhere else in the app.
 */
export function ReviewQualityChart({ rows }: { rows: AuthorQuality[] }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay cédulas revisadas.</p>;
  }
  const max = Math.max(1, ...rows.map((r) => r.approved + r.returned));

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-[3px]" style={{ background: "var(--state-approved)" }} aria-hidden />
          <span className="text-muted-foreground">Aprobadas</span>
          <span className="font-medium">{rows.reduce((a, r) => a + r.approved, 0)}</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-[3px]" style={{ background: "var(--state-returned)" }} aria-hidden />
          <span className="text-muted-foreground">Devueltas</span>
          <span className="font-medium">{rows.reduce((a, r) => a + r.returned, 0)}</span>
        </li>
      </ul>

      <ul className="flex flex-col gap-3">
        {rows.map((row) => {
          const total = row.approved + row.returned;
          const pct = Math.round((row.returned / total) * 100);
          return (
            <li key={row.key} className="grid grid-cols-[7rem_1fr] items-center gap-3 sm:grid-cols-[11rem_1fr]">
              <span className="truncate text-sm text-muted-foreground" title={row.label}>
                {row.label}
              </span>
              <div
                className="flex items-center gap-2"
                role="img"
                aria-label={`${row.label}: ${row.approved} aprobadas, ${row.returned} devueltas (${pct}% devueltas)`}
              >
                <div className="flex h-5 gap-[2px]" style={{ width: `calc((100% - 7rem) * ${total / max})` }}>
                  {row.approved > 0 && (
                    <div style={{ flexGrow: row.approved, flexBasis: 0, minWidth: 3, background: "var(--state-approved)" }} />
                  )}
                  {row.returned > 0 && (
                    <div
                      className="rounded-r-[4px]"
                      style={{ flexGrow: row.returned, flexBasis: 0, minWidth: 3, background: "var(--state-returned)" }}
                    />
                  )}
                </div>
                <span className="text-sm font-medium tabular-nums">
                  {total}
                  <span className="ml-1 font-normal text-muted-foreground">· {pct}% devueltas</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
