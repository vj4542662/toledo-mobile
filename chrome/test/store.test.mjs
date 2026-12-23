import test from 'node:test';
import assert from 'node:assert/strict';
import { mutate, peek, refresh } from '../src/ui/store.js';

/** answers that arrive when the test says so */
function slow() { const wait = []; const f = () => new Promise((ok) => wait.push(ok)); return { f, wait, say: async (v) => { while (!wait.length) await null; wait.shift()(v); } }; }
test('an answer from before your change does not undo it', async () => {
  const s = slow(), p = refresh('a', s.f); await null; await null;
  mutate('a', ['mijn bericht']); s.say(['oud']); s.say(['oud', 'mijn bericht']); await p;
  assert.deepEqual(peek('a'), ['oud', 'mijn bericht']);
});
test('asking again after saving does not settle for a question that was already on its way', async () => {
  const s = slow(), p = refresh('b', s.f); await null; await null;
  const r = refresh('b', s.f); s.say('voor het bewaren'); s.say('na het bewaren'); await Promise.all([p, r]);
  assert.equal(peek('b'), 'na het bewaren');
});
test('without a change one question is enough', async () => {
  let n = 0; await refresh('c', async () => ++n); assert.equal(n, 1); assert.equal(peek('c'), 1);
});
