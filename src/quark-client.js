globalThis.GTR = globalThis.GTR || {};

(() => {
  const api = 'https://drive-pc.quark.cn/1/clouddrive/file/';

  function quarkFolder(hash) {
    const route = hash.split('?')[0];
    if (!/^#\/list\/all(?:\/|$)/.test(route)) return null;
    const folders = route.slice('#/list/all'.length).split('/').filter(Boolean).map((segment) => {
      const match = segment.match(/^([a-z\d]+)-(.*)$/i);
      if (!match) return null;
      try { return { id: match[1], name: decodeURIComponent(match[2]) }; } catch { return null; }
    });
    if (folders.some((folder) => !folder)) return null;
    const current = folders.at(-1);
    const season = current?.name.match(/^S(\d{1,3})$/i);
    return {
      parentId: current?.id || '0',
      displayPath: folders.map((folder) => folder.name).join('/') || '全部文件',
      seriesTitle: (season ? folders.at(-2)?.name : current?.name) || '',
      seasonNumber: season ? Number(season[1]) : null
    };
  }

  function createQuarkClient({ request = globalThis.fetch.bind(globalThis) } = {}) {
    async function send(path, params, body) {
      const url = new URL(path, api);
      url.search = new URLSearchParams({ pr: 'ucpro', fr: 'pc', uc_param_str: '', ...params });
      const response = await request(url.href, {
        credentials: 'include',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.status !== 200 || payload?.code !== 0) {
        const error = new Error(payload?.message || `夸克网盘请求失败（HTTP ${response.status}），请检查登录状态`);
        error.status = response.ok ? payload?.status || 400 : response.status;
        throw error;
      }
      return payload;
    }

    async function listFiles(parentId) {
      const files = new Map();
      const pageSize = 100;
      for (let page = 1; page <= 200; page += 1) {
        const payload = await send('sort', {
          pdir_fid: parentId, _page: page, _size: pageSize, _fetch_total: 1,
          _fetch_sub_dirs: 0, _sort: 'file_type:asc,file_name:asc'
        });
        const rows = payload.data?.list;
        if (!Array.isArray(rows)) throw new Error('夸克网盘返回了无效的文件列表');
        for (const row of rows) {
          if (!row.fid || typeof row.file_name !== 'string' || files.has(row.fid)) {
            throw new Error('夸克网盘目录列表不完整或在分页期间发生变化，请重新扫描');
          }
          files.set(row.fid, {
            id: String(row.fid), parentId, name: row.file_name,
            type: row.dir || row.file_type === 0 ? 'directory' : 'file',
            size: row.size, modifiedAt: row.updated_at
          });
        }
        const total = payload.metadata?._total;
        if (total != null ? files.size >= Number(total) : rows.length < pageSize) return [...files.values()];
        if (!rows.length) break;
      }
      throw new Error('未能完整读取夸克网盘目录，请重新扫描');
    }

    function renameFile(fileId, newName) {
      return send('rename', {}, { fid: String(fileId), file_name: newName });
    }
    return { listFiles, renameFile };
  }

  Object.assign(globalThis.GTR, { quarkFolder, createQuarkClient });
})();
