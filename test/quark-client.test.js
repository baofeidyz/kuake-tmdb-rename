import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/quark-client.js';

const { createQuarkClient, quarkFolder } = globalThis.GTR;

test('only resolves personal file routes and decodes nested names', () => {
  assert.equal(quarkFolder('#/list/all').parentId, '0');
  assert.equal(quarkFolder('#/list/video'), null);
  assert.equal(quarkFolder('#/list/all/abc-%'), null);
  assert.deepEqual(quarkFolder('#/list/all/abc-%E5%89%A7%2F%E5%90%8D/def-S02'), {
    parentId: 'def', displayPath: '剧/名/S02', seriesTitle: '剧/名', seasonNumber: 2
  });
});

test('lists every page with the browser session and sends full rename names', async () => {
  const calls = [];
  const client = createQuarkClient({ request: async (url, options) => {
    calls.push({ url: new URL(url), options });
    const page = calls.at(-1).url.searchParams.get('_page');
    return Response.json({ status: 200, code: 0, metadata: { _total: 2 }, data: { list: [
      { fid: page, file_name: page === '1' ? '目录' : 'E01.mp4', file_type: page === '1' ? 0 : 1 }
    ] } });
  } });
  const files = await client.listFiles('parent');
  assert.deepEqual(files.map((file) => [file.id, file.type]), [['1', 'directory'], ['2', 'file']]);
  assert.equal(calls[1].url.searchParams.get('pdir_fid'), 'parent');
  assert.equal(calls[1].options.credentials, 'include');
  await client.renameFile('2', '剧名.S02E01.mp4');
  assert.equal(calls[2].url.pathname, '/1/clouddrive/file/rename');
  assert.equal(calls[2].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[2].options.body), { fid: '2', file_name: '剧名.S02E01.mp4' });
});

test('rejects business failures and incomplete pagination', async () => {
  const expired = createQuarkClient({ request: async () => Response.json({ status: 401, code: 1, message: '登录失效' }) });
  await assert.rejects(expired.listFiles('p'), { status: 401, message: '登录失效' });
  const repeated = createQuarkClient({ request: async () => Response.json({
    status: 200, code: 0, metadata: { _total: 2 }, data: { list: [{ fid: '1', file_name: 'S02E01.mp4' }] }
  }) });
  await assert.rejects(repeated.listFiles('p'), /分页期间发生变化/);
});
