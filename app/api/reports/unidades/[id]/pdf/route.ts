import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";
import { authorizeReports, safeFilename } from "@/features/reports/authorize";
import { getDossier } from "@/features/reports/dossier";
import sharp from "sharp";
import { layoutOnly } from "@/features/reports/dossier";
import { DossierPdf, findSectionPages, type SectionPages } from "@/features/reports/dossier-pdf";

export const runtime = "nodejs"; // react-pdf needs Node APIs
export const maxDuration = 60; // reading and downscaling up to 20 photos

/** On-demand PDF dossier of one unit. Session + role checked on every request; never cached. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/reports/unidades/[id]/pdf">) {
  const { user, denied } = await authorizeReports();
  if (!user) return denied;

  const { id } = await ctx.params;
  const dossier = await getDossier(id);
  if (!dossier) return new Response("No encontrado", { status: 404 });

  // Called as a function (not createElement): renderToBuffer is typed to take the <Document> element itself.
  // Two passes: the cover lists the page each part starts on, which is only known after the layout. The cover is always
  // exactly one page, so the numbers found in the first pass are the final ones.
  // The first pass runs on placeholders (same layout, no image work) and only reads the page numbers.
  let pages: SectionPages = {};
  const blank = { create: { width: 2, height: 2, channels: 3 as const, background: "#ffffff" } };
  const placeholders = { png: await sharp(blank).png().toBuffer(), jpg: await sharp(blank).jpeg().toBuffer() };
  await renderToBuffer(DossierPdf({ dossier: layoutOnly(dossier, placeholders), onLayout: (layout) => (pages = findSectionPages(layout)) }));
  const file = await renderToBuffer(DossierPdf({ dossier, pages }));

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFilename(`expediente_${dossier.capture.folio}`)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
