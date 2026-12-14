const test = require('node:test');
const assert = require('node:assert');
const app = require('./server');

test('health and home page work', async () => {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.strictEqual((await fetch(`${base}/health`)).status, 200);
    assert.match(await (await fetch(base)).text(), /Cats/);
    const bad = await fetch(`${base}/vote`, { method: 'POST', body: new URLSearchParams({ pet: 'fish' }) });
    assert.strictEqual(bad.status, 400);
  } finally { server.close(); }
});
