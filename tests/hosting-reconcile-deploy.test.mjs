import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { reconcile, evaluateDeploy, verifyGithubSignature, createDeliveryDeduper } from '../core/hosting/src/index.js';

test('reconciler starts missing, bounds retries, alerts, never stops unknown silently', () => {
  const actions = reconcile(
    [{ slug: 'a', run: true }, { slug: 'b', run: true }, { slug: 'c', run: true }, { slug: 'd', run: false }, { slug: 'e', run: true }],
    {
      b: { active: 'failed', failures: 2 },
      c: { active: 'failed', failures: 5 },
      d: { active: 'active', healthy: true },
      e: { active: 'active', healthy: false },
      z: { active: 'active', healthy: true }
    }
  );
  assert.deepEqual(actions.map((a) => `${a.type}:${a.slug}`), ['start:a', 'start:b', 'alert:c', 'stop:d', 'alert:e', 'alert:z']);
});

test('deploy gate honours checks, pause, staleness and dedupes deliveries', () => {
  const project = { branch: 'main', paused: false, requiredChecks: ['ci'], deployedSeq: 1 };
  const commit = { branch: 'main', sha: 'abc', seq: 3, buildOk: true, checks: { ci: 'success' } };
  assert.equal(evaluateDeploy(project, commit).deploy, true);
  assert.equal(evaluateDeploy(project, { ...commit, checks: { ci: 'pending' } }).wait, true);
  for (const state of ['failure', 'cancelled', 'skipped', undefined]) {
    assert.equal(evaluateDeploy(project, { ...commit, checks: { ci: state } }).alert, true);
  }
  assert.equal(evaluateDeploy({ ...project, paused: true }, commit).deploy, false);
  assert.equal(evaluateDeploy(project, commit, 4).reason, 'superseded by a newer commit');
  assert.equal(evaluateDeploy(project, { ...commit, buildOk: false }).alert, true);
  assert.equal(evaluateDeploy({ ...project, requiredChecks: [] }, { ...commit, checks: {} }).deploy, true);

  const body = Buffer.from('{}');
  const sig = 'sha256=' + crypto.createHmac('sha256', 's').update(body).digest('hex');
  assert.equal(verifyGithubSignature('s', body, sig), true);
  assert.equal(verifyGithubSignature('s', body, sig.replace(/.$/, '0')), false);
  const fresh = createDeliveryDeduper();
  assert.equal(fresh('1'), true);
  assert.equal(fresh('1'), false);
});
