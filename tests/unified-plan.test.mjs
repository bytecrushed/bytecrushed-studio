import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  computeBuilderBilling,
  computeCustomBilling,
  derivePlanTier,
  normalizeAddonIds,
  poundsToPence
} from '../platform/src/lib/plan.ts';

const pricing = {
  baseBuildGbp: 149,
  baseMonthlyGbp: 49,
  baseBuyoutGbp: 395,
  emailStandardMonthlyGbp: 4,
  emailProMonthlyGbp: 8,
  addons: [
    { id: 'store', name: 'Shop', buildGbp: 199, monthlyGbp: 25, buyoutGbp: 250 },
    { id: 'blog', name: 'Blog', buildGbp: 29, monthlyGbp: 5, buyoutGbp: 75 }
  ]
};

test('builder price is computed from add-ons and email seats only', () => {
  const b = computeBuilderBilling({ addonIds: ['store', 'blog', 'store', 'bogus'], emailSeatsStandard: 2, emailSeatsPro: 1, pricing });
  assert.equal(b.monthlyGbp, 49 + 25 + 5 + 8 + 8);
  assert.equal(b.buyoutGbp, 395 + 250 + 75);
  assert.equal(b.setupGbp, 149 + 199 + 29);
  assert.equal(computeBuilderBilling({ addonIds: [], pricing }).monthlyGbp, 49);
});

test('legacy plan tier is derived, never chosen', () => {
  assert.equal(derivePlanTier([]), 'essential');
  assert.equal(derivePlanTier(['blog']), 'professional');
  assert.equal(derivePlanTier(['blog', 'store']), 'commerce');
  assert.deepEqual(normalizeAddonIds('nope'), []);
});

test('custom billing uses staff-set pence and reports unpriced projects', () => {
  const c = computeCustomBilling({ monthlyPence: 15050, buyoutPence: 200000, setupPence: 50000 });
  assert.equal(c.monthlyGbp, 150.5);
  assert.equal(c.buyoutGbp, 2000);
  assert.equal(c.setupGbp, 500);
  assert.equal(c.configured, true);
  assert.equal(computeCustomBilling({}).configured, false);
  assert.equal(poundsToPence('12.34'), 1234);
  assert.equal(poundsToPence(''), null);
  assert.ok(Number.isNaN(poundsToPence(-1)));
});

test('order modules backfill into site_addons idempotently', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE sites (id TEXT PRIMARY KEY, slug TEXT);
    CREATE TABLE project_orders (site_id TEXT, selected_modules_json TEXT, created_at INTEGER, updated_at INTEGER);
    CREATE TABLE site_addons (id TEXT PRIMARY KEY, site_id TEXT, addon_id TEXT, status TEXT, created_at INTEGER, updated_at INTEGER);
    CREATE UNIQUE INDEX u ON site_addons(site_id, addon_id);
    INSERT INTO sites VALUES ('s1','a');
    INSERT INTO project_orders VALUES ('s1','["store","bogus","blog"]',1,1);
  `);
  const sql = `INSERT OR IGNORE INTO site_addons (id, site_id, addon_id, status, created_at, updated_at)
    SELECT 'sad_' || o.site_id || '_' || j.value, o.site_id, j.value, 'active', o.created_at, o.updated_at
    FROM project_orders o, json_each(o.selected_modules_json) j
    WHERE o.site_id IS NOT NULL AND j.type = 'text' AND j.value IN ('store','booking','events','blog','jobs')
      AND EXISTS (SELECT 1 FROM sites s WHERE s.id = o.site_id)`;
  db.exec(sql);
  db.exec(sql);
  assert.deepEqual(db.prepare('SELECT addon_id FROM site_addons ORDER BY addon_id').all().map((r) => r.addon_id), ['blog', 'store']);
});

test('add-on patch adds only missing module pages and starter records', async () => {
  const { buildAddonModulePatch } = await import('../packages/recipes/src/index.js');
  const patch = buildAddonModulePatch({
    slug: 'demo',
    name: 'Demo Co',
    industry: 'trade',
    moduleIds: ['booking', 'blog', 'nonsense'],
    existingPageSlugs: ['home', 'legal'],
    existingModuleIds: ['blog']
  });
  assert.deepEqual(patch.pages.map((p) => p.slug), ['book']);
  assert.ok(patch.seedRecords.bookingServices.length > 0);
  assert.equal(patch.seedRecords.blogPosts, undefined);

  const again = buildAddonModulePatch({ slug: 'demo', name: 'Demo Co', moduleIds: ['booking'], existingPageSlugs: ['book'], existingModuleIds: ['booking'] });
  assert.deepEqual(again.pages, []);
});
