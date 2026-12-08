import type { BarItem } from "../analytics";

type Props = {
  items: BarItem[];
  /** Singular / plural noun for the value, used in the accessible label. */
  noun?: [string, string];
  /** When set, each row also shows its share of this total. */
  of?: number;
  empty?: string;
};

/**
 * One-series horizontal bars. Bars are anchored to the baseline and scaled to the largest value, the exact
 * value is always printed at the bar end (so nothing depends on hover or color).
 */
export function BarList({ items, noun = ["unidad", "unidades"], of, empty = "Sin datos todavía." }: Props) {
  const max = Math.max(1, ...items.map((i) => i.value));

  if (items.every((i) => i.value === 0)) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        const share = of ? Math.round((item.value / of) * 100) : null;
        return (
          <li key={item.key} className="grid grid-cols-[7rem_1fr] items-center gap-3 sm:grid-cols-[11rem_1fr]">
            <span className="truncate text-sm text-muted-foreground" title={item.label}>
              {item.label}
            </span>
            <div
              className="flex items-center gap-2"
              role="img"
              aria-label={`${item.label}: ${item.value} ${item.value === 1 ? noun[0] : noun[1]}${share !== null ? `, ${share}%` : ""}`}
            >
              <div className="h-5" style={{ width: `calc((100% - 5rem) * ${item.value / max})`, minWidth: item.value > 0 ? 3 : 0 }}>
                <div className="h-full rounded-r-[4px]" style={{ background: "var(--chart-2)" }} />
              </div>
              <span className="text-sm font-medium tabular-nums">
                {item.value.toLocaleString("es-MX")}
                {share !== null && <span className="ml-1 font-normal text-muted-foreground">· {share}%</span>}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
