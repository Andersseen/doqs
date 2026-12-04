import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { angular22Range } from './analog-pin.ts';

const read = (file: string) => readFile(resolve(import.meta.dirname, file), 'utf8');

describe('UNIT-253 generated consumers keep strict peers without exceptions', () => {
  it('pins Angular 22 to a bounded line', () => expect(angular22Range).toMatch(/^~22\.\d+\.\d+$/));

  it.each(['consumer.ts', 'init-consumer.ts'])(
    '%s declares no peer exception and uses the pinned line',
    async (file) => {
      const source = await read(file);
      expect(source).not.toMatch(
        /peerDependencyRules|allowedVersions|strict-peer-dependencies=false|strictPeerDependencies/,
      );
      expect(source).toContain('angular22Range');
      expect(source).toContain('strict-peer-dependencies=true');
    },
  );
});
