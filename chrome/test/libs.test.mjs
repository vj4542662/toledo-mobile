import test from 'node:test';
import assert from 'node:assert/strict';

const asked = []; let hold;
globalThis.__READONLY__ = false;
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (u) => {
  const p = new URL(u).pathname.replace('/api', ''); asked.push(p); if (/^\/locations\/(?![1-5]$|20$)/.test(p)) await hold;
  const v = p === '/tiles' ? [{ name: 'Leuven', tileGroup: 1, locations: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, unit: 'Bib ' + (i + 1) })) }] : p.startsWith('/locations') ? { openingHoursToday: '08:00 - 22:00', zones: [] } : p === '/resourcetypes' ? [{ id: 302 }] : { capacity: 10, occupancy: 5 };
  return new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
};
const N = await import('../src/net.js'), { libs } = await import('../src/data/kurt.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
test('your libraries come first, the others follow without you waiting for them', async () => {
  let go, full; hold = new Promise((r) => { go = r; });
  const done = new Promise((r) => { full = r; }), a = await libs(null, ['20'], full);
  assert.deepEqual(a.l.map((x) => x.id), [1, 2, 3, 4, 20]); assert.equal(a.todo, true); assert.ok(a.l.every((x) => x.occ.free === 5));
  go(); const b = await done; assert.equal(b.l.length, 20); assert.deepEqual(b.l.map((x) => x.id), Array.from({ length: 20 }, (_, i) => i + 1)); assert.ok(!b.todo);
  asked.length = 0; const c = await libs(b); assert.equal(c.l.length, 20); assert.ok(!asked.some((p) => /^\/(locations|resourcetypes)/.test(p)), 'names and hours are asked once a day');
});
