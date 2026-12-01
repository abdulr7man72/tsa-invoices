import { Hono } from 'hono';

const app = new Hono();

const CHANNELS = ['local', 'gofood', 'grab', 'shopee'];
const PAY = ['cash', 'qris', 'tf', 'gofood', 'grab', 'shopee'];
const int = (v, d = 0) => (Number.isFinite(+v) ? Math.round(+v) : d);
const str = (v, max = 200) => String(v ?? '').slice(0, max);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'server_error', message: err.message }, 500);
});

app.get('/api/health', (c) => c.json({ ok: true, ts: Date.now() }));

/* ---------- Menu, tambahan, pengaturan ---------- */
async function readSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of results) {
    try { s[r.key] = JSON.parse(r.value); } catch { s[r.key] = r.value; }
  }
  return s;
}

app.get('/api/bootstrap', async (c) => {
  const db = c.env.DB;
  const [menu, addons, settings] = await Promise.all([
    db.prepare('SELECT * FROM menu_items ORDER BY sort, id').all(),
    db.prepare('SELECT * FROM addons ORDER BY sort, id').all(),
    readSettings(db),
  ]);
  return c.json({ menu: menu.results, addons: addons.results, settings });
});

app.put('/api/menu', async (c) => {
  const { items } = await c.req.json();
  if (!Array.isArray(items)) return c.json({ error: 'items harus array' }, 400);
  const db = c.env.DB;
  const keep = items.filter((i) => i.id).map((i) => int(i.id));
  const stmts = [];
  stmts.push(keep.length
    ? db.prepare(`DELETE FROM menu_items WHERE id NOT IN (${keep.map(() => '?').join(',')})`).bind(...keep)
    : db.prepare('DELETE FROM menu_items'));
  items.forEach((i, idx) => {
    const vals = [str(i.category, 60) || 'Lainnya', str(i.name, 120), int(i.price_local), int(i.price_gofood), int(i.price_grab), int(i.price_shopee), i.active === 0 || i.active === false ? 0 : 1, idx + 1];
    if (!vals[1]) return;
    stmts.push(i.id
      ? db.prepare('INSERT INTO menu_items (id,category,name,price_local,price_gofood,price_grab,price_shopee,active,sort) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category=excluded.category,name=excluded.name,price_local=excluded.price_local,price_gofood=excluded.price_gofood,price_grab=excluded.price_grab,price_shopee=excluded.price_shopee,active=excluded.active,sort=excluded.sort').bind(int(i.id), ...vals)
      : db.prepare('INSERT INTO menu_items (category,name,price_local,price_gofood,price_grab,price_shopee,active,sort) VALUES (?,?,?,?,?,?,?,?)').bind(...vals));
  });
  await db.batch(stmts);
  const { results } = await db.prepare('SELECT * FROM menu_items ORDER BY sort, id').all();
  return c.json({ menu: results });
});

app.put('/api/addons', async (c) => {
  const { items } = await c.req.json();
  if (!Array.isArray(items)) return c.json({ error: 'items harus array' }, 400);
  const db = c.env.DB;
  const keep = items.filter((i) => i.id).map((i) => int(i.id));
  const stmts = [keep.length
    ? db.prepare(`DELETE FROM addons WHERE id NOT IN (${keep.map(() => '?').join(',')})`).bind(...keep)
    : db.prepare('DELETE FROM addons')];
  items.forEach((i, idx) => {
    const vals = [str(i.name, 80), int(i.price), i.active === 0 || i.active === false ? 0 : 1, idx + 1];
    if (!vals[0]) return;
    stmts.push(i.id
      ? db.prepare('INSERT INTO addons (id,name,price,active,sort) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price=excluded.price,active=excluded.active,sort=excluded.sort').bind(int(i.id), ...vals)
      : db.prepare('INSERT INTO addons (name,price,active,sort) VALUES (?,?,?,?)').bind(...vals));
  });
  await db.batch(stmts);
  const { results } = await db.prepare('SELECT * FROM addons ORDER BY sort, id').all();
  return c.json({ addons: results });
});

app.put('/api/settings', async (c) => {
  const body = await c.req.json();
  const allowed = ['store_name', 'receipt_header', 'receipt_footer', 'paper_width'];
  const db = c.env.DB;
  const stmts = Object.entries(body)
    .filter(([k]) => allowed.includes(k))
    .map(([k, v]) => db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, JSON.stringify(v)));
  if (stmts.length) await db.batch(stmts);
  return c.json({ settings: await readSettings(db) });
});

/* ---------- Faktur ---------- */
function cleanOrder(o) {
  if (!o || typeof o.id !== 'string' || o.id.length < 8 || o.id.length > 64) throw new Error('id faktur tidak valid');
  if (!isDay(o.day)) throw new Error('tanggal tidak valid');
  if (!CHANNELS.includes(o.channel)) throw new Error('channel tidak valid');
  if (!PAY.includes(o.pay_method)) throw new Error('metode bayar tidak valid');
  if (!Array.isArray(o.lines)) throw new Error('lines harus array');
  return {
    id: o.id, branch_id: int(o.branch_id, 1) || 1, day: o.day, no: str(o.no, 12), ts: int(o.ts, Date.now()),
    channel: o.channel, pay_method: o.pay_method, cash: int(o.cash), subtotal: int(o.subtotal), item_disc: int(o.item_disc),
    gdisc_type: o.gdisc_type === '%' || o.gdisc_type === 'rp' ? o.gdisc_type : null, gdisc_value: o.gdisc_value == null ? null : int(o.gdisc_value),
    gdisc: int(o.gdisc), total: int(o.total), status: o.status === 'void' ? 'void' : 'ok', edited_at: o.edited_at ? int(o.edited_at) : null,
    note: o.note ? str(o.note, 300) : null, lines: JSON.stringify(o.lines).slice(0, 50000), updated_at: int(o.updated_at, Date.now()),
  };
}
const COLS = ['id', 'branch_id', 'day', 'no', 'ts', 'channel', 'pay_method', 'cash', 'subtotal', 'item_disc', 'gdisc_type', 'gdisc_value', 'gdisc', 'total', 'status', 'edited_at', 'note', 'lines', 'updated_at'];

// Sinkron dari perangkat: upsert banyak faktur sekaligus (aman diulang).
app.post('/api/orders/sync', async (c) => {
  const { orders } = await c.req.json();
  if (!Array.isArray(orders)) return c.json({ error: 'orders harus array' }, 400);
  const db = c.env.DB;
  const done = [], failed = [];
  for (const raw of orders.slice(0, 200)) {
    try {
      const o = cleanOrder(raw);
      const prev = await db.prepare('SELECT status, updated_at FROM orders WHERE id=?').bind(o.id).first();
      if (prev && prev.updated_at >= o.updated_at) { done.push(o.id); continue; }
      const action = !prev ? 'create' : prev.status !== o.status ? (o.status === 'void' ? 'void' : 'restore') : 'edit';
      await db.batch([
        db.prepare(`INSERT INTO orders (${COLS.join(',')}) VALUES (${COLS.map(() => '?').join(',')})
          ON CONFLICT(id) DO UPDATE SET ${COLS.filter((k) => k !== 'id').map((k) => `${k}=excluded.${k}`).join(',')}`).bind(...COLS.map((k) => o[k])),
        db.prepare('INSERT INTO order_log (order_id,action,ts,data) VALUES (?,?,?,?)').bind(o.id, action, Date.now(), JSON.stringify({ total: o.total, status: o.status })),
      ]);
      done.push(o.id);
    } catch (e) {
      failed.push({ id: raw && raw.id, error: e.message });
    }
  }
  return c.json({ done, failed });
});

app.get('/api/orders', async (c) => {
  const day = c.req.query('day');
  const from = c.req.query('from') || day, to = c.req.query('to') || day;
  if (!isDay(from) || !isDay(to)) return c.json({ error: 'day atau from/to wajib YYYY-MM-DD' }, 400);
  if (to < from) return c.json({ error: 'to sebelum from' }, 400);
  const { results } = await c.env.DB.prepare('SELECT * FROM orders WHERE day BETWEEN ? AND ? ORDER BY ts LIMIT 5000').bind(from, to).all();
  return c.json({ orders: results.map((r) => ({ ...r, lines: JSON.parse(r.lines) })) });
});

// Ringkasan per hari untuk kalender
app.get('/api/summary', async (c) => {
  const month = c.req.query('month');
  if (!/^\d{4}-\d{2}$/.test(month || '')) return c.json({ error: 'month wajib YYYY-MM' }, 400);
  const { results } = await c.env.DB.prepare("SELECT day, COUNT(*) n, SUM(total) total FROM orders WHERE day LIKE ? AND status='ok' GROUP BY day").bind(month + '-%').all();
  return c.json({ days: results });
});

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

export default app;
