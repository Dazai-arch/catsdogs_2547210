const express = require('express');
const client = require('prom-client');
const { MongoClient } = require('mongodb');

const app = express();
const VERSION = process.env.APP_VERSION || 'v1';
const TITLE = process.env.APP_TITLE || 'Cats vs Dogs Voting';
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
  res.send(`<h1>${TITLE}</h1><p>Version: ${VERSION} | Pod: ${require('os').hostname()}</p>
<form method="post" action="/vote"><button name="pet" value="cats">Cats (${c.cats})</button>
<button name="pet" value="dogs">Dogs (${c.dogs})</button></form>`);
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
