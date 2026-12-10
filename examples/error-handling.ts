import Scaluto, { InsufficientCreditsError, InvalidRequestError, NotFoundError, RateLimitError, ScalutoError } from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

async function main() {
  try {
    await client.renders.create({ template_id: 'does-not-exist' });
  } catch (err) {
    if (err instanceof NotFoundError) {
      console.error('No such template:', err.message, err.requestId);
    } else if (err instanceof InvalidRequestError) {
      // err.param names the offending field, e.g. "modifications.title.font_size"
      console.error(`Invalid request on "${err.param}": ${err.message}`);
    } else if (err instanceof InsufficientCreditsError) {
      console.error('Out of credits — nothing was charged:', err.message);
    } else if (err instanceof RateLimitError) {
      console.error(`Rate limited, retry after ${err.retryAfter}s`);
    } else if (err instanceof ScalutoError) {
      // Any other documented API error — branch on `code` for anything specific.
      console.error(`Scaluto API error (${err.status} ${err.code}):`, err.message);
    } else {
      // A network/timeout failure, or something unrelated to the request.
      throw err;
    }
  }
}

main();
