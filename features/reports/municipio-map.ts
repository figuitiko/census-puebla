import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * Locator map of the whole Municipio de Puebla with the unit as a dot. The boundary is bundled
 * (assets/pdf/puebla-municipio.json, OpenStreetMap relation 3986722, simplified), so it needs no network at print time.
 * Like the street map it draws shapes only; the PDF overlays all text.
 */
const WIDTH = 760;
const PAD = 24;
const NICE_KM = [1, 2, 5, 10, 20];

type Ring = [number, number][];
const boundary: { coordinates: Ring[][] } = JSON.parse(
  readFileSync(path.join(process.cwd(), "assets", "pdf", "puebla-municipio.json"), "utf8"),
);

export type MunicipioMap = {
  image: Buffer;
  width: number;
  height: number;
  /** the unit, in image pixels */
  pin: { x: number; y: number };
  scaleLabel: string;
  scalePx: number;
  /** north arrow centre / extent, image pixels */
  arrow: { x: number; top: number; bottom: number };
  scale: { x: number; y: number };
};

export async function renderMunicipioMap(lat: number, lng: number, color = { fill: "#f3efe6", line: "#235b4e" }): Promise<MunicipioMap | null> {
  try {
    const rings = boundary.coordinates.flat();
    const points = rings.flat();
    const lngs = points.map(([x]) => x);
    const lats = points.map(([, y]) => y);
    const [minLng, maxLng, minLat, maxLat] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
    const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);

    const pxPerDegree = (WIDTH - 2 * PAD) / ((maxLng - minLng) * kx); // px per degree of latitude
    const height = Math.round((maxLat - minLat) * pxPerDegree + 2 * PAD);
    const project = (x: number, y: number): [number, number] => [PAD + (x - minLng) * kx * pxPerDegree, PAD + (maxLat - y) * pxPerDegree];

    const path = rings.map((ring) => `M${ring.map(([x, y]) => project(x, y).map((v) => v.toFixed(1)).join(" ")).join("L")}Z`).join("");
    const [pinX, pinY] = project(lng, lat);

    const metersPerPx = 111_200 / pxPerDegree;
    const km = [...NICE_KM].reverse().find((k) => (k * 1000) / metersPerPx <= WIDTH * 0.3) ?? NICE_KM[0];
    const scalePx = Math.round((km * 1000) / metersPerPx);

    const arrow = { x: WIDTH - 40, top: PAD, bottom: PAD + 50 };
    const scale = { x: PAD + 4, y: height - PAD - 4 };

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
      <rect width="100%" height="100%" fill="#ffffff"/>
      <path d="${path}" fill="${color.fill}" stroke="${color.line}" stroke-width="3" stroke-linejoin="round" fill-rule="evenodd"/>
      <circle cx="${pinX.toFixed(1)}" cy="${pinY.toFixed(1)}" r="13" fill="#9b2247" fill-opacity="0.22"/>
      <circle cx="${pinX.toFixed(1)}" cy="${pinY.toFixed(1)}" r="7.5" fill="#9b2247" stroke="#ffffff" stroke-width="2.5"/>
      <polygon points="${arrow.x},${arrow.top} ${arrow.x - 9},${arrow.bottom} ${arrow.x},${arrow.bottom - 11} ${arrow.x + 9},${arrow.bottom}" fill="#611232"/>
      <path d="M${scale.x} ${scale.y - 8} V${scale.y} H${scale.x + scalePx} V${scale.y - 8}" fill="none" stroke="#2b2b2b" stroke-width="3"/>
    </svg>`;

    const image = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
    return { image, width: WIDTH, height, pin: { x: pinX, y: pinY }, scaleLabel: `${km} km`, scalePx, arrow, scale };
  } catch (error) {
    console.error("[dossier] could not render municipio map", error);
    return null;
  }
}
