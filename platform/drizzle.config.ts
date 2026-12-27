import path from 'node:path';
import { defineConfig } from 'drizzle-kit';

const dbPath = process.env.PLATFORM_DB_PATH
  ? path.resolve(process.env.PLATFORM_DB_PATH)
  : path.resolve(process.cwd(), '..', 'data', 'bytecrushed.db');

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: dbPath
  }
});
