#!/usr/bin/env node
/**
 * Compile the HyperUI-derived block classes into a purged stylesheet.
 *
 * Generated sites are static HTML and do not run Tailwind, so HyperUI markup
 * needs a prebuilt utility layer. This uses the Tailwind 4 CLI (HyperUI is
 * Tailwind v4) to emit only the classes used by the vendored examples.
 *
 * Output: blocks/build/blocks.css
 *
 * Usage: node scripts/build-blocks-css.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INPUT = path.join(ROOT, 'blocks', 'blocks.css');
const OUT_DIR = path.join(ROOT, 'blocks', 'build');
const OUTPUT = path.join(OUT_DIR, 'blocks.css');

if (!fs.existsSync(INPUT)) {
  console.error(`Missing input: ${INPUT}`);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const args = ['--yes', '@tailwindcss/cli', '-i', INPUT, '-o', OUTPUT, '--minify'];
const result = spawnSync('npx', args, {
  cwd: ROOT,
  stdio: 'inherit',
  shell: process.platform === 'win32'
});

if (result.error) {
  console.error(`Failed to run Tailwind CLI: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  process.exit(result.status || 1);
}

const bytes = fs.statSync(OUTPUT).size;
console.log(`\nblocks.css written: ${path.relative(ROOT, OUTPUT)} (${(bytes / 1024).toFixed(1)} KB)`);
