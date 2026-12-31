/** Ordered, append-only migrations. Never edit a shipped entry; add a new one. */
export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin','staff')),
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','pending','active','suspended','closed','rejected')),
  must_reset_password INTEGER NOT NULL DEFAULT 0,
  first_login_at TEXT,
  legacy_id INTEGER UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE staff_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  sensitive_json_enc BLOB,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  postcode TEXT,
  latitude REAL,
  longitude REAL,
  geofence_radius_m INTEGER NOT NULL DEFAULT 100,
  instructions TEXT,
  photo_path TEXT,
  color TEXT,
  legacy_id INTEGER UNIQUE
);
CREATE TABLE rotas (
  id TEXT PRIMARY KEY,
  week_start TEXT NOT NULL UNIQUE CHECK (strftime('%w', week_start) = '1'),
  published INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE shifts (
  id TEXT PRIMARY KEY,
  rota_id TEXT REFERENCES rotas(id) ON DELETE SET NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','cancelled','completed')),
  recurrence_json TEXT,
  legacy_id INTEGER UNIQUE
);
CREATE INDEX shifts_starts_at ON shifts(starts_at);
CREATE TABLE shift_assignments (
  shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  response TEXT NOT NULL DEFAULT 'pending' CHECK (response IN ('pending','accepted','declined')),
  PRIMARY KEY (shift_id, user_id)
);
CREATE TABLE attendance (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clock_in_at TEXT,
  clock_out_at TEXT,
  clock_in_lat REAL, clock_in_lng REAL,
  clock_out_lat REAL, clock_out_lng REAL,
  UNIQUE (shift_id, user_id)
);
CREATE TABLE location_failures (
  id TEXT PRIMARY KEY,
  shift_id TEXT REFERENCES shifts(id) ON DELETE SET NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  distance_m REAL,
  occurred_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  keys_json TEXT NOT NULL
);
-- Written in the same transaction as the notification; a worker polls and retries (at-least-once).
CREATE TABLE push_outbox (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
  delivered_at TEXT,
  last_error TEXT
);
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  file_path TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  legacy_id INTEGER UNIQUE
);
`
  },
  {
    version: 2,
    sql: `
ALTER TABLE shifts ADD COLUMN parent_id TEXT REFERENCES shifts(id) ON DELETE SET NULL;
ALTER TABLE shifts ADD COLUMN is_recurring INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX shifts_parent_start ON shifts(parent_id, starts_at) WHERE parent_id IS NOT NULL;
`
  },
  {
    version: 3,
    sql: `
CREATE TABLE password_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('invite','reset')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);
`
  }
];
