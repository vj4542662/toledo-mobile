import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__READONLY__ = false;
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
let answer; globalThis.chrome = { runtime: { sendMessage: async () => { if (answer instanceof Error) throw answer; return answer; } } };
const { adPage } = await import('../src/data/services.js');
const why = (a) => { answer = a; return adPage('800').then(() => 'ok', (e) => ({ auth: !!e.auth, at: e.at, status: e.status })); };

test('Ad Valvas: no answer at all means that you are signed out there, a fault of its own does not', async () => {
  const url = 'https://icts-p-toledo-valvas.cloud.icts.kuleuven.be/student/messages/800';
  assert.deepEqual(await why({ status: 0, err: 'Failed to fetch' }), { auth: true, at: 'valvas', status: 0 });
  assert.deepEqual(await why({ status: 401 }), { auth: true, at: 'valvas', status: 401 });
  assert.deepEqual(await why({ status: 500, type: 'text/html', url, text: 'stuk' }), { auth: false, at: 'valvas', status: 500 });
  assert.deepEqual(await why(new Error('Extension context invalidated.')), { auth: false, at: 'valvas', status: 0 }); // updated just now: the page has to be loaded again
  assert.equal(await why({ status: 200, type: 'text/html', url, text: '<p>x</p>' }), 'ok');
});
