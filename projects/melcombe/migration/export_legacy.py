#!/usr/bin/env python3
"""Read-only export of the legacy Melcome-Fork database to NDJSON for the Melcombe importer.

Run on the legacy server with the legacy environment (needs SQLAlchemy and the DB driver it already uses):

    python export_legacy.py --out /tmp/melcome-export [--database-url postgresql://...]

The whole export runs in one READ ONLY transaction (consistent snapshot), never writes to the source,
and omits password hashes and FCM tokens, which are not migrated. A manifest with row counts and SHA-256
checksums lets the importer detect truncated or altered exports.
"""
import argparse
import datetime
import decimal
import hashlib
import json
import os
import sys

from sqlalchemy import create_engine, inspect, text

TABLES = [
    "users", "location_templates", "shifts", "shift_assignments", "attendances",
    "rotas", "rota_shifts", "rota_shift_staff", "notifications",
    "verification_checks", "clock_in_location_failures", "user_status_history",
]
NEVER_EXPORT = {"users": {"password_hash", "fcm_token"}}


def encode(v):
    if isinstance(v, (datetime.datetime, datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, decimal.Decimal):
        return str(v)
    if isinstance(v, (bytes, bytearray)):
        return v.hex()
    return v


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--database-url", default=os.environ.get("DATABASE_URL"))
    args = ap.parse_args()
    if not args.database_url:
        sys.exit("DATABASE_URL is required (env or --database-url)")
    if os.path.exists(args.out) and os.listdir(args.out):
        sys.exit(f"{args.out} is not empty; refusing to overwrite an existing export")
    os.makedirs(args.out, exist_ok=True)

    engine = create_engine(args.database_url)
    manifest = {"exportedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(), "tables": {}}
    with engine.connect() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"))
        existing = set(inspect(conn).get_table_names())
        for table in TABLES:
            if table not in existing:
                manifest["tables"][table] = {"count": 0, "sha256": None, "missing": True}
                continue
            skip = NEVER_EXPORT.get(table, set())
            h = hashlib.sha256()
            count = 0
            path = os.path.join(args.out, f"{table}.ndjson")
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                result = conn.execute(text(f'SELECT * FROM "{table}" ORDER BY 1'))
                keys = list(result.keys())
                for row in result:
                    line = json.dumps({k: encode(v) for k, v in zip(keys, row) if k not in skip}, ensure_ascii=False) + "\n"
                    h.update(line.encode("utf-8"))
                    f.write(line)
                    count += 1
            manifest["tables"][table] = {"count": count, "sha256": h.hexdigest()}
            print(f"{table}: {count} rows")
    with open(os.path.join(args.out, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"Export complete: {args.out}")


if __name__ == "__main__":
    main()
