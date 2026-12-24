import { describe, expect, it } from 'vitest';
import { doqSequentialBuilds } from '../../bin/vite.mjs';

const sleep = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/** Records when each environment starts and ends, like Analog's Nitro plugin: both are requested at once. */
function builder(fail?: string) {
  const events: string[] = [];
  return {
    events,
    async build(environment: string) {
      events.push(`${environment} start`);
      await sleep(environment === 'client' ? 10 : 1);
      events.push(`${environment} end`);
      if (environment === fail) throw new Error(`${environment} failed`);
      return `${environment} output`;
    },
  };
}

describe('UNIT-184 sequential client and SSR builds', () => {
  it('overlaps without the plugin (control)', async () => {
    const target = builder();
    await Promise.all([target.build('client'), target.build('ssr')]);
    expect(target.events).toEqual(['client start', 'ssr start', 'ssr end', 'client end']);
  });

  it('starts an environment only after the previous one ended, and returns each result', async () => {
    const target = builder();
    await doqSequentialBuilds().buildApp(target);
    expect(await Promise.all([target.build('client'), target.build('ssr')])).toEqual(['client output', 'ssr output']);
    expect(target.events).toEqual(['client start', 'client end', 'ssr start', 'ssr end']);
  });

  it('reports a failed environment to its caller without blocking the next one', async () => {
    const target = builder('client');
    await doqSequentialBuilds().buildApp(target);
    const [client, ssr] = await Promise.allSettled([target.build('client'), target.build('ssr')]);
    expect(client).toMatchObject({ status: 'rejected', reason: new Error('client failed') });
    expect(ssr).toEqual({ status: 'fulfilled', value: 'ssr output' });
  });
});
