import { get } from "@vercel/blob";
import { zipSync } from "fflate";
import type { NextRequest } from "next/server";
import { authorizeReports, safeFilename } from "@/features/reports/authorize";
import { BLOB_ACCESS } from "@/lib/blob";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const BATCH = 5;
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };

/** ZIP with the original confirmed photos of one unit. Session + role checked on every request; never cached. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/reports/unidades/[id]/photos">) {
  const { user, denied } = await authorizeReports();
  if (!user) return denied;

  const { id } = await ctx.params;
  const unit = await prisma.campaignUnit.findUnique({
    where: { id },
    select: {
      folio: true,
      submission: {
        select: {
          evidence: {
            where: { kind: "PHOTO", status: "CONFIRMED" },
            select: { pathname: true, contentType: true },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });
  if (!unit) return new Response("No encontrado", { status: 404 });

  const evidence = unit.submission?.evidence ?? [];
  if (evidence.length === 0) return new Response("Sin fotos", { status: 404 });

  const files: Record<string, Uint8Array> = {};
  for (let i = 0; i < evidence.length; i += BATCH) {
    const batch = evidence.slice(i, i + BATCH);
    const buffers = await Promise.all(
      batch.map(async (e) => {
        const blob = await get(e.pathname, { access: BLOB_ACCESS });
        if (!blob || blob.statusCode !== 200) return null;
        return new Uint8Array(await new Response(blob.stream).arrayBuffer());
      }),
    );
    for (const [n, data] of buffers.entries()) {
      // A partial ZIP would look complete, so fail loudly instead.
      if (!data) return new Response("No se pudo leer una de las fotos", { status: 502 });
      const index = String(i + n + 1).padStart(2, "0");
      const ext = EXTENSIONS[batch[n].contentType] ?? "jpg";
      files[`${safeFilename(unit.folio)}_${index}.${ext}`] = data;
    }
  }

  // level 0: photos are already compressed, deflating them only burns CPU.
  const zip = zipSync(files, { level: 0 });

  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${safeFilename(`fotos_${unit.folio}`)}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
