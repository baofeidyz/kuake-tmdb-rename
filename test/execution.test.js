import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/execution.js';

const { planRenamePhases, withRetry, executeRenamePlan } = globalThis.GTR;

test('generic execution handles cycles, retry, and verified recovery', async () => {
  const swap = [
    { fileId: '1', parentId: 'p', oldName: 'a', targetName: 'b', selected: true, parsed: { extension: '' } },
    { fileId: '2', parentId: 'p', oldName: 'b', targetName: 'a', selected: true, parsed: { extension: '' } }
  ];
  assert.equal(planRenamePhases(swap, [{ id: '1', name: 'a' }, { id: '2', name: 'b' }]).temporary.length, 2);
  let attempts = 0; assert.equal(await withRetry(async () => { if (++attempts < 2) throw Object.assign(new Error('busy'), { status: 500 }); return 1; }, { sleep: async () => {} }), 1);
  let reads = 0; const calls = [];
  const outcome = await executeRenamePlan({ plan: [swap[0]], listFiles: async () => (++reads === 1 ? [{ id: '1', name: 'a' }] : [{ id: '1', name: 'b' }]), renameFile: async (...args) => calls.push(args) });
  assert.deepEqual(calls, [['1', 'b']]); assert.equal(outcome.results[0].status, 'verified');
  assert.equal(outcome.recoveryPlan[0].targetName, 'a'); assert.equal(outcome.recoveryPlan[0].parentId, 'p');
});
