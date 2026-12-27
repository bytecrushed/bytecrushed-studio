# Standalone Website

This is a clean, self-contained **Next.js App Router** website using plain JavaScript, Tailwind CSS, and SQLite (`data/site.db`).

## Requirements

- **Node.js 22.5 or newer**

## Run Locally or on Any VPS

```bash
npm install
npm run build
PORT=3000 npm start
```

## Database

All site pages, content, products, bookings, and enquiries are stored in `data/site.db`.
Back up `data/site.db` regularly before upgrades or server migrations.
