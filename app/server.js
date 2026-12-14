const express = require('express');
const client = require('prom-client');
const { MongoClient } = require('mongodb');

const app = express();
const VERSION = process.env.APP_VERSION || 'v1';
const TITLE = process.env.APP_TITLE || 'Cats vs Dogs - 2547210';
const memory = { cats: 0, dogs: 0 };
let votes; // MongoDB collection, only when MONGO_URL is set

client.collectDefaultMetrics();
const requests = new client.Counter({ name: 'http_requests_total', help: 'HTTP requests', labelNames: ['status'] });
app.use((req, res, next) => { res.on('finish', () => requests.inc({ status: res.statusCode })); next(); });
app.use(express.urlencoded({ extended: false }));

async function counts() {
  if (!votes) return memory;
  const rows = await votes.find().toArray();
  const out = { cats: 0, dogs: 0 };
  rows.forEach(r => { out[r._id] = r.n; });
  return out;
}

app.get('/', async (req, res) => {
  const c = await counts();
  const card = (pet, emoji, name) => `<button class="card" name="pet" value="${pet}">
<span class="emoji">${emoji}</span><span>${name}</span><strong>${c[pet]}</strong><small>Click to vote</small></button>`;
  res.send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px; font-family: system-ui, sans-serif; text-align: center; color: #f1f5f9;
  background: radial-gradient(circle at top, #1e293b, #0b0f19 70%); }
h1 { font-size: 2.2rem; margin: 0 0 32px; }
form { display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; }
.card { width: 220px; padding: 28px 16px; display: flex; flex-direction: column; align-items: center; gap: 10px;
  font: inherit; font-size: 1.3rem; color: inherit; background: #151c2c; border: 2px solid #2b364d;
  border-radius: 20px; cursor: pointer; transition: transform .2s, border-color .2s, box-shadow .2s; }
.card:hover, .card:focus-visible { transform: translateY(-8px); border-color: #f59e0b; box-shadow: 0 12px 30px #f59e0b40; }
.card + .card:hover, .card + .card:focus-visible { border-color: #38bdf8; box-shadow: 0 12px 30px #38bdf840; }
.card:active { transform: scale(.96); }
.emoji { font-size: 5rem; }
strong { font-size: 2.4rem; }
small, footer { color: #94a3b8; font-size: .85rem; }
footer { margin-top: 32px; }
</style></head><body>
<h1>${TITLE}</h1>
<form method="post" action="/vote">${card('cats', '🐱', 'Cats')}${card('dogs', '🐶', 'Dogs')}</form>
<footer>Version: ${VERSION} | Pod: ${require('os').hostname()}</footer>
</body></html>`);
});
app.post('/vote', async (req, res) => {
  const { pet } = req.body;
  if (!['cats', 'dogs'].includes(pet)) return res.status(400).send('Invalid vote');
  if (votes) await votes.updateOne({ _id: pet }, { $inc: { n: 1 } }, { upsert: true });
  else memory[pet]++;
  res.redirect('/');
});
app.get('/health', (req, res) => res.json({ status: 'ok', version: VERSION }));
app.get('/load', (req, res) => { const end = Date.now() + 200; while (Date.now() < end); res.send('done'); });
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.send(await client.register.metrics());
});

async function start() {
  if (process.env.MONGO_URL) {
    const db = new MongoClient(process.env.MONGO_URL);
    await db.connect();
    votes = db.db().collection('votes');
  }
  app.listen(3000, () => console.log(`Listening on 3000 (${VERSION})`));
}
if (require.main === module) start().catch(e => { console.error(e); process.exit(1); });
module.exports = app;
