/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */
import path from "node:path";
import { Circle, Document, Font, Image, Link, Page, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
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
  privateUnitNumber,
  SOURCE_LABELS,
  TRISTATE_LABELS,
} from "@/lib/catalogs";
import { NO_DATA } from "./cedula-rows";
import type { Dossier, DossierPhoto } from "./dossier";
import type { MunicipioMap } from "./municipio-map";
import { MAP_HEIGHT, MAP_LAYOUT, MAP_WIDTH, type StreetMap } from "./static-map";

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
  bandLetterWide: { width: 66, fontSize: 9, paddingTop: 9 },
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
  subLabelNum: { fontWeight: 700 },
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

  coverLabel: { fontSize: 13, fontWeight: 700, color: C.gold, letterSpacing: 0.5 },
  coverFolio: { fontSize: 13, fontWeight: 700, color: C.crimson, marginTop: 8 },
  coverName: { fontSize: 24, fontWeight: 700, color: C.wine, marginTop: 8, lineHeight: 1.2, maxWidth: 440 },
  coverInfo: { backgroundColor: C.cream, paddingVertical: 8, paddingHorizontal: 14, marginTop: 24, alignSelf: "flex-start", minWidth: 300, maxWidth: 470 },
  coverInfoRow: { flexDirection: "row", paddingVertical: 3.5 },
  coverInfoLabel: { fontSize: 10, fontWeight: 700, color: C.green, marginRight: 6 },
  coverInfoValue: { fontSize: 10, color: C.text, flexShrink: 1 },
  tocItem: { flexDirection: "row", alignItems: "stretch" },
  tocBar: { width: 26, backgroundColor: C.wine, justifyContent: "center", alignItems: "center" },
  tocNum: { fontSize: 16, fontWeight: 700, color: C.goldSoft },
  tocBody: { paddingVertical: 14, paddingLeft: 14, flexShrink: 1 },
  tocTitle: { fontSize: 13, fontWeight: 700, color: C.wine },
  tocPage: { fontSize: 10, fontWeight: 700, color: C.crimson, marginLeft: 22 },
  tocSub: { fontSize: 8, color: "#666666", marginTop: 3 },
  mapUnit: { fontSize: 11, fontWeight: 700, color: C.crimson, textAlign: "center", marginTop: 10, marginBottom: 8 },
  mapFrame: { alignSelf: "center", borderWidth: 2, borderColor: C.gold, padding: 8, backgroundColor: "#ffffff" },
  mapTitle: { fontSize: 11, fontWeight: 700, color: C.green, textAlign: "center", marginBottom: 6 },
  mapTag: { position: "absolute", fontSize: 7, fontWeight: 700, color: C.text },
  mapLabel: { position: "absolute", fontSize: 7, fontWeight: 700, color: C.text, backgroundColor: "#ffffff", borderWidth: 0.75, borderColor: C.crimson, paddingVertical: 1.5, paddingHorizontal: 4 },
  mapCredit: { fontSize: 5.5, color: C.muted, textAlign: "right", marginTop: 3 },
  mapInfo: { marginTop: 10 },
  photoHeader: { flexDirection: "row", alignItems: "center", paddingVertical: 6, paddingHorizontal: 8, backgroundColor: C.cream },
  photoCount: { backgroundColor: C.wine, color: C.goldSoft, fontSize: 7, fontWeight: 700, paddingVertical: 2, paddingHorizontal: 8, marginLeft: "auto" },
  photoRow: { flexDirection: "row", paddingHorizontal: 8, paddingTop: 8 },
  photoTile: { width: "32%", marginRight: "2%", borderWidth: 0.75, borderColor: C.goldSoft, backgroundColor: "#ffffff", padding: 4 },
  photoTileLast: { marginRight: 0 },
  photoFrame: { height: 112, backgroundColor: C.cream, justifyContent: "center", alignItems: "center" },
  photoImg: { width: "100%", height: "100%", objectFit: "contain" },
  photoBadge: { position: "absolute", top: 0, left: 0, backgroundColor: C.crimson, color: "#ffffff", fontSize: 7, fontWeight: 700, paddingVertical: 2, paddingHorizontal: 5 },
  photoCaption: { flexDirection: "row", alignItems: "center", marginTop: 3 },
  photoCaptionLine: { height: 1, flexGrow: 1, backgroundColor: C.goldSoft, marginLeft: 4 },
  photoCaptionText: { fontSize: 6, color: C.gold, fontWeight: 700 },
  note: { color: C.muted, paddingVertical: 8, paddingHorizontal: 8 },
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
): { sections: Section[]; photoNumber: number } {
  const total = privateUnitsTotal(v);
  const tri = (label: string, value: CedulaValues["otherUnits"]) => choice(label, TRISTATE_LABELS, value);
  // The printed cedula must read consecutively. Fields 1-10 are always printed; from 11 on, a running counter numbers only
  // what is actually printed (no private units, no green areas, no document type = those numbers are skipped, no gaps).
  // Private units (11, 11.1) is the one exception: it has its own numbering and consumes number 11.
  let counter = 11;
  const next = () => counter++;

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
    { kind: "big", label: "9. Número total de viviendas", value: num(v.dwellings) },
    tri("10. ¿Se identificaron otras unidades privativas?", v.otherUnits),
    ...(v.otherUnits === "YES"
      ? ([
          { kind: "subhead", label: "Tipo de unidad privativa", value: "Cantidad" },
          ...PRIVATE_UNIT_TYPES.map((type, index): Row => ({ kind: "sub", label: `${privateUnitNumber(index)} ${PRIVATE_UNIT_LABELS[type]}`, value: num(v.privateUnits[type]) })),
          { kind: "sub", label: "Total", value: total === null ? `${privateUnitsKnownSum(v)}+ (parcial)` : String(total) },
        ] as Row[])
      : []),
  ];

  if (v.otherUnits === "YES") counter = 12; // field 11 was printed above (11, 11.1)

  const c: Row[] = [
    tri(`${next()}. ¿Cuenta con áreas verdes?`, v.greenAreas),
    ...(v.greenAreas === "YES"
      ? ([
          { kind: "big", label: `${next()}. Número de áreas verdes identificadas`, value: num(v.greenAreaCount) },
          choice(`${next()}. Tipo predominante de área verde`, GREEN_TYPE_LABELS, v.greenType),
          choice(`${next()}. Condición general observable`, GREEN_CONDITION_LABELS, v.greenCondition),
        ] as Row[])
      : []),
  ];

  const d: Row[] = [
    choice(`${next()}. Figura(s) identificada(s) [puede seleccionar más de una opción]`, ORG_FIGURE_LABELS, v.orgFigures),
    { kind: "text", label: `${next()}. Características u observaciones relevantes`, value: text(v.orgNotes) },
  ];

  const e: Row[] = [
    choice(`${next()}. Fuente principal de la información`, SOURCE_LABELS, v.source),
    { kind: "choice", label: `${next()}. ¿Se obtuvo evidencia documental?`, options: [
      { label: "Sí", on: v.hasDocEvidence === true },
      { label: "No", on: v.hasDocEvidence === false },
    ] },
    ...(v.hasDocEvidence ? ([{ kind: "text", label: `${next()}. Tipo de documento`, value: text(v.docType) }] as Row[]) : []),
    { kind: "text", label: `${next()}. Observaciones o incidencias`, value: text(v.observations) },
  ];

  const photoNumber = next(); // the photo grid is always the last field
  const sections = [a, b, c, d, e].map((rows, i) => ({ letter: STEPS[i].key, title: STEPS[i].title, rows }));
  return { sections, photoNumber };
}

// ---------------------------------------------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------------------------------------------

/** Sub-row of a field ("11. Local comercial", "11.1 Oficinas", "Total"): same gold number as the regular rows. */
function SubLabel({ label }: { label: string }) {
  const match = /^(\d+(?:\.\d+)?\.?)\s+(.*)$/.exec(label);
  return (
    <Text style={styles.subLabel}>
      {match ? <Text style={[styles.labelNum, styles.subLabelNum]}>{match[1]} </Text> : null}
      {match ? match[2] : label}
    </Text>
  );
}

function Label({ label, style = styles.label }: { label: string; style?: typeof styles.label }) {
  const match = /^(\d+\.)\s*(.*)$/.exec(label);
  return (
    <Text style={style}>
      {match ? <Text style={styles.labelNum}>{match[1]} </Text> : null}
      {match ? match[2] : label}
    </Text>
  );
}

function Band({ letter, title, wide }: { letter?: string; title: string; wide?: boolean }) {
  return (
    <View style={styles.band} minPresenceAhead={70}>
      {letter ? <Text style={[styles.bandLetter, wide ? styles.bandLetterWide : {}]}>{letter}</Text> : null}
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
      {row.kind === "sub" ? <SubLabel label={row.label} /> : <Label label={row.label} style={row.kind === "subhead" ? { ...styles.label, color: C.wine } : styles.label} />}
      {body}
    </View>
  );
}

type MapsProps = { capture: Dossier["capture"]; maps: Dossier["maps"] };

/** Info rows under a map: same table look as the cedula, labels with a colon like the municipality's maps. */
function MapInfo({ capture, source }: { capture: Dossier["capture"]; source: string }) {
  const { values, folio } = capture;
  const rows: Row[] = [
    { kind: "text", label: "Ubicación:", value: `${values.name}, folio ${folio}.` },
    { kind: "text", label: "Colonia:", value: text(values.colonia) },
    { kind: "text", label: "Junta Auxiliar/Zona territorial:", value: text(values.juntaAuxiliar) },
    { kind: "text", label: "Coordenadas:", value: `${values.lat}, ${values.lng}.` },
    { kind: "text", label: "Fuente:", value: source },
  ];
  return (
    <View style={[styles.table, styles.mapInfo]}>
      {rows.map((row, i) => (
        <RowView key={row.label} row={row} alt={i % 2 === 0} />
      ))}
    </View>
  );
}

const MUNICIPIO_W = 300; // pt
const STREET_W = 440; // pt

/** MAPA 1 (whole municipality) and MAPA 2 (street level), one page each, after the photo album: the cedula's fields run 1-22 without interruption. */
function MapPages({ capture, maps }: MapsProps) {
  const { municipio, street } = maps;
  const name = capture.values.name;
  return (
    <>
      <PageMark section="maps" />
      {municipio && <MunicipioPage capture={capture} map={municipio} name={name} />}
      {street && <StreetPage capture={capture} map={street} name={name} brk={municipio !== null} />}
    </>
  );
}

function MunicipioPage({ capture, map, name }: { capture: Dossier["capture"]; map: MunicipioMap; name: string }) {
  const k = MUNICIPIO_W / map.width;
  const h = map.height * k;
  const labelOnLeft = map.pin.x / map.width > 0.55;
  return (
    <View>
      <Band letter="MAPA 1." title="Localización en el municipio de Puebla" wide />
      <Text style={styles.mapUnit}>{name}</Text>
      <View style={styles.mapFrame}>
        <Text style={styles.mapTitle}>Localización en el municipio de Puebla</Text>
        <View style={{ width: MUNICIPIO_W, height: h }}>
          <Image src={{ data: map.image, format: "png" }} style={{ width: MUNICIPIO_W, height: h }} />
          <Text
            style={[
              styles.mapLabel,
              { top: map.pin.y * k - 12 },
              labelOnLeft ? { right: MUNICIPIO_W - map.pin.x * k + 9 } : { left: map.pin.x * k + 9 },
            ]}
          >
            {name}
          </Text>
          <Text style={[styles.mapTag, { left: map.arrow.x * k - 3, top: map.arrow.bottom * k + 3 }]}>N</Text>
          <Text style={[styles.mapTag, { left: map.scale.x * k, top: (map.scale.y - 8) * k - 10 }]}>{map.scaleLabel}</Text>
        </View>
      </View>
      <MapInfo capture={capture} source="Elaboración propia con información del levantamiento de campo y límite municipal de OpenStreetMap." />
    </View>
  );
}

function StreetPage({ capture, map, name, brk }: { capture: Dossier["capture"]; map: StreetMap; name: string; brk: boolean }) {
  const k = STREET_W / MAP_WIDTH;
  const h = MAP_HEIGHT * k;
  return (
    <View break={brk}>
      <Band letter="MAPA 2." title="Localización de la unidad habitacional" wide />
      <Text style={styles.mapUnit}>{name}</Text>
      <View style={styles.mapFrame}>
        <View style={{ width: STREET_W, height: h }}>
          <Image src={{ data: map.image, format: "jpg" }} style={{ width: STREET_W, height: h }} />
          <Text style={[styles.mapTag, { left: MAP_LAYOUT.arrowX * k - 3, top: MAP_LAYOUT.arrowBottom * k + 2 }]}>N</Text>
          <Text style={[styles.mapTag, { left: MAP_LAYOUT.scaleX * k, top: (MAP_LAYOUT.scaleY - 8) * k - 11 }]}>{map.scaleLabel}</Text>
        </View>
        <Text style={[styles.mapCredit, { width: STREET_W }]}>© OpenStreetMap contributors</Text>
      </View>
      <MapInfo capture={capture} source="Elaboración propia con información del levantamiento de campo y cartografía de OpenStreetMap." />
    </View>
  );
}

const PHOTOS_PER_ROW = 3;
const ALBUM_LETTER = "F"; // sections A-E are the cedula's; the album closes the dossier

/** The last field of the cedula: confirmed photos as mounted prints (cream matte, gold hairline, crimson number). */
function PhotoAlbum({ photos, number }: { photos: DossierPhoto[]; number: number }) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const rows: { photo: DossierPhoto; index: number }[][] = [];
  photos.forEach((photo, index) => {
    if (index % PHOTOS_PER_ROW === 0) rows.push([]);
    rows[rows.length - 1].push({ photo, index });
  });

  const header = (
    <View style={styles.table}>
      <View style={styles.photoHeader}>
        <Label label={`${number}. Evidencia fotográfica`} />
        <Text style={styles.photoCount}>
          {photos.length} {photos.length === 1 ? "FOTOGRAFÍA" : "FOTOGRAFÍAS"}
        </Text>
      </View>
    </View>
  );

  if (photos.length === 0) {
    return (
      <View>
        <Band letter={ALBUM_LETTER} title="Evidencia fotográfica" />
        {header}
        <View style={styles.table}>
          <Text style={styles.note}>Sin fotografías confirmadas.</Text>
        </View>
      </View>
    );
  }

  const [firstRow, ...otherRows] = rows;
  const renderRow = (row: typeof firstRow, key: number) => (
    <View key={key} style={styles.photoRow} wrap={false}>
      {row.map(({ photo, index }, col) => (
        <View key={photo.id} style={[styles.photoTile, col === PHOTOS_PER_ROW - 1 ? styles.photoTileLast : {}]}>
          <View style={styles.photoFrame}>
            {photo.image ? (
              <Image src={photo.image} style={styles.photoImg} />
            ) : (
              <Text style={{ fontSize: 7, color: C.muted }}>No disponible en el PDF</Text>
            )}
            <Text style={styles.photoBadge}>{pad(index + 1)}</Text>
          </View>
          <View style={styles.photoCaption}>
            <Text style={styles.photoCaptionText}>
              FOTO {pad(index + 1)} / {pad(photos.length)}
            </Text>
            <View style={styles.photoCaptionLine} />
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      {/* Band + header + first row stay together: never a band alone at the bottom of a page. */}
      <View wrap={false}>
        <Band letter={ALBUM_LETTER} title="Evidencia fotográfica" />
        {header}
        <View style={styles.table}>{renderRow(firstRow, 0)}</View>
      </View>
      {otherRows.length > 0 && <View style={styles.table}>{otherRows.map((row, i) => renderRow(row, i + 1))}</View>}
    </View>
  );
}

function SectionView({ section }: { section: Section }) {
  const [first, ...rest] = section.rows;
  return (
    <View>
      {/* Band + first row are one unbreakable block: a band must never be left alone at the bottom of a page.
          minPresenceAhead is not enough here, the first row (e.g. the multi-line field 22) is taller than it. */}
      <View wrap={false}>
        <Band letter={section.letter} title={section.title} />
        {first && (
          <View style={styles.table}>
            <RowView row={first} alt={false} />
          </View>
        )}
      </View>
      {rest.length > 0 && (
        <View style={styles.table}>
          {rest.map((row, i) => (
            <RowView key={`${row.label}-${i}`} row={row} alt={i % 2 === 0} />
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * Unit dossier: the cedula (same layout/palette as the municipality's reference) closed by the photo album, the last
 * field. Review history is not part of the PDF (it lives on the review page); full-size photos have their own zip.
 * Location is coordinates + an OpenStreetMap link (the plan's fallback while no static-map provider is chosen).
 */
/** Where each section starts. Filled by a first render, read by the cover of the second (the cover is a fixed one page). */
export type SectionPages = { maps?: number; cedula?: number; photos?: number };

const MARK = { maps: "mark-maps", cedula: "mark-cedula", photos: "mark-photos" } as const;

/** Zero-height anchor. After layout, `findSectionPages` looks for these ids to learn which page each section starts on. */
function PageMark({ section }: { section: keyof SectionPages }) {
  return <View id={MARK[section]} style={{ height: 0 }} />;
}

type LayoutNode = { props?: { id?: string }; children?: LayoutNode[] };

/** Reads the layout react-pdf hands to `<Document onRender>`: the page (1-based) of every PageMark. */
export function findSectionPages(layout: { children?: LayoutNode[] }): SectionPages {
  const found: SectionPages = {};
  const visit = (node: LayoutNode, page: number) => {
    const section = (Object.keys(MARK) as (keyof SectionPages)[]).find((key) => MARK[key] === node.props?.id);
    if (section) found[section] ??= page;
    node.children?.forEach((child) => visit(child, page));
  };
  layout.children?.forEach((pageNode, index) => visit(pageNode, index + 1));
  return found;
}

function Footer() {
  return (
    <>
      <Image src={asset("header.png")} style={styles.headerImg} fixed />
      <Image src={asset("footer.png")} style={styles.footerImg} fixed />
      <View style={styles.footer} fixed>
        <Text>Cédula de Registro   |   </Text>
        <Text
          style={{ color: C.wine, fontWeight: 700 }}
          render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
        />
      </View>
    </>
  );
}

function TriRule() {
  return (
    <View style={styles.rule}>
      <View style={{ flexGrow: 6, backgroundColor: C.wine }} />
      <View style={{ flexGrow: 2, backgroundColor: C.crimson }} />
      <View style={{ flexGrow: 2, backgroundColor: C.gold }} />
    </View>
  );
}

/** Front page: folio, unit, where it is, and the index of what the dossier holds with the page each part starts on. */
function Cover({ capture, hasMaps, started, pages }: { capture: Dossier["capture"]; hasMaps: boolean; started: boolean; pages: SectionPages }) {
  const { values, folio } = capture;
  const info: [string, string][] = [
    ["Colonia:", text(values.colonia)],
    ["Junta auxiliar:", text(values.juntaAuxiliar)],
    ["Domicilio o referencia:", text(values.address)],
    ["Georreferenciación:", values.lat !== null && values.lng !== null ? `${values.lat}, ${values.lng}` : NO_DATA],
  ];
  const toc = [
    ...(hasMaps
      ? [{ title: "Mapa de localización", page: pages.maps, sub: "Mapa 1. Localización en el municipio de Puebla · Mapa 2. Localización detallada." }]
      : []),
    ...(started
      ? [
          { title: "Cédula de registro", page: pages.cedula, sub: "Control e identificación, viviendas, áreas verdes, organización y fuentes" },
          { title: "Evidencia fotográfica georreferenciada", page: pages.photos, sub: null as string | null },
        ]
      : []),
  ];

  return (
    <Page size="A4" style={styles.page}>
      {/* Faint concentric arcs behind the lower right, like the municipality's cover art. */}
      <Svg style={{ position: "absolute", right: -110, bottom: FOOTER_H + 10 }} width={420} height={420} viewBox="0 0 420 420">
        {[60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390].map((r) => (
          <Circle key={r} cx={420} cy={420} r={r} fill="none" stroke="#f8f5e8" strokeWidth={6} />
        ))}
      </Svg>

      <Footer />

      <View style={{ marginTop: 60 }}>
        <TriRule />
      </View>

      <View style={{ marginTop: 70 }}>
        <Text style={styles.coverLabel}>EXPEDIENTE</Text>
        <Text style={styles.coverFolio}>{folio}</Text>
        <Text style={styles.coverName}>{values.name}</Text>

        <View style={styles.coverInfo}>
          {info.map(([label, value]) => (
            <View key={label} style={styles.coverInfoRow}>
              <Text style={styles.coverInfoLabel}>{label}</Text>
              <Text style={styles.coverInfoValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      {toc.length > 0 && (
        <View style={{ marginTop: 50 }}>
          <Text style={[styles.coverLabel, { marginBottom: 14 }]}>CONTENIDO</Text>
          {toc.map((item, index) => (
            <View key={item.title} style={styles.tocItem} wrap={false}>
              <View style={styles.tocBar}>
                <Text style={styles.tocNum}>{index + 1}</Text>
              </View>
              <View style={styles.tocBody}>
                <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                  <Text style={styles.tocTitle}>{item.title}</Text>
                  <Text style={styles.tocPage}>Pág. {item.page ?? ""}</Text>
                </View>
                {item.sub && <Text style={styles.tocSub}>{item.sub}</Text>}
              </View>
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}

export function DossierPdf({
  dossier,
  pages = {},
  onLayout,
}: {
  dossier: Dossier;
  pages?: SectionPages;
  /** Called with the finished layout; used by a first pass to learn the section pages */
  onLayout?: (layout: { children?: LayoutNode[] }) => void;
}) {
  const { capture, photos, maps } = dossier;
  const started = capture.submissionId !== null;
  const hasMaps = started && (maps.municipio !== null || maps.street !== null);

  const built = started
    ? buildSections(capture.values, {
        folio: capture.folio,
        responsible: capture.authorName ?? "—",
        visitedAt: capture.visitedAt,
      })
    : null;

  return (
    <Document
      title={`Cédula de Registro ${capture.folio}`}
      author="dash-senso"
      onRender={(event) => {
        const layout = (event as { _INTERNAL__LAYOUT__DATA_?: { children?: LayoutNode[] } })._INTERNAL__LAYOUT__DATA_;
        if (layout) onLayout?.(layout);
      }}
    >
      <Cover capture={capture} hasMaps={hasMaps} started={started} pages={pages} />

      <Page size="A4" style={styles.page}>
        <Footer />

        {/* Order = the cover's index: maps, the cedula (fields 1-21), then the photos (field 22). */}
        {hasMaps && <MapPages capture={capture} maps={maps} />}

        <View break={hasMaps}>
          <PageMark section="cedula" />
          <View style={styles.titleBlock}>
            <Image src={asset("logo.png")} style={styles.logo} />
            <View>
              <Text style={styles.title}>Cédula de Registro</Text>
              <Text style={styles.subtitle}>
                Unidades habitacionales constituidas bajo el régimen de propiedad en condominio – Municipio de Puebla
              </Text>
            </View>
          </View>
          <TriRule />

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
            <>
              {built?.sections.map((section) => <SectionView key={section.letter} section={section} />)}
              <PageMark section="photos" />
              <PhotoAlbum photos={photos} number={built?.photoNumber ?? 0} />
            </>
          )}
        </View>
      </Page>
    </Document>
  );
}
