import { get } from "@vercel/blob";
import sharp from "sharp";
import { getCapture, type CaptureData } from "@/features/census/queries";
import { BLOB_ACCESS } from "@/lib/blob";
import { prisma } from "@/lib/prisma";
import { renderMunicipioMap, type MunicipioMap } from "./municipio-map";
import { renderStreetMap, type StreetMap } from "./static-map";

/**
 * Every photo is re-encoded to a small JPEG before it goes in the PDF: react-pdf only embeds JPEG/PNG, and the route
 * answers through a Vercel function with a 4.5MB response cap (the Descargar PDFs zip also adds them all up). A photo
 * prints at about 6 cm wide, so 800px is already ~330 dpi. The originals stay in the photos ZIP.
 * sharp's prebuilt binary decodes JPEG, PNG, WebP and AVIF but NOT HEIC (HEVC), so HEIC photos fall back to a
 * "No disponible" tile.
 */
const MAX_SIDE = 800; // px, long side
const JPEG_QUALITY = 68;
const PHOTO_BATCH = 4; // bounded: full-size photos are held in memory while they are converted

export type DossierPhoto = {
  id: string;
  contentType: string;
  /** null = could not be decoded (e.g. HEIC) or the blob could not be read */
  image: { data: Buffer; format: "jpg" } | null;
};

export type Dossier = {
  capture: CaptureData;
  photos: DossierPhoto[];
  /** Location maps; null when the unit has no coordinates or the map could not be built */
  maps: { municipio: MunicipioMap | null; street: StreetMap | null };
};

async function readPhoto(pathname: string): Promise<DossierPhoto["image"]> {
  try {
    const blob = await get(pathname, { access: BLOB_ACCESS });
    if (!blob || blob.statusCode !== 200) return null;

    const original = Buffer.from(await new Response(blob.stream).arrayBuffer());
    const data = await sharp(original)
      .rotate() // apply EXIF orientation, otherwise phone photos come out sideways
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }) // PNG/WebP transparency would turn black as JPEG
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
      .toBuffer();
    return { data, format: "jpg" };
  } catch (error) {
    // One unreadable photo must not take the whole dossier down; it is shown as "no disponible".
    console.error("[dossier] could not read photo", pathname, error);
    return null;
  }
}

/**
 * Same dossier with the photos and maps swapped for empty placeholders. Photo tiles and map frames have fixed sizes, so
 * the layout (and therefore every page number) is identical, but a first pass over it skips the image work.
 */
export function layoutOnly(dossier: Dossier, placeholders: { png: Buffer; jpg: Buffer }): Dossier {
  return {
    ...dossier,
    photos: dossier.photos.map((photo) => ({ ...photo, image: null })),
    maps: {
      municipio: dossier.maps.municipio && { ...dossier.maps.municipio, image: placeholders.png },
      street: dossier.maps.street && { ...dossier.maps.street, image: placeholders.jpg },
    },
  };
}

export async function getDossier(unitId: string): Promise<Dossier | null> {
  const capture = await getCapture(unitId);
  if (!capture) return null;

  const evidence = capture.submissionId
    ? await prisma.evidence.findMany({
        where: { submissionId: capture.submissionId, kind: "PHOTO", status: "CONFIRMED" },
        select: { id: true, pathname: true, contentType: true },
        orderBy: { createdAt: "asc" },
      })
    : [];

  const photos: DossierPhoto[] = [];
  for (let i = 0; i < evidence.length; i += PHOTO_BATCH) {
    const batch = evidence.slice(i, i + PHOTO_BATCH);
    const images = await Promise.all(batch.map((e) => readPhoto(e.pathname)));
    batch.forEach((e, n) => photos.push({ id: e.id, contentType: e.contentType, image: images[n] }));
  }

  const { lat, lng } = capture.values;
  const [municipio, street] =
    lat !== null && lng !== null ? await Promise.all([renderMunicipioMap(lat, lng), renderStreetMap(lat, lng)]) : [null, null];

  return { capture, photos, maps: { municipio, street } };
}
