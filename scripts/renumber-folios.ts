import { prisma } from "@/lib/prisma";

/**
 * Renumbers the folios of the current campaign into one consecutive run (UH-001, UH-002, ...) keeping the
 * current relative order. Dry run by default: prints old -> new. Pass --apply to write. The (campaignId, folio)
 * unique index would collide mid-way (UH-007 -> UH-006 while UH-006 is still taken), so it goes through a
 * temporary folio in one transaction.
 */
async function main() {
  const apply = process.argv.includes("--apply");

  const campaign = await prisma.campaign.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true } });
  if (!campaign) return console.log("No campaign.");

  const units = await prisma.campaignUnit.findMany({
    where: { campaignId: campaign.id },
    select: { id: true, folio: true, legacyFolio: true, complex: { select: { name: true } } },
  });
  const number = (folio: string) => Number(folio.replace(/\D/g, "")) || 0;
  units.sort((a, b) => number(a.folio) - number(b.folio));

  const plan = units.map((unit, index) => ({ ...unit, next: `UH-${String(index + 1).padStart(3, "0")}` }));
  const changes = plan.filter((row) => row.folio !== row.next);

  for (const row of plan) console.log(`${row.folio} -> ${row.next}${row.folio === row.next ? "  (same)" : ""}  ${row.complex.name}`);
  console.log(`\n${plan.length} units, ${changes.length} change.`);

  if (!apply) return console.log("Dry run. Pass --apply to write.");
  if (changes.length === 0) return;

  await prisma.$transaction(async (tx) => {
    // The old folio is kept in legacyFolio (never overwritten if already set), so the change is reversible.
    for (const row of changes) {
      await tx.campaignUnit.update({
        where: { id: row.id },
        data: { folio: `TMP-${row.id}`, legacyFolio: row.legacyFolio ?? row.folio },
      });
    }
    for (const row of changes) await tx.campaignUnit.update({ where: { id: row.id }, data: { folio: row.next } });
  }, { timeout: 120_000 }); // 2 x N round trips to a remote DB: the 5s default is not enough
  console.log("Applied.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
