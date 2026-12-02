/* ==========================================================================
   KineticOS — Seamless Multi-Device Sync Engine (Private GitHub Gist)
   Fixed GET headers (no CORS preflight failure), explicit error diagnostics,
   auto-creates secret Gist if blank, debounced push & offline queue.
   ========================================================================== */

(function (global) {
  'use strict';

  const CRED_KEY = 'kineticos_gist_sync_v1';
  const GIST_FILENAME = 'kineticos_db.json';

  let pushTimer = null;
  let isSyncing = false;
  let pendingPush = false;

  function getConfig() {
    try {
      const raw = localStorage.getItem(CRED_KEY);
      return raw ? JSON.parse(raw) : { enabled: false, token: '', gistId: '', lastSyncedAt: 0, lastError: '' };
    } catch {
      return { enabled: false, token: '', gistId: '', lastSyncedAt: 0, lastError: '' };
    }
  }

  function saveConfig(patch) {
    const next = { ...getConfig(), ...patch };
    localStorage.setItem(CRED_KEY, JSON.stringify(next));
    updateStatusUI(next.enabled ? (next.lastError ? 'error' : 'synced') : 'local');
    return next;
  }

  function updateStatusUI(state, customLabel) {
    const dots = document.querySelectorAll('[data-sync-dot]');
    const labels = document.querySelectorAll('[data-sync-label]');
    const labelMap = {
      local: 'Local Only',
      synced: 'Synced',
      syncing: 'Syncing...',
      queued: 'Offline · Queued',
      error: 'Sync Error'
    };
    dots.forEach((d) => d.setAttribute('data-state', state));
    labels.forEach((l) => { l.textContent = customLabel || labelMap[state] || 'Local Only'; });
  }

  async function apiFetch(url, options = {}) {
    const cfg = getConfig();
    const token = (cfg.token || '').trim();
    if (!token) throw new Error('Missing GitHub Personal Access Token.');

    const method = (options.method || 'GET').toUpperCase();
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      ...(options.headers || {})
    };
    // Only send Content-Type when sending a body (avoids GET preflight issues)
    if (method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
    }

    let res;
    try {
      res = await fetch(url, { ...options, method, headers });
    } catch (netErr) {
      throw new Error(`Network error reaching GitHub: ${netErr.message}`);
    }

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const errJson = await res.json();
        detail = errJson.message || detail;
      } catch {}
      if (res.status === 401) throw new Error(`401 Unauthorized: Token invalid or expired (${detail})`);
      if (res.status === 403) throw new Error(`403 Forbidden: Make sure the "gist" scope is checked on your token (${detail})`);
      if (res.status === 404) throw new Error(`404 Not Found: Gist ID not found or token lacks gist access (${detail})`);
      throw new Error(`GitHub API ${res.status}: ${detail}`);
    }
    return res.json();
  }

  async function findOrCreateGist(payloadStr) {
    const cfg = getConfig();
    if (cfg.gistId && cfg.gistId.trim()) {
      return cfg.gistId.trim();
    }

    // Search user's gists for existing KineticOS sync file
    const list = await apiFetch('https://api.github.com/gists?per_page=50');
    const existing = Array.isArray(list) ? list.find((g) => g.files && g.files[GIST_FILENAME]) : null;
    if (existing) {
      saveConfig({ gistId: existing.id, lastError: '' });
      return existing.id;
    }

    // Create a new secret Gist
    const created = await apiFetch('https://api.github.com/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: 'KineticOS Private Workout Database Sync',
        public: false,
        files: { [GIST_FILENAME]: { content: payloadStr } }
      })
    });
    saveConfig({ gistId: created.id, lastError: '' });
    return created.id;
  }

  async function pushNow() {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.token) return { ok: false, error: 'Sync not enabled or token missing.' };
    if (!navigator.onLine) {
      pendingPush = true;
      updateStatusUI('queued');
      return { ok: false, error: 'Offline — queued for sync.' };
    }
    if (isSyncing) {
      pendingPush = true;
      return { ok: false, error: 'Sync already in progress.' };
    }

    isSyncing = true;
    updateStatusUI('syncing');
    try {
      const payload = await global.DB.exportAllJSON(false);
      const content = JSON.stringify(payload);
      const gistId = await findOrCreateGist(content);
      await apiFetch(`https://api.github.com/gists/${gistId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          files: { [GIST_FILENAME]: { content } }
        })
      });
      pendingPush = false;
      saveConfig({ lastSyncedAt: Date.now(), lastError: '', gistId });
      updateStatusUI('synced');
      return { ok: true, gistId };
    } catch (err) {
      console.error('[SyncEngine] Push failed:', err);
      pendingPush = true;
      saveConfig({ lastError: err.message });
      updateStatusUI('error');
      return { ok: false, error: err.message };
    } finally {
      isSyncing = false;
    }
  }

  async function pullIfNewer(force = false) {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.token) {
      updateStatusUI('local');
      return { ok: false, updated: false, reason: 'disabled' };
    }
    if (!navigator.onLine) {
      updateStatusUI(pendingPush ? 'queued' : 'local', pendingPush ? 'Offline · Queued' : 'Offline');
      return { ok: false, updated: false, reason: 'offline' };
    }
    if (isSyncing) return { ok: false, updated: false, reason: 'busy' };

    isSyncing = true;
    updateStatusUI('syncing');
    try {
      let gistId = (cfg.gistId || '').trim();
      if (!gistId) {
        const list = await apiFetch('https://api.github.com/gists?per_page=50');
        const existing = Array.isArray(list) ? list.find((g) => g.files && g.files[GIST_FILENAME]) : null;
        if (!existing) {
          isSyncing = false;
          const pushRes = await pushNow();
          return pushRes.ok
            ? { ok: true, updated: true, direction: 'init_push', gistId: pushRes.gistId }
            : { ok: false, updated: false, error: pushRes.error };
        }
        gistId = existing.id;
        saveConfig({ gistId, lastError: '' });
      }

      const gist = await apiFetch(`https://api.github.com/gists/${gistId}`);
      const file = gist.files && gist.files[GIST_FILENAME];
      if (!file) throw new Error(`File "${GIST_FILENAME}" not found inside Gist ${gistId}. Clear Gist ID to auto-create.`);

      let rawText = file.content;
      if (file.truncated && file.raw_url) {
        const rawRes = await fetch(file.raw_url);
        rawText = await rawRes.text();
      }
      const remote = JSON.parse(rawText);
      const localMod = (await global.DB.db.meta.get('lastModified'))?.value || 0;
      const remoteMod = remote.lastModified || 0;

      if (force || remoteMod > localMod) {
        const hasUnsyncedLocal = (localMod > (cfg.lastSyncedAt || 0) && (cfg.lastSyncedAt || 0) > 0) || pendingPush;
        if (hasUnsyncedLocal) {
          await global.DB.saveSnapshot('Pre-Sync Local Backup (Conflict Safety)');
        }
        await global.DB.importAllJSON(remote, false);
        pendingPush = false;
        saveConfig({ lastSyncedAt: Date.now(), lastError: '', gistId });
        updateStatusUI('synced');
        window.dispatchEvent(new CustomEvent('kineticos:synced', { detail: { direction: 'pull', conflictSaved: hasUnsyncedLocal } }));
        return { ok: true, updated: true, direction: 'pull', conflictSaved: hasUnsyncedLocal, gistId };
      } else if (localMod > remoteMod || pendingPush) {
        isSyncing = false;
        const pushRes = await pushNow();
        return pushRes.ok
          ? { ok: true, updated: true, direction: 'push', gistId: pushRes.gistId }
          : { ok: false, updated: false, error: pushRes.error };
      }

      saveConfig({ lastSyncedAt: Date.now(), lastError: '', gistId });
      updateStatusUI('synced');
      return { ok: true, updated: false, direction: 'none', gistId };
    } catch (err) {
      console.error('[SyncEngine] Pull failed:', err);
      saveConfig({ lastError: err.message });
      updateStatusUI('error');
      return { ok: false, updated: false, error: err.message };
    } finally {
      isSyncing = false;
    }
  }

  function schedulePush(delayMs = 2500) {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.token) return;
    if (!navigator.onLine) {
      pendingPush = true;
      updateStatusUI('queued');
      return;
    }
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushNow(); }, delayMs);
  }

  function initAutoSync() {
    const cfg = getConfig();
    updateStatusUI(cfg.enabled ? (navigator.onLine ? (cfg.lastError ? 'error' : 'synced') : 'queued') : 'local');

    window.addEventListener('online', () => {
      if (pendingPush) pushNow();
      else pullIfNewer(false);
    });

    window.addEventListener('offline', () => {
      if (getConfig().enabled) updateStatusUI(pendingPush ? 'queued' : 'local', 'Offline');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && getConfig().enabled) {
        pullIfNewer(false);
      }
    });

    if (cfg.enabled && navigator.onLine) {
      setTimeout(() => pullIfNewer(false), 1200);
    }
  }

  global.SyncEngine = {
    getConfig,
    saveConfig,
    pushNow,
    pullIfNewer,
    schedulePush,
    initAutoSync,
    updateStatusUI
  };
})(window);
