"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "all"; // Radix Select cannot use an empty string as a value

type Props = { q: string; status: string; options: { value: string; label: string }[] };

/** Applies on change (no extra click). Keeps the search text and resets to page 1. */
export function StatusFilter({ q, status, options }: Props) {
  const router = useRouter();

  return (
    <Select
      value={status || ALL}
      onValueChange={(next) => {
        const query = new URLSearchParams();
        if (q) query.set("q", q);
        if (next !== ALL) query.set("status", next);
        const text = query.toString();
        router.push(text ? `/review?${text}` : "/review");
      }}
    >
      <SelectTrigger className="w-40" aria-label="Filtrar por estado">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>Todos los estados</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
