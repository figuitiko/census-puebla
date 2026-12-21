import {
  GREEN_CONDITION_LABELS,
  GREEN_TYPE_LABELS,
  ORG_FIGURE_LABELS,
  PRIVATE_UNIT_LABELS,
  privateUnitNumber,
  SOURCE_LABELS,
  TRISTATE_LABELS,
} from "@/lib/catalogs";
import type { TriState } from "@/lib/generated/prisma/enums";
import {
  PRIVATE_UNIT_TYPES,
  STEPS,
  privateUnitsKnownSum,
  privateUnitsTotal,
  type CedulaValues,
} from "@/features/census/schema";

export type CedulaRow = [label: string, value: string];
export type CedulaSection = { title: string; rows: CedulaRow[] };

export const NO_DATA = "Sin dato";

const text = (value: string) => value || NO_DATA;
const num = (value: number | null) => (value === null ? NO_DATA : String(value));
const tri = (value: TriState | null) => (value ? TRISTATE_LABELS[value] : NO_DATA);
const bool = (value: boolean | null) => (value === null ? NO_DATA : value ? "Sí" : "No");
const pick = <T extends string>(labels: Record<T, string>, value: T | null) => (value ? labels[value] : NO_DATA);
const list = <T extends string>(labels: Record<T, string>, values: T[]) =>
  values.length ? values.map((v) => labels[v]).join(", ") : NO_DATA;

/**
 * The cedula in workbook order as PLAIN TEXT, shared by the XLSX and the PDF so both always agree.
 * Mirrors `CedulaSummary` (the on-screen version): answers hidden by a skip rule are omitted.
 */
export function cedulaSections(
  v: CedulaValues,
  meta: { folio: string; responsible: string; visitedAt: Date | null },
): CedulaSection[] {
  const total = privateUnitsTotal(v);
  const title = (index: number) => `${STEPS[index].key}. ${STEPS[index].title}`;

  const a: CedulaRow[] = [
    ["1. Folio", meta.folio],
    ["2. Fecha y hora", meta.visitedAt ? meta.visitedAt.toLocaleString("es-MX") : NO_DATA],
    ["3. Persona responsable", meta.responsible],
    ["4. Coordenadas", v.lat !== null && v.lng !== null ? `${v.lat}, ${v.lng}` : NO_DATA],
    ["5. Nombre de la UH", v.name],
    ["6. Junta auxiliar", text(v.juntaAuxiliar)],
    ["7. Colonia", text(v.colonia)],
    ["8. Domicilio o referencia", text(v.address)],
  ];

  const b: CedulaRow[] = [
    ["9. Total de viviendas", num(v.dwellings)],
    ["10. Otras unidades privativas", tri(v.otherUnits)],
    ...(v.otherUnits === "YES"
      ? [
          ...PRIVATE_UNIT_TYPES.map((type, index): CedulaRow => [`${privateUnitNumber(index)} ${PRIVATE_UNIT_LABELS[type]}`, num(v.privateUnits[type])]),
          ["Total", total === null ? `${privateUnitsKnownSum(v)}+ (parcial)` : String(total)] as CedulaRow,
        ]
      : []),
  ];

  const c: CedulaRow[] = [
    ["12. Áreas verdes", tri(v.greenAreas)],
    ...(v.greenAreas === "YES"
      ? ([
          ["13. Número de áreas verdes", num(v.greenAreaCount)],
          ["14. Tipo predominante", pick(GREEN_TYPE_LABELS, v.greenType)],
          ["15. Condición general", pick(GREEN_CONDITION_LABELS, v.greenCondition)],
        ] as CedulaRow[])
      : []),
  ];

  const d: CedulaRow[] = [
    ["16. Figura(s) identificada(s)", list(ORG_FIGURE_LABELS, v.orgFigures)],
    ["17. Características / observaciones", text(v.orgNotes)],
  ];

  const e: CedulaRow[] = [
    ["18. Fuente principal", pick(SOURCE_LABELS, v.source)],
    ["19. Evidencia documental", bool(v.hasDocEvidence)],
    ...(v.hasDocEvidence ? ([["20. Tipo de documento", text(v.docType)]] as CedulaRow[]) : []),
    ["21. Observaciones o incidencias", text(v.observations)],
  ];

  return [
    { title: title(0), rows: a },
    { title: title(1), rows: b },
    { title: title(2), rows: c },
    { title: title(3), rows: d },
    { title: title(4), rows: e },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Registry sheet: ONE row per unit, the 26 fields as columns in workbook order under section bands.
// ---------------------------------------------------------------------------------------------------------------

export type RegistryCell = string | number;

type RegistryInput = {
  v: CedulaValues;
  folio: string;
  responsible: string;
  visitedAt: Date | null;
  /** a submission row exists. Without it only the complex's own data (fields 1, 4-8) is known. */
  started: boolean;
  /** confirmed photos (field 25) */
  photos: number;
};

export type RegistryColumn = {
  /** index into STEPS (0 = A ... 4 = E) */
  section: number;
  header: string;
  width: number;
  value: (i: RegistryInput) => RegistryCell;
};

const BLANK = ""; // skipped by the questionnaire's skip rules or not captured yet: NOT the same as NO_DATA
const nOrNoData = (value: number | null): RegistryCell => (value === null ? NO_DATA : value);

/** Answers that exist only once a cedula was started (fields 9-20). */
const ifStarted = (i: RegistryInput, fn: () => RegistryCell): RegistryCell => (i.started ? fn() : BLANK);

const col = (section: number, header: string, width: number, value: RegistryColumn["value"]): RegistryColumn => ({
  section,
  header,
  width,
  value,
});

export const REGISTRY_COLUMNS: RegistryColumn[] = [
  col(0, "1. Folio", 12, (i) => i.folio),
  col(0, "2. Fecha y hora", 20, (i) => (i.started ? (i.visitedAt ? i.visitedAt.toLocaleString("es-MX") : NO_DATA) : BLANK)),
  col(0, "3. Persona responsable", 24, (i) => (i.started ? i.responsible : BLANK)),
  col(0, "4. Latitud", 12, (i) => i.v.lat ?? NO_DATA),
  col(0, "4. Longitud", 12, (i) => i.v.lng ?? NO_DATA),
  col(0, "5. Nombre de la UH", 38, (i) => i.v.name),
  col(0, "6. Junta auxiliar", 24, (i) => text(i.v.juntaAuxiliar)),
  col(0, "7. Colonia", 24, (i) => text(i.v.colonia)),
  col(0, "8. Domicilio o referencia", 34, (i) => text(i.v.address)),

  col(1, "9. Total de viviendas", 12, (i) => ifStarted(i, () => nOrNoData(i.v.dwellings))),
  col(1, "10. Otras unidades privativas", 16, (i) => ifStarted(i, () => tri(i.v.otherUnits))),
  ...PRIVATE_UNIT_TYPES.map((type, index) =>
    col(1, `${privateUnitNumber(index)} ${PRIVATE_UNIT_LABELS[type]}`, 14, (i) =>
      ifStarted(i, () => (i.v.otherUnits === "YES" ? nOrNoData(i.v.privateUnits[type]) : BLANK)),
    ),
  ),
  col(1, "Total", 10, (i) =>
    ifStarted(i, () => {
      if (i.v.otherUnits === "NO") return 0; // field 11 = No: total is 0 by rule
      if (i.v.otherUnits !== "YES") return BLANK;
      const total = privateUnitsTotal(i.v);
      return total === null ? `${privateUnitsKnownSum(i.v)}+ (parcial)` : total;
    }),
  ),

  col(2, "12. Áreas verdes", 14, (i) => ifStarted(i, () => tri(i.v.greenAreas))),
  col(2, "13. Número de áreas verdes", 14, (i) =>
    ifStarted(i, () => (i.v.greenAreas === "YES" ? nOrNoData(i.v.greenAreaCount) : BLANK)),
  ),
  col(2, "14. Tipo predominante", 20, (i) => ifStarted(i, () => (i.v.greenAreas === "YES" ? pick(GREEN_TYPE_LABELS, i.v.greenType) : BLANK))),
  col(2, "15. Condición general", 18, (i) =>
    ifStarted(i, () => (i.v.greenAreas === "YES" ? pick(GREEN_CONDITION_LABELS, i.v.greenCondition) : BLANK)),
  ),

  col(3, "16. Figura(s) identificada(s)", 30, (i) => ifStarted(i, () => list(ORG_FIGURE_LABELS, i.v.orgFigures))),
  col(3, "17. Características / observaciones", 34, (i) => ifStarted(i, () => text(i.v.orgNotes))),

  col(4, "18. Fuente principal", 30, (i) => ifStarted(i, () => pick(SOURCE_LABELS, i.v.source))),
  col(4, "19. Evidencia documental", 14, (i) => ifStarted(i, () => bool(i.v.hasDocEvidence))),
  col(4, "20. Tipo de documento", 24, (i) => ifStarted(i, () => (i.v.hasDocEvidence ? text(i.v.docType) : BLANK))),
  col(4, "21. Observaciones o incidencias", 40, (i) => (i.started ? text(i.v.observations) : BLANK)),
  col(4, "22. Evidencia fotográfica (fotos confirmadas)", 18, (i) => i.photos),
];

/** Section bands above the headers, in column order: [title, first column (0-based), last column]. */
export function registryBands(): { title: string; from: number; to: number }[] {
  const bands: { title: string; from: number; to: number }[] = [];
  REGISTRY_COLUMNS.forEach((column, index) => {
    const last = bands.at(-1);
    if (last && STEPS[column.section] && last.title === `${STEPS[column.section].key}. ${STEPS[column.section].title}`) {
      last.to = index;
    } else {
      bands.push({
        title: `${STEPS[column.section].key}. ${STEPS[column.section].title}`,
        from: index,
        to: index,
      });
    }
  });
  return bands;
}
