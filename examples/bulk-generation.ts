import { readFileSync } from 'node:fs';
import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  const csv = readFileSync('./rows.csv', 'utf8'); // 1-500 data rows, per the API's limit

  const job = await client.bulkJobs.create({
    template_id: 'tpl_abc123',
    file_name: 'rows.csv',
    csv,
  });

  console.log(job.id, job.status, job.total_records);

  // Bulk jobs don't have a documented "processing" poll contract like
  // renders/documents do, but you can still poll retrieve() yourself:
  let current = job;
  while (current.status === 'running') {
    await new Promise((r) => setTimeout(r, 5000));
    current = await client.bulkJobs.retrieve(job.id!);
    console.log(`${current.rendered_count}/${current.total_records} rendered, ${current.failed_count} failed`);
  }

  if (current.status === 'complete') {
    console.log('Done.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
