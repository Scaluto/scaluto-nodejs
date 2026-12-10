import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  // Synchronous by default for a still image: waits up to 30s and returns the finished render.
  const render = await client.renders.create({
    template_id: 12, // the number shown in the editor's API tab, or the template's raw UUID
    modifications: {
      title: { text: 'Launch day', color: '#ffffff', font_size: 64 },
      logo: { image_url: 'https://example.com/logo.png' },
    },
    output: { format: 'png' },
    external_id: 'order-8841',
  });

  console.log(render.status); // "completed" (or "processing" if it ran past the 30s sync wait)
  console.log(render.url); // where the file is — null until completed

  // A gif defaults to async, and any render can be made async explicitly.
  // createAndPoll() submits it and polls until it finishes, instead of you
  // writing the polling loop yourself:
  const gif = await client.renders.createAndPoll({ template_id: 12, output: { format: 'gif' } }, { intervalMs: 1000, timeoutMs: 60_000 });
  console.log(gif.status, gif.url);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
