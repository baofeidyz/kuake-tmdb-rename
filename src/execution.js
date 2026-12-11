globalThis.GTR = globalThis.GTR || {};

(() => {
  function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  async function withRetry(operation, options = {}) {
    const retries = options.retries ?? 3;
    for (let attempt = 0; ; attempt += 1) {
      try { return await operation(attempt); } catch (error) {
        if ([401, 403].includes(error.status) || attempt >= retries || !(error.status === 429 || error.status >= 500 || error.status == null)) throw error;
        const delay = Math.min(options.maxDelay ?? 4000, (options.baseDelay ?? 250) * (2 ** attempt));
        options.onRetry?.({ attempt: attempt + 1, delay, error });
        await (options.sleep || sleep)(delay);
      }
    }
  }
  function planRenamePhases(plan, currentFiles) {
    const selected = plan.filter((item) => item.selected);
    const oldNameOwners = new Map(selected.map((item) => [item.oldName, item.fileId]));
    const occupiedByPlan = new Set();
    for (const item of selected) {
      const owner = oldNameOwners.get(item.targetName);
      if (owner !== undefined && owner !== item.fileId) {
        occupiedByPlan.add(String(owner));
        occupiedByPlan.add(String(item.fileId));
      }
    }
    const used = new Set(currentFiles.map((file) => file.name));
    const temporary = [];
    for (const item of selected) {
      if (!occupiedByPlan.has(String(item.fileId))) continue;
      let index = 0;
      let tempName;
      do { tempName = `.__gtr_tmp_${item.fileId}_${Date.now()}_${index++}${item.parsed?.extension || ''}`; } while (used.has(tempName));
      used.add(tempName);
      temporary.push({ ...item, targetName: tempName, finalTargetName: item.targetName, phase: 'temporary' });
    }
    return { temporary, final: selected.map((item) => ({ ...item, phase: 'final' })) };
  }
  function verifyExecution(plan, files, apiResults = []) {
    const byId = new Map(files.map((file) => [String(file.id), file]));
    const apiById = new Map(apiResults.map((result) => [String(result.fileId), result]));
    return plan.filter((item) => item.selected).map((item) => {
      const current = byId.get(String(item.fileId));
      if (current?.name === item.targetName) return { ...item, status: 'verified', ok: true };
      const api = apiById.get(String(item.fileId));
      return { ...item, status: api?.ok === false ? 'failed' : 'mismatch', ok: false, message: api?.message || '服务端最终名称与计划不一致' };
    });
  }
  function createRecoveryPlan(results) {
    return results.filter((item) => item.status === 'verified').map((item) => ({
      fileId: item.fileId, parentId: item.parentId, oldName: item.targetName,
      targetName: item.oldName, selected: true, parsed: item.parsed
    }));
  }

  async function executeRenamePlan({ plan, listFiles, renameFile, onProgress, retryOptions = {} }) {
    const parentId = plan.find((item) => item.selected)?.parentId || '';
    const current = await listFiles(parentId);
    const currentById = new Map(current.map((file) => [String(file.id), file]));
    const runnable = [];
    const results = [];
    for (const item of plan.filter((entry) => entry.selected)) {
      const live = currentById.get(String(item.fileId));
      if (!live) { results.push({ ...item, status: 'stale', ok: false, message: '文件已不存在' }); continue; }
      if (live.name === item.targetName) { results.push({ ...item, status: 'skipped', ok: true, message: '已是目标名称' }); continue; }
      if (live.name !== item.oldName) { results.push({ ...item, status: 'stale', ok: false, message: `源名称已变化: ${live.name}` }); continue; }
      runnable.push(item);
    }
    const moving = new Set(runnable.map((item) => String(item.fileId)));
    const occupied = new Set(current.filter((file) => !moving.has(String(file.id))).map((file) => file.name));
    if (runnable.some((item) => occupied.has(item.targetName))) throw new Error('目标名称已被占用，请重新扫描');
    const phases = planRenamePhases(runnable, current);
    const temporaryNames = new Map(phases.temporary.map((item) => [String(item.fileId), item.targetName]));
    const recoveryFrom = (files) => {
      const names = new Map(files.map((file) => [String(file.id), file.name]));
      return runnable.flatMap((item) => {
        const name = names.get(String(item.fileId));
        return name && name !== item.oldName && (name === item.targetName || temporaryNames.get(String(item.fileId)) === name)
          ? [{ ...item, oldName: name, targetName: item.oldName }]
          : [];
      });
    };
    for (const item of phases.temporary) {
      try {
        await withRetry(() => renameFile(item.fileId, item.targetName), retryOptions);
      } catch (error) {
        results.push({ ...item, status: 'failed', ok: false, message: `临时改名失败: ${error.message}` });
        const blocked = new Set(phases.temporary.map((entry) => String(entry.fileId)));
        for (const finalItem of phases.final.filter((entry) => blocked.has(String(entry.fileId)) && !results.some((result) => String(result.fileId) === String(entry.fileId)))) {
          results.push({ ...finalItem, status: 'failed', ok: false, message: '依赖的临时改名阶段失败' });
        }
        return { results, recoveryPlan: recoveryFrom(await listFiles(parentId)), aborted: true };
      }
    }
    let authFailed = false; let nextIndex = 0; let completed = 0;
    const concurrency = Math.max(1, Math.min(4, retryOptions.concurrency ?? 2));
    async function worker() {
      while (nextIndex < phases.final.length && !authFailed) {
        const index = nextIndex++; const item = phases.final[index];
        if (results.some((result) => String(result.fileId) === String(item.fileId))) continue;
        try {
          await withRetry(() => renameFile(item.fileId, item.targetName), { ...retryOptions, onRetry: (detail) => { retryOptions.onRetry?.(detail); onProgress?.({ type: 'retry', item, ...detail }); } });
          results.push({ ...item, status: 'submitted', ok: true });
        } catch (error) {
          if ([401, 403].includes(error.status)) authFailed = true;
          results.push({ ...item, status: 'failed', ok: false, message: error.message });
        }
        completed += 1; onProgress?.({ type: 'progress', completed, total: phases.final.length, item });
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, phases.final.length) }, worker));
    if (authFailed) for (const item of phases.final.slice(nextIndex)) results.push({ ...item, status: 'failed', ok: false, message: '因授权失败停止批次' });
    const finalFiles = await listFiles(parentId);
    const verified = verifyExecution(runnable, finalFiles, results);
    const merged = [...results.filter((result) => ['stale', 'skipped'].includes(result.status)), ...verified];
    return { results: merged, recoveryPlan: recoveryFrom(finalFiles), aborted: authFailed };
  }

  Object.assign(globalThis.GTR, { withRetry, planRenamePhases, verifyExecution, createRecoveryPlan, executeRenamePlan });
})();
