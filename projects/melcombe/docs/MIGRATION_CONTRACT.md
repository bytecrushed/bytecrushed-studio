# Legacy → new Melcombe data contract (draft)

Target: the `data/` directory of the new app. The legacy admin-UI importer writes a **staging** `data/` (never the live one); an operator-confirmed step installs it.

## Layout
- `data/installation.json` — `{ installId, schemaVersion, createdAt }`; presence makes the app treat the install as ready (no first-run setup).
- `data/app.db` — SQLite (WAL). Schema: `src/lib/db/migrations.ts`; apply with `openDatabase()` semantics (`schema_migrations`).
- `data/secrets/encryption.key` — base64 32-byte AES-256-GCM key (mode 0600). Back up independently of `app.db`.
- `data/uploads/` — files referenced by `documents.file_path`, `locations.photo_path` (relative paths).

## Mapping rules
| Legacy | New | Notes |
|---|---|---|
| `users` (int id) | `users` (uuid id, `legacy_id`) | Email is the login. Legacy bcrypt hashes are **not** imported: `password_hash` NULL, `must_reset_password=1`, reset link sent. Sessions not transferred. |
| Fernet-encrypted fields (`ENCRYPTION_PASSWORD`/`SALT`, PBKDF2 100k) | `staff_profiles.sensitive_json_enc` | Decrypt with `decryptLegacyFernet`, re-encrypt with the vault key. Undecryptable records are reported, never silently dropped. |
| shifts (`parent_id`, `is_recurring`, `place_name`, `postcode`, lat/long strings) | `locations` + `shifts` | Distinct places become `locations` (lat/long cast to REAL). Times stored as UTC ISO. |
| `shift_assignments.status` | `shift_assignments.response` | |
| attendance, location failures, notifications | `attendance`, `location_failures`, `notifications` | `legacy_id` unique for re-run safety. |
| uploads / encrypted_uploads | `data/uploads/` | Missing files listed in the report; operator decides per item. |

## Procedure requirements
Read-only source access; write freeze during final run; preflight inventory; staged output; reconciliation report (counts, relationships, files, approved skips); run `integrityCheck()` on the output before install.
