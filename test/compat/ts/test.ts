// Verifies the packed npm artifact's TypeScript declarations: that the SDK
// can be imported, and that constructor arguments, method parameters and
// response types are correctly inferred. Type-checked only (`tsc --noEmit`);
// no real network calls are made.
import Scaluto, { ScalutoError, type CreateRenderParams } from 'scaluto';
import type { Render } from 'scaluto';

const client = new Scaluto({ apiKey: 'test-api-key', timeout: 5000, maxRetries: 1 });

// @ts-expect-error apiKey must be a string
new Scaluto({ apiKey: 123 });

const params: CreateRenderParams = {
  template_id: 12,
  modifications: {
    title: { text: 'Launch day', color: '#ffffff', font_size: 64 },
  },
};

async function typeCheck(): Promise<void> {
  const render: Render = await client.renders.create(params);
  const url: string | null | undefined = render.url;
  void url;

  if (false as boolean) {
    throw new ScalutoError({ message: 'unreachable, type-check only' });
  }
}

void typeCheck;
