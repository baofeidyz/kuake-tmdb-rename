globalThis.GTR = globalThis.GTR || {};

(() => {
  const G = globalThis.GTR;

  async function cachedSeriesPatch(folder, currentSeries, getCachedSeries) {
    if (currentSeries || !folder?.displayPath || typeof getCachedSeries !== 'function') return {};
    const cached = await getCachedSeries(folder.displayPath);
    return cached ? { series: cached, candidates: [cached], progress: '已恢复该目录确认过的 TMDB 剧集，可重新扫描并预览' } : {};
  }

  function setPlanSelection(plan = [], selected) {
    return plan.map((item) => ({
      ...item,
      selected: Boolean(selected && item.episode && item.targetName && item.oldName !== item.targetName)
    }));
  }

  function resolveSeriesTitle(series, folder) {
    const title = [series?.name, series?.originalName, folder?.seriesTitle]
      .map((value) => String(value || '').trim()).find(Boolean);
    if (!title) throw new Error('未能确定剧名，请确认 TMDB 剧集和上一级目录名称');
    return title;
  }

  function startApplication({ document: doc = document, pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window } = {}) {
    let ui;
    let route;
    let state = { folder: null, selectedFolderName: '', hasToken: false, authReady: false, query: '', candidates: [], series: null, episodes: [], files: [], plan: [], validation: null, mode: 'full', results: [], recoveryPlan: [], running: false, progress: '' };
    const client = G.createQuarkClient({ request: pageWindow.fetch.bind(pageWindow) });
    const update = (patch = {}) => { state = { ...state, ...patch }; ui?.render(state); if (!state.running && route !== pageWindow.location.hash) queueMicrotask(() => refreshFolder().catch(reportError)); return state; };
    function currentFolder() {
      return G.quarkFolder(pageWindow.location.hash);
    }
    function assertCurrentFolder(folder) {
      if (currentFolder()?.parentId !== folder?.parentId) throw new Error('目录已变化，请重新扫描');
    }
    async function refreshFolder() {
      const hash = pageWindow.location.hash;
      if (state.running || route === hash) return;
      route = hash;
      const folder = currentFolder();
      update({ folder, authReady: Boolean(folder), selectedFolderName: folder?.seriesTitle || '', selectedSeriesId: null, query: '', series: null, candidates: [], episodes: [], files: [], plan: [], validation: null, results: [], recoveryPlan: [], progress: '' });
      const cached = await cachedSeriesPatch(folder && { displayPath: folder.parentId }, null, G.getCachedSeries);
      if (route === hash && !state.running && !state.series && !state.candidates.length && cached.series) update(cached);
    }
    async function scan() {
      const folder = currentFolder();
      if (!folder) throw new Error('请打开夸克网盘的全部文件目录');
      if (!Number.isInteger(folder.seasonNumber)) throw new Error('当前目录名未包含 Sxx 季号');
      const entries = await client.listFiles(folder.parentId);
      const files = entries.filter((file) => file.type === 'file').map((file) => ({ ...file, parsed: G.parseFilename(file.name) }));
      return { files, folder, entries };
    }
    async function loadPlan(series = state.series) {
      if (!series) throw new Error('请先明确选择一个 TMDB 剧集');
      const { files, folder, entries } = await scan();
      const seasons = await G.createTmdbClient().loadSeasons(series.id, folder.seasonNumber); const episodes = [...seasons.regular, ...seasons.specials];
      assertCurrentFolder(folder);
      const plan = G.createRenamePlan(files, G.matchDirectory(files, seasons.regular, seasons.specials), { seriesTitle: resolveSeriesTitle(series, folder), mode: state.mode });
      update({ files: entries, folder, episodes, plan, validation: G.validatePlan(plan, entries), results: [], recoveryPlan: [], running: false, progress: `已载入 ${files.length} 个文件` });
    }
    const reportError = (error) => update({ running: false, progress: error?.message || String(error) });
    const handlers = {
      open: async () => { try { await refreshFolder(); update({ hasToken: Boolean(await G.getTmdbToken()) }); } catch (error) { reportError(error); } },
      'save-token': async (panel) => { try { await G.setTmdbToken(panel.querySelector('#gtr-token').value); update({ hasToken: true, progress: 'TMDB Token 已保存并通过油猴隔离存储回读校验' }); } catch (error) { reportError(error); } },
      'clear-token': async () => { try { await G.clearTmdbToken(); update({ hasToken: false, progress: 'TMDB Token 已从油猴隔离存储中清除' }); } catch (error) { reportError(error); } },
      search: async (panel) => { try { const query = panel.querySelector('#gtr-query').value.trim(); const folder = state.folder; update({ query, running: true, progress: `正在搜索“${query}”…` }); const candidates = await G.createTmdbClient().searchTv(query); assertCurrentFolder(folder); update({ candidates, selectedSeriesId: null, running: false, progress: candidates.length ? '请选择准确的 TMDB 剧集' : 'TMDB 未找到匹配剧集' }); } catch (error) { reportError(error); } },
      'choose-series': async (panel) => { try { const id = Number(panel.querySelector('input[name="gtr-series"]:checked')?.value); const series = state.candidates.find((item) => item.id === id); if (!series) throw new Error('请明确选择一个候选剧集'); update({ series, plan: [], validation: null, running: true, progress: '正在读取目录和 TMDB 季信息…' }); await loadPlan(series); await G.cacheSeries(state.folder.parentId, series); } catch (error) { reportError(error); } },
      reload: async () => { try { update({ running: true, progress: '正在重新扫描夸克网盘目录和 TMDB 季信息…' }); await loadPlan(); } catch (error) { reportError(error); } },
      'select-all': () => { const plan = setPlanSelection(state.plan, true); update({ plan, validation: G.validatePlan(plan, state.files) }); },
      'select-none': () => { const plan = setPlanSelection(state.plan, false); update({ plan, validation: G.validatePlan(plan, state.files) }); },
      'choose-episode': ({ index, key }) => { const plan = [...state.plan]; const [season, episode] = key.split(':').map(Number); const selectedEpisode = key ? state.episodes.find((item) => item.seasonNumber === season && item.episodeNumber === episode) : null; if (key && !selectedEpisode) return; plan[index] = G.assignEpisode(plan[index], selectedEpisode); update({ plan, validation: G.validatePlan(plan, state.files) }); },
      execute: async () => { try { assertCurrentFolder(state.folder); const validation = G.validatePlan(state.plan, state.files); update({ validation }); if (!validation.valid) throw new Error('计划存在阻断错误'); const selected = state.plan.filter((item) => item.selected); if (!confirm(`将重命名 ${selected.length} 个文件，是否继续？`)) return; update({ running: true }); const outcome = await G.executeRenamePlan({ plan: state.plan, listFiles: client.listFiles, renameFile: client.renameFile, onProgress: (detail) => update({ progress: `${detail.completed || 0}/${detail.total || selected.length}` }) }); update({ running: false, results: outcome.results, recoveryPlan: outcome.recoveryPlan, progress: outcome.aborted ? '批次已停止' : '执行并校验完成' }); } catch (error) { reportError(error); } },
      recover: async () => { try { assertCurrentFolder(state.folder); if (!confirm(`恢复 ${state.recoveryPlan.length} 个文件的原名称？`)) return; update({ running: true }); const outcome = await G.executeRenamePlan({ plan: state.recoveryPlan, listFiles: client.listFiles, renameFile: client.renameFile }); update({ running: false, results: outcome.results, recoveryPlan: [], progress: outcome.results.every((item) => item.ok) ? '恢复操作完成并已校验' : '部分文件恢复失败，请查看执行结果' }); } catch (error) { reportError(error); } },
      change: (event) => { if (event.target.id === 'gtr-mode') { const mode = event.target.value; const plan = state.plan.map((item) => ({ ...item, mode, targetName: item.episode ? G.generateTargetName(item.seriesTitle, item.episode, item.parsed.extension, mode, item.variantTags) : '' })); update({ mode, plan, validation: G.validatePlan(plan, state.files) }); } const row = event.target.closest?.('tr[data-index]'); if (row && event.target.classList.contains('gtr-select')) { const plan = [...state.plan]; const index = Number(row.dataset.index); plan[index] = { ...plan[index], selected: event.target.checked }; update({ plan, validation: G.validatePlan(plan, state.files) }); } }
    };
    const mount = () => { if (!doc.body || doc.getElementById('gtr-launcher')) return; ui = G.createUi(doc, handlers, state); Promise.all([refreshFolder(), G.getTmdbToken()]).then(([, token]) => update({ hasToken: Boolean(token) })).catch(reportError); };
    if (doc.body) mount(); else doc.addEventListener('DOMContentLoaded', mount, { once: true });
    const onRouteChange = () => refreshFolder().catch(reportError);
    pageWindow.addEventListener('hashchange', onRouteChange);
    return { getState: () => state, handlers, stop: () => pageWindow.removeEventListener('hashchange', onRouteChange) };
  }

  Object.assign(G, { cachedSeriesPatch, setPlanSelection, resolveSeriesTitle, startApplication });
  if (typeof document !== 'undefined' && !globalThis.__GTR_TEST__) startApplication();
})();
