import sharp from "sharp";

/**
 * Street-level map for the dossier PDF, no API key: stitches OpenStreetMap tiles and draws the pin, a north arrow and
 * a scale bar. Text ("N", "200 m") is NOT drawn here: SVG text needs system fonts that serverless has none of, so the
 * PDF overlays it with its own font using the geometry exported below.
 * 5x3 tiles per map (15 requests), identified with a User-Agent as the OSM tile policy asks; tiles are cached in memory
 * so re-printing or exporting neighbouring units does not hit tile.openstreetmap.org again. The PDF must show the
 * "© OpenStreetMap contributors" attribution next to the image. If the volume ever grows past a few hundred maps a
 * day, switch to a paid tile provider instead of this one.
 */
const ZOOM = 17; // ~1.1 m per px at Puebla's latitude: a unit and its streets fit in the frame
const TILE = 256;
const COLS = 5;
const ROWS = 3;
export const MAP_WIDTH = 768;
export const MAP_HEIGHT = 432; // 16:9
const USER_AGENT = "dash-senso-census/1.0 (padron de unidades habitacionales, Puebla)";
const TILE_TTL_MS = 6 * 60 * 60 * 1000;
const TILE_CACHE_MAX = 300;

/** Where the PDF places its text over the image (px, image coordinates). */
export const MAP_LAYOUT = {
  arrowX: MAP_WIDTH - 40, // centre of the north arrow
  arrowTop: 18,
  arrowBottom: 62,
  scaleX: 22, // left end of the scale bar
  scaleY: MAP_HEIGHT - 26,
};

export type StreetMap = { image: Buffer; scaleLabel: string; scalePx: number };

const tileCache = new Map<string, { at: number; data: Buffer }>();

async function fetchTile(x: number, y: number): Promise<Buffer | null> {
  const key = `${ZOOM}/${x}/${y}`;
  const hit = tileCache.get(key);
  if (hit && Date.now() - hit.at < TILE_TTL_MS) return hit.data;

  try {
    const response = await fetch(`https://tile.openstreetmap.org/${key}.png`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = Buffer.from(await response.arrayBuffer());
    if (tileCache.size >= TILE_CACHE_MAX) tileCache.delete(tileCache.keys().next().value!);
    tileCache.set(key, { at: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

/** Crimson teardrop pin whose tip sits at the bottom centre of its own box (so the tip lands on the coordinate). */
const PIN_W = 34;
const PIN_H = 46;
const PIN_PATH = `<path d="M17 45 C17 45 2 27 2 16 A15 15 0 0 1 32 16 C32 27 17 45 17 45 Z" fill="#9b2247" stroke="#ffffff" stroke-width="2.5"/><circle cx="17" cy="16" r="6" fill="#ffffff"/>`;

const NICE_METERS = [20, 50, 100, 200, 500, 1000];

function overlay(scalePx: number) {
  const { arrowX, arrowTop, arrowBottom, scaleX, scaleY } = MAP_LAYOUT;
  const px = MAP_WIDTH / 2 - PIN_W / 2;
  const py = MAP_HEIGHT / 2 - PIN_H;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP_WIDTH}" height="${MAP_HEIGHT}" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}">
      <g transform="translate(${px} ${py})">${PIN_PATH}</g>
      <polygon points="${arrowX},${arrowTop} ${arrowX - 9},${arrowBottom} ${arrowX},${arrowBottom - 11} ${arrowX + 9},${arrowBottom}" fill="#611232" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
      <g stroke-linecap="butt">
        <path d="M${scaleX} ${scaleY - 7} V${scaleY} H${scaleX + scalePx} V${scaleY - 7}" fill="none" stroke="#ffffff" stroke-width="7"/>
        <path d="M${scaleX} ${scaleY - 7} V${scaleY} H${scaleX + scalePx} V${scaleY - 7}" fill="none" stroke="#2b2b2b" stroke-width="3"/>
      </g>
    </svg>`,
  );
}

/** The map, or null when any tile could not be fetched (the PDF then simply has no street map). */
export async function renderStreetMap(lat: number, lng: number): Promise<StreetMap | null> {
  try {
    const n = 2 ** ZOOM;
    const xf = ((lng + 180) / 360) * n;
    const latRad = (lat * Math.PI) / 180;
    const yf = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
    const tx = Math.floor(xf) - 2;
    const ty = Math.floor(yf) - 1;

    const coords = Array.from({ length: ROWS }, (_, row) => Array.from({ length: COLS }, (_, col) => ({ row, col }))).flat();
    const tiles = await Promise.all(coords.map(({ row, col }) => fetchTile(tx + col, ty + row)));
    if (tiles.some((tile) => tile === null)) return null;

    // The point inside the 1280x768 canvas; with 2 tiles to the left and 1 above it always leaves a full crop around it.
    const left = Math.round((xf - tx) * TILE - MAP_WIDTH / 2);
    const top = Math.round((yf - ty) * TILE - MAP_HEIGHT / 2);

    const metersPerPx = (156543.03392 * Math.cos(latRad)) / n;
    const meters = [...NICE_METERS].reverse().find((m) => m / metersPerPx <= MAP_WIDTH * 0.28) ?? NICE_METERS[0];
    const scalePx = Math.round(meters / metersPerPx);

    const canvas = await sharp({ create: { width: COLS * TILE, height: ROWS * TILE, channels: 3, background: "#e8e0d8" } })
      .composite(tiles.map((tile, i) => ({ input: tile!, left: coords[i].col * TILE, top: coords[i].row * TILE })))
      .png()
      .toBuffer();

    const image = await sharp(canvas)
      .extract({ left, top, width: MAP_WIDTH, height: MAP_HEIGHT })
      .composite([{ input: overlay(scalePx), left: 0, top: 0 }])
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();

    return { image, scaleLabel: meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, scalePx };
  } catch (error) {
    console.error("[dossier] could not render street map", error);
    return null;
  }
}
