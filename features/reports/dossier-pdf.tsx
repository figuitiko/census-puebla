/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */
import path from "node:path";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { STATE_LABELS } from "@/features/dashboard/filters";
import {
  PRIVATE_UNIT_TYPES,
  STEPS,
  privateUnitsKnownSum,
  privateUnitsTotal,
  type CedulaValues,
} from "@/features/census/schema";
import {
  GREEN_CONDITION_LABELS,
  GREEN_TYPE_LABELS,
  ORG_FIGURE_LABELS,
  PRIVATE_UNIT_LABELS,
  SOURCE_LABELS,
  TRISTATE_LABELS,
} from "@/lib/catalogs";
import { NO_DATA } from "./cedula-rows";
import type { Dossier } from "./dossier";

// Palette sampled from the municipality's reference cedula.
const C = {
  wine: "#611232",
  crimson: "#9b2247",
  gold: "#a57f2c",
  goldSoft: "#e6d194",
  cream: "#fbf3e4",
  green: "#235b4e",
  text: "#2b2b2b",
  muted: "#9a9a9a",
};

const ASSETS = path.join(process.cwd(), "assets", "pdf");
const asset = (name: string) => path.join(ASSETS, name);

Font.register({
  family: "Montserrat",
  fonts: [
    { src: asset("montserrat-400.woff"), fontWeight: 400 },
    { src: asset("montserrat-600.woff"), fontWeight: 600 },
    { src: asset("montserrat-700.woff"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

const MARGIN = 45;
const HEADER_H = (595 * 220) / 3400;
const FOOTER_H = (595 * 40) / 1700;

const styles = StyleSheet.create({
  page: {
    fontFamily: "Montserrat",
    fontSize: 8.5,
    color: C.text,
    paddingTop: HEADER_H + 22,
    paddingBottom: FOOTER_H + 40,
    paddingHorizontal: MARGIN,
  },
  headerImg: { position: "absolute", top: 0, left: 0, width: 595, height: HEADER_H },
  footerImg: { position: "absolute", bottom: 0, left: 0, width: 595, height: FOOTER_H },
  footer: {
    position: "absolute",
    bottom: FOOTER_H + 8,
    left: MARGIN,
    right: MARGIN,
    flexDirection: "row",
    justifyContent: "flex-end",
    fontSize: 7,
    color: C.muted,
  },

  titleBlock: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  logo: { width: 52, height: 52, marginRight: 18 },
  title: { fontSize: 22, fontWeight: 700, color: C.wine },
  subtitle: { fontSize: 7.5, fontWeight: 700, color: C.gold, marginTop: 4, lineHeight: 1.35, maxWidth: 380 },
  rule: { flexDirection: "row", height: 2.5, marginTop: 14, marginBottom: 16 },

  band: { flexDirection: "row", alignItems: "stretch", height: 27, borderBottomWidth: 2, borderBottomColor: C.gold, marginTop: 14 },
  bandLetter: { width: 36, backgroundColor: C.crimson, color: C.goldSoft, fontSize: 14, fontWeight: 700, textAlign: "center", paddingTop: 6 },
  bandTitle: {
    flexGrow: 1,
    backgroundColor: C.wine,
    color: "#ffffff",
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    paddingTop: 9,
    paddingLeft: 14,
  },
  bandDots: { backgroundColor: C.wine, width: 40, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", paddingRight: 8 },
  dot: { width: 3.5, height: 3.5, marginLeft: 3, transform: "rotate(45deg)" },

  table: { borderLeftWidth: 2, borderLeftColor: C.green },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 5, paddingHorizontal: 8, minHeight: 20 },
  rowAlt: { backgroundColor: C.cream },
  label: { width: "37%", paddingRight: 10, fontSize: 8, fontWeight: 700, color: C.green, lineHeight: 1.3 },
  labelNum: { color: C.gold },
  subLabel: { width: "37%", paddingRight: 10, paddingLeft: 14, fontSize: 8, color: C.text },
  value: { width: "63%", fontSize: 8, lineHeight: 1.35 },
  big: { fontSize: 13, fontWeight: 700, color: C.crimson },
  folio: { backgroundColor: C.green, color: "#ffffff", fontWeight: 700, letterSpacing: 1, paddingVertical: 2, paddingHorizontal: 6, alignSelf: "flex-start" },
  subHead: { backgroundColor: C.goldSoft },
  subHeadText: { fontWeight: 700, color: C.wine },
  choices: { width: "63%", flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  choice: { flexDirection: "row", alignItems: "center", marginRight: 10, marginVertical: 1.5 },
  box: { width: 6, height: 6, borderWidth: 0.7, borderColor: C.muted, marginRight: 3 },
  choiceOff: { color: C.muted, fontSize: 8 },
  choiceOn: { backgroundColor: C.crimson, color: "#ffffff", fontWeight: 700, fontSize: 8, paddingVertical: 1.5, paddingHorizontal: 6 },

  photos: { flexDirection: "row", flexWrap: "wrap", marginTop: 10 },
  photoBox: { width: "48.5%", marginBottom: 8, marginRight: "3%" },
  photo: { width: "100%", height: 150, objectFit: "contain", backgroundColor: C.cream },
  photoMissing: { width: "100%", height: 150, backgroundColor: C.cream, justifyContent: "center", alignItems: "center", color: C.muted },
  caption: { fontSize: 7, color: C.gold, fontWeight: 700, marginTop: 2 },
  note: { color: C.muted, paddingVertical: 8, paddingHorizontal: 8 },
  review: { paddingVertical: 5, paddingHorizontal: 8 },
});

const osmLink = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;

// ---------------------------------------------------------------------------------------------------------------
// Row model
// ---------------------------------------------------------------------------------------------------------------

type Row =
  | { kind: "text"; label: string; value: string }
  | { kind: "big"; label: string; value: string }
  | { kind: "folio"; label: string; value: string }
  | { kind: "map"; label: string; lat: number | null; lng: number | null }
  | { kind: "choice"; label: string; options: { label: string; on: boolean }[] }
  | { kind: "subhead"; label: string; value: string }
  | { kind: "sub"; label: string; value: string };

type Section = { letter: string; title: string; rows: Row[] };

const text = (value: string) => value || NO_DATA;
const num = (value: number | null) => (value === null ? NO_DATA : String(value));

function choice<T extends string>(label: string, labels: Record<T, string>, selected: T | T[] | null): Row {
  const on = Array.isArray(selected) ? selected : selected === null ? [] : [selected];
  return { kind: "choice", label, options: (Object.keys(labels) as T[]).map((key) => ({ label: labels[key], on: on.includes(key) })) };
}

function buildSections(
  v: CedulaValues,
  meta: { folio: string; responsible: string; visitedAt: Date | null },
): Section[] {
  const total = privateUnitsTotal(v);
  const tri = (label: string, value: CedulaValues["otherUnits"]) => choice(label, TRISTATE_LABELS, value);

  const a: Row[] = [
    { kind: "folio", label: "1. Folio", value: meta.folio },
    { kind: "text", label: "2. Fecha y hora del levantamiento", value: meta.visitedAt ? meta.visitedAt.toLocaleString("es-MX") : NO_DATA },
    { kind: "text", label: "3. Persona responsable del levantamiento", value: meta.responsible },
    { kind: "map", label: "4. Georreferenciación", lat: v.lat, lng: v.lng },
    { kind: "text", label: "5. Nombre o denominación de la unidad habitacional", value: v.name },
    { kind: "text", label: "6. Junta auxiliar", value: text(v.juntaAuxiliar) },
    { kind: "text", label: "7. Colonia", value: text(v.colonia) },
    { kind: "text", label: "8. Domicilio o referencia", value: text(v.address) },
  ];

  const b: Row[] = [
    { kind: "big", label: "10. Número total de viviendas", value: num(v.dwellings) },
    tri("11. ¿Se identificaron otras unidades privativas?", v.otherUnits),
    ...(v.otherUnits === "YES"
      ? ([
          { kind: "subhead", label: "12. Tipo de unidad privativa", value: "Cantidad" },
          ...PRIVATE_UNIT_TYPES.map((type): Row => ({ kind: "sub", label: PRIVATE_UNIT_LABELS[type], value: num(v.privateUnits[type]) })),
          { kind: "sub", label: "Total", value: total === null ? `${privateUnitsKnownSum(v)}+ (parcial)` : String(total) },
        ] as Row[])
      : []),
  ];

  const c: Row[] = [
    tri("13. ¿Cuenta con áreas verdes?", v.greenAreas),
    ...(v.greenAreas === "YES"
      ? ([
          { kind: "big", label: "14. Número de áreas verdes identificadas", value: num(v.greenAreaCount) },
          choice("15. Tipo predominante de área verde", GREEN_TYPE_LABELS, v.greenType),
          choice("18. Condición general observable", GREEN_CONDITION_LABELS, v.greenCondition),
        ] as Row[])
      : []),
  ];

  const d: Row[] = [
    choice("20. Figura(s) identificada(s) [puede seleccionar más de una opción]", ORG_FIGURE_LABELS, v.orgFigures),
    { kind: "text", label: "21. Características u observaciones relevantes", value: text(v.orgNotes) },
  ];

  const e: Row[] = [
    choice("22. Fuente principal de la información", SOURCE_LABELS, v.source),
    { kind: "choice", label: "23. ¿Se obtuvo evidencia documental?", options: [
      { label: "Sí", on: v.hasDocEvidence === true },
      { label: "No", on: v.hasDocEvidence === false },
    ] },
    ...(v.hasDocEvidence ? ([{ kind: "text", label: "24. Tipo de documento", value: text(v.docType) }] as Row[]) : []),
    { kind: "text", label: "26. Observaciones o incidencias", value: text(v.observations) },
  ];

  return [a, b, c, d, e].map((rows, i) => ({ letter: STEPS[i].key, title: STEPS[i].title, rows }));
}

// ---------------------------------------------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------------------------------------------

function Label({ label, style = styles.label }: { label: string; style?: typeof styles.label }) {
  const match = /^(\d+\.)\s*(.*)$/.exec(label);
  return (
    <Text style={style}>
      {match ? <Text style={styles.labelNum}>{match[1]} </Text> : null}
      {match ? match[2] : label}
    </Text>
  );
}

function Band({ letter, title }: { letter?: string; title: string }) {
  return (
    <View style={styles.band} minPresenceAhead={70}>
      {letter ? <Text style={styles.bandLetter}>{letter}</Text> : null}
      <Text style={[styles.bandTitle, letter ? {} : { paddingLeft: 14 }]}>{title}</Text>
      <View style={styles.bandDots}>
        <View style={[styles.dot, { backgroundColor: C.gold }]} />
        <View style={[styles.dot, { backgroundColor: C.crimson }]} />
        <View style={[styles.dot, { backgroundColor: C.goldSoft }]} />
      </View>
    </View>
  );
}

function RowView({ row, alt }: { row: Row; alt: boolean }) {
  const rowStyle = [styles.row, alt ? styles.rowAlt : {}, row.kind === "subhead" ? styles.subHead : {}];

  let body: ReactNode;
  switch (row.kind) {
    case "text":
      body = <Text style={styles.value}>{row.value}</Text>;
      break;
    case "big":
      body = <Text style={[styles.value, styles.big]}>{row.value}</Text>;
      break;
    case "folio":
      body = (
        <View style={styles.value}>
          <Text style={styles.folio}>{row.value}</Text>
        </View>
      );
      break;
    case "map":
      body =
        row.lat !== null && row.lng !== null ? (
          <Text style={styles.value}>
            Lat. {row.lat} / Long. {row.lng}
            {"  "}
            <Link src={osmLink(row.lat, row.lng)} style={{ color: C.crimson }}>
              Ver mapa
            </Link>
          </Text>
        ) : (
          <Text style={styles.value}>{NO_DATA}</Text>
        );
      break;
    case "choice":
      body = (
        <View style={styles.choices}>
          {row.options.map((option) =>
            option.on ? (
              <View key={option.label} style={styles.choice}>
                <Text style={styles.choiceOn}>{option.label}</Text>
              </View>
            ) : (
              <View key={option.label} style={styles.choice}>
                <View style={styles.box} />
                <Text style={styles.choiceOff}>{option.label}</Text>
              </View>
            ),
          )}
        </View>
      );
      break;
    case "subhead":
      body = <Text style={[styles.value, styles.subHeadText]}>{row.value}</Text>;
      break;
    case "sub":
      body = <Text style={styles.value}>{row.value}</Text>;
      break;
  }

  return (
    <View style={rowStyle} wrap={false}>
      {row.kind === "sub" ? <Text style={styles.subLabel}>▸ {row.label}</Text> : <Label label={row.label} style={row.kind === "subhead" ? { ...styles.label, color: C.wine } : styles.label} />}
      {body}
    </View>
  );
}

function SectionView({ section }: { section: Section }) {
  return (
    <View>
      <Band letter={section.letter} title={section.title} />
      <View style={styles.table}>
        {section.rows.map((row, i) => (
          <RowView key={`${row.label}-${i}`} row={row} alt={i % 2 === 1} />
        ))}
      </View>
    </View>
  );
}

/**
 * Unit dossier: the cedula (same layout/palette as the municipality's reference), review status and photos.
 * Location is coordinates + an OpenStreetMap link (the plan's fallback while no static-map provider is chosen).
 */
export function DossierPdf({ dossier, minPhotos }: { dossier: Dossier; minPhotos: number }) {
  const { capture, history, photos } = dossier;
  const started = capture.submissionId !== null;
  const state = started ? capture.status : "NOT_STARTED";

  const sections = started
    ? buildSections(capture.values, {
        folio: capture.folio,
        responsible: capture.authorName ?? "—",
        visitedAt: capture.visitedAt,
      })
    : [];

  return (
    <Document title={`Cédula de Registro ${capture.folio}`} author="dash-senso">
      <Page size="A4" style={styles.page}>
        <Image src={asset("header.png")} style={styles.headerImg} fixed />
        <Image src={asset("footer.png")} style={styles.footerImg} fixed />
        <View style={styles.footer} fixed>
          <Text>Cédula de Registro   |   </Text>
          <Text
            style={{ color: C.wine, fontWeight: 700 }}
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>

        <View style={styles.titleBlock}>
          <Image src={asset("logo.png")} style={styles.logo} />
          <View>
            <Text style={styles.title}>Cédula de Registro</Text>
            <Text style={styles.subtitle}>
              Unidades habitacionales sujetas al régimen de propiedad en condominio (INFONAVIT) – Municipio de Puebla
            </Text>
          </View>
        </View>
        <View style={styles.rule}>
          <View style={{ flexGrow: 6, backgroundColor: C.wine }} />
          <View style={{ flexGrow: 2, backgroundColor: C.crimson }} />
          <View style={{ flexGrow: 2, backgroundColor: C.gold }} />
        </View>

        {!started ? (
          <>
            <Band title="Estado" />
            <View style={styles.table}>
              <Text style={styles.note}>
                {capture.folio} · {capture.values.name}: todavía no se inició la cédula de esta unidad.
              </Text>
            </View>
          </>
        ) : (
          sections.map((section) => <SectionView key={section.letter} section={section} />)
        )}

        <Band title={`Estado de revisión · ${STATE_LABELS[state]}`} />
        <View style={styles.table}>
          {history.length === 0 ? (
            <Text style={styles.note}>Sin revisiones todavía.</Text>
          ) : (
            history.map((review, i) => (
              <View key={review.id} style={[styles.review, i % 2 === 1 ? styles.rowAlt : {}]} wrap={false}>
                <Text style={{ fontWeight: 700, color: C.green }}>
                  {review.decision === "APPROVED" ? "Aprobada" : "Devuelta"} por {review.reviewer.name}
                  <Text style={{ fontWeight: 400, color: C.muted }}> · {review.createdAt.toLocaleString("es-MX")}</Text>
                </Text>
                {review.comment ? <Text style={{ marginTop: 2 }}>{review.comment}</Text> : null}
              </View>
            ))
          )}
        </View>

        <Band title={`25. Evidencia fotográfica (${photos.length} de ${minPhotos} requeridas)`} />
        {photos.length === 0 ? (
          <View style={styles.table}>
            <Text style={styles.note}>Sin fotografías confirmadas.</Text>
          </View>
        ) : (
          <View style={styles.photos}>
            {photos.map((photo, index) => (
              <View key={photo.id} style={styles.photoBox} wrap={false}>
                {photo.image ? (
                  <Image src={photo.image} style={styles.photo} />
                ) : (
                  <View style={styles.photoMissing}>
                    <Text>No disponible en el PDF</Text>
                  </View>
                )}
                <Text style={styles.caption}>
                  Foto {index + 1}
                  {photo.image ? "" : ` (${photo.contentType})`}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}
