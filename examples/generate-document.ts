import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  // Documents are always async — createAndPoll() submits the job and waits
  // for it to finish (succeeded, partial, or failed) instead of you writing
  // your own poll loop.
  const document = await client.documents.createAndPoll(
    {
      template_id: 45,
      variables: {
        global: { brand: 'Acme Co.' },
        pages: { pg_cover: { title: 'Q4 Report' } },
      },
      output: { modes: ['pdf', 'images'] },
    },
    { intervalMs: 2000, timeoutMs: 120_000 },
  );

  console.log(document.status); // "succeeded", "partial" or "failed"
  console.log(document.outputs?.pdf_url);
  for (const page of document.pages ?? []) {
    console.log(page.position, page.status, page.image_url);
  }

  // Only pages still in a failed state are re-queued on retry.
  if (document.status === 'partial') {
    const retried = await client.documents.retry(document.id!);
    console.log('retried:', retried.status);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
