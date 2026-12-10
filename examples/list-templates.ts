import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  // Manual pagination: inspect one page, fetch the next yourself.
  const page = await client.templates.list({ limit: 25 });
  console.log(`First page: ${page.data.length} templates, hasMore=${page.hasMore}`);

  const page2 = await page.getNextPage();
  if (page2) console.log(`Second page: ${page2.data.length} templates`);

  // Automatic pagination: iterate every template across every page, fetched
  // lazily — this never loads the whole collection into memory at once.
  let count = 0;
  for await (const template of client.templates.list({ q: 'promo' })) {
    count++;
    console.log(template.id, template.name);
  }
  console.log(`Total matching "promo": ${count}`);

  // Or collect everything into an array, when the collection is small/bounded.
  const allFonts = await client.fonts.list(); // not paginated — a plain array
  console.log(`${allFonts.length} fonts available`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
