import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCapabilities, parseOverrides } from '../platform/src/lib/capabilities.ts';

test('builder projects hide shop and other modules they did not buy', () => {
  const { enabled } = resolveCapabilities({ projectKind: 'builder', modules: ['blog'], planTier: 'professional' });
  assert.ok(enabled.includes('blog'));
  assert.ok(enabled.includes('content'));
  for (const cap of ['store', 'bookings', 'events', 'jobs', 'email']) assert.equal(enabled.includes(cap), false, cap);
});

test('store module unlocks the shop (a plan tier alone does not); email follows the mailbox setup', () => {
  assert.ok(resolveCapabilities({ modules: ['store'] }).enabled.includes('store'));
  assert.ok(!resolveCapabilities({ modules: [], planTier: 'commerce' }).enabled.includes('store'));
  assert.ok(resolveCapabilities({ modules: [], emailEnabled: true }).enabled.includes('email'));
});

test('unknown modules never hide existing functionality', () => {
  const { enabled } = resolveCapabilities({ modules: null });
  for (const cap of ['store', 'blog', 'bookings', 'events', 'jobs', 'email']) assert.ok(enabled.includes(cap), cap);
});

test('custom apps only get Bytecrushed services and a link to the app', () => {
  const { enabled } = resolveCapabilities({ projectKind: 'custom', modules: ['store'] });
  assert.deepEqual(enabled.sort(), ['app_link', 'billing', 'chat', 'domains', 'hosting']);
});

test('admin overrides win in both directions and are ignored when invalid', () => {
  const r = resolveCapabilities({ modules: ['blog'], overrides: { store: true, blog: false, bogus: true, chat: 'yes' } });
  assert.ok(r.enabled.includes('store') && !r.enabled.includes('blog') && r.enabled.includes('chat'));
  assert.equal(r.sources.store, 'override');
  assert.equal(r.sources.content, 'auto');
  assert.deepEqual(parseOverrides('not json'), {});
  assert.deepEqual(parseOverrides('{"store":true,"x":true,"blog":1}'), { store: true });
});
