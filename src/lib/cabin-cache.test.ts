import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';

const CABIN = fileURLToPath(new URL('../../public/cabin/', import.meta.url));
const IMMUTABLE = 'public, max-age=31536000, immutable';

const onDisk = readdirSync(CABIN)
  .filter((f) => f !== 'manifest.json' && !f.startsWith('.'))
  .sort();

async function cabinRules() {
  const rules = (await nextConfig.headers?.()) ?? [];
  return rules.filter((r) => r.source.startsWith('/cabin/'));
}

describe('cabin asset cache headers', () => {
  it('gives exactly the files in public/cabin besides the manifest, by exact path, the immutable header', async () => {
    expect(onDisk.length).toBeGreaterThan(0);
    const rules = await cabinRules();
    expect(rules.map((r) => r.source).sort()).toEqual(onDisk.map((f) => `/cabin/${f}`));
    for (const r of rules) {
      expect(r.headers).toEqual([{ key: 'Cache-Control', value: IMMUTABLE }]);
      expect(r.has ?? r.missing).toBeUndefined();
    }
  });

  it('leaves the manifest and an unknown hashed-shaped name without a rule', async () => {
    const sources = (await cabinRules()).map((r) => r.source);
    expect(sources).not.toContain('/cabin/manifest.json');
    expect(sources).not.toContain('/cabin/cabin.00000000.glb');
    expect(sources.every((s) => !/[:()*+?{}]/.test(s))).toBe(true);
  });
});
