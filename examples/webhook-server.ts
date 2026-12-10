// A minimal HTTP server verifying both of Scaluto's webhook signing schemes.
// Run with: SCALUTO_API_KEY=... SCALUTO_WEBHOOK_SECRET=... npx tsx examples/webhook-server.ts
import { createServer } from 'node:http';
import { verifyRenderWebhookSignature, verifyWebhookEndpointSignature, WebhookSignatureError } from 'scaluto';

const apiKey = process.env.SCALUTO_API_KEY!;
const webhookSecret = process.env.SCALUTO_WEBHOOK_SECRET; // whsec_... from POST /v1/webhooks

const server = createServer((req, res) => {
  const chunks: Array<Buffer> = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const rawBody = Buffer.concat(chunks).toString('utf8');
    const signature = req.headers['x-scaluto-signature'] as string | undefined;

    if (!signature) {
      res.writeHead(400).end('missing signature');
      return;
    }

    try {
      if (req.url === '/hooks/render') {
        // output.webhook_url deliveries — signed with the API key that created the render.
        verifyRenderWebhookSignature(rawBody, signature, apiKey);
      } else if (req.url === '/hooks/events' && webhookSecret) {
        // POST /v1/webhooks endpoint deliveries — signed with that endpoint's own secret.
        verifyWebhookEndpointSignature(rawBody, signature, webhookSecret);
      } else {
        res.writeHead(404).end();
        return;
      }
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        res.writeHead(401).end('invalid signature');
        return;
      }
      throw err;
    }

    const event = JSON.parse(rawBody);
    console.log('Verified event:', event.type ?? event.object, event.id);

    // Answer with any 2xx within 15 seconds — Scaluto retries otherwise.
    res.writeHead(200).end('ok');
  });
});

server.listen(3000, () => console.log('Listening on :3000'));
