-- The Shawarma Kasir: skema awal

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS menu_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  category     TEXT    NOT NULL,
  name         TEXT    NOT NULL,
  price_local  INTEGER NOT NULL DEFAULT 0,
  price_gofood INTEGER NOT NULL DEFAULT 0,
  price_grab   INTEGER NOT NULL DEFAULT 0,
  price_shopee INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1,
  sort         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS addons (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  name   TEXT    NOT NULL,
  price  INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort   INTEGER NOT NULL DEFAULT 0
);

-- Satu baris per faktur. lines = JSON snapshot item (nama & harga saat transaksi).
CREATE TABLE IF NOT EXISTS orders (
  id          TEXT    PRIMARY KEY,          -- UUID dibuat di perangkat (aman untuk sinkron offline)
  branch_id   INTEGER NOT NULL DEFAULT 1,
  day         TEXT    NOT NULL,             -- YYYY-MM-DD (waktu lokal WIB)
  no          TEXT    NOT NULL,             -- nomor faktur harian, mis. 001
  ts          INTEGER NOT NULL,             -- epoch ms saat dibuat
  channel     TEXT    NOT NULL,             -- local | gofood | grab | shopee
  pay_method  TEXT    NOT NULL,             -- cash | qris | tf | gofood | grab | shopee
  cash        INTEGER NOT NULL DEFAULT 0,
  subtotal    INTEGER NOT NULL DEFAULT 0,
  item_disc   INTEGER NOT NULL DEFAULT 0,
  gdisc_type  TEXT,
  gdisc_value INTEGER,
  gdisc       INTEGER NOT NULL DEFAULT 0,
  total       INTEGER NOT NULL DEFAULT 0,
  status      TEXT    NOT NULL DEFAULT 'ok', -- ok | void
  edited_at   INTEGER,
  note        TEXT,
  lines       TEXT    NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_day ON orders(day);

CREATE TABLE IF NOT EXISTS order_log (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT    NOT NULL,
  action   TEXT    NOT NULL,                -- create | edit | void | restore
  ts       INTEGER NOT NULL,
  data     TEXT
);
CREATE INDEX IF NOT EXISTS idx_log_order ON order_log(order_id);
