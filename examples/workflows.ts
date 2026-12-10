import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  // Create a workflow: one webhook destination, no spreadsheet source (the
  // /v1 write shape is deliberately narrower than the editor's own save).
  const workflow = await client.workflows.create({
    name: 'Daily leaderboard image',
    template_id: 'tpl_abc123',
    trigger: 'schedule',
    schedule: { cron: '0 9 * * *' },
    timezone: 'America/Los_Angeles',
    destination_webhook_url: 'https://example.com/hooks/leaderboard',
    enabled: true,
  });
  console.log('created', workflow.id);

  // Retrieve it with its inputs, pause/resume it:
  const detail = await client.workflows.retrieve(workflow.id!);
  console.log(detail.inputs);
  await client.workflows.pause(workflow.id!);
  await client.workflows.resume(workflow.id!);

  // Run it on demand right now, and wait for that run to finish:
  const run = await client.workflows.runs.triggerAndPoll(workflow.id!, { data: { player: 'ada' } });
  console.log(run.status, run.render_id);

  // List its run history:
  for await (const pastRun of client.workflows.runs.list(workflow.id!, { limit: 10 })) {
    console.log(pastRun.id, pastRun.status, pastRun.fired_by);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
