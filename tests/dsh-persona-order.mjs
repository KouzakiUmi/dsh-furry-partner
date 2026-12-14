import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apply } from '../lib/index.js';

const root = await mkdtemp(join(tmpdir(), 'furry-persona-order-'));
const id = 'dsh-furry-partner:persona';
function hook(persona = true) {
  let assemble;
  apply({ on(event, handler) {
    assert.equal(event, 'system-prompt/assemble');
    assemble = handler;
  } }, { persona, language: 'en', configPath: join(root, 'missing.json') });
  return input => assemble(null, {}, async () => input);
}

try {
  const assemble = hook();
  const base = Object.freeze({ name: 'harness:identity', text: 'Native identity', order: 4 });
  const suffix = Object.freeze({ name: 'deployment:persona-suffix', text: 'Native suffix', order: 20 });
  const final = Object.freeze({ name: 'final', text: 'Native final', order: 40 });
  const input = { sections: Object.freeze([base, suffix, final]), contexts: [] };
  const result = await assemble(input);
  assert.deepEqual(result.sections.map(row => row.name), [base.name, id, suffix.name, final.name]);
  assert.equal(result.sections[1].order, 12);
  assert.equal(result.sections[0], base);
  assert.equal(result.sections[2], suffix);
  assert.equal(result.contexts, input.contexts);
  assert.equal(await assemble(result), result, 'do not add a duplicate persona');

  const noSuffix = await assemble({ sections: [base, final] });
  assert.ok(noSuffix.sections.at(-1).order > final.order);
  const suffixOnly = await assemble({ sections: [suffix] });
  assert.ok(Number.isFinite(suffixOnly.sections[0].order));
  assert.ok(suffixOnly.sections[0].order < suffix.order);

  const { order: _before, ...legacyBase } = base;
  const { order: _after, ...legacySuffix } = suffix;
  const legacy = await assemble({ sections: [legacyBase, legacySuffix] });
  assert.deepEqual(legacy.sections.map(row => row.name), [base.name, id, suffix.name]);
  assert.equal(Object.hasOwn(legacy.sections[1], 'order'), false);
  assert.equal(await hook(false)(input), input, 'disabled persona does not change the native prompt');
  console.log('Furry Partner persona: ordered Session sections, legacy ordering, no duplicates, and opt-in boundary passed.');
} finally {
  await rm(root, { recursive: true, force: true });
}
