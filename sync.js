/* ==========================================================================
   KineticOS — Seamless Multi-Device Sync Engine (Private GitHub Gist)
   Auto-pulls on open/focus, debounces silent pushes on edit, queues offline.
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
      return raw ? JSON.parse(raw) : { enabled: false, token: '', gistId: '', lastSyncedAt: 0 };
    } catch {
      return { enabled: false, token: '', gistId: '', lastSyncedAt: 0 };
    }
  }

  function saveConfig(patch) {
    const next = { ...getConfig(), ...patch };
    localStorage.setItem(CRED_KEY, JSON.stringify(next));
    updateStatusUI(next.enabled ? 'synced' : 'local');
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
    if (!cfg.token) throw new Error('Missing GitHub Personal Access Token.');
    const res = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${cfg.token}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText);
      throw new Error(`GitHub Sync (${res.status}): ${msg.slice(0, 120)}`);
    }
    return res.json();
  }

  async function findOrCreateGist(payloadStr) {
    const cfg = getConfig();
    if (cfg.gistId) return cfg.gistId;

    // Look for an existing KineticOS gist on this GitHub account
    const list = await apiFetch('https://api.github.com/gists?per_page=30');
    const existing = list.find((g) => g.files && g.files[GIST_FILENAME]);
    if (existing) {
      saveConfig({ gistId: existing.id });
      return existing.id;
    }

    // Create a new secret Gist
    const created = await apiFetch('https://api.github.com/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: 'KineticOS Encrypted/Private Workout Database Sync',
        public: false,
        files: { [GIST_FILENAME]: { content: payloadStr } }
      })
    });
    saveConfig({ gistId: created.id });
    return created.id;
  }

  async function pushNow() {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.token) return false;
    if (!navigator.onLine) {
      pendingPush = true;
      updateStatusUI('queued');
      return false;
    }
    if (isSyncing) {
      pendingPush = true;
      return false;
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
      saveConfig({ lastSyncedAt: Date.now() });
      updateStatusUI('synced');
      return true;
    } catch (err) {
      console.error('[SyncEngine] Push failed:', err);
      pendingPush = true;
      updateStatusUI('error');
      return false;
    } finally {
      isSyncing = false;
    }
  }

  async function pullIfNewer(force = false) {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.token) {
      updateStatusUI('local');
      return { updated: false, reason: 'disabled' };
    }
    if (!navigator.onLine) {
      updateStatusUI(pendingPush ? 'queued' : 'local', pendingPush ? 'Offline · Queued' : 'Offline');
      return { updated: false, reason: 'offline' };
    }
    if (isSyncing) return { updated: false, reason: 'busy' };

    isSyncing = true;
    updateStatusUI('syncing');
    try {
      let gistId = cfg.gistId;
      if (!gistId) {
        const list = await apiFetch('https://api.github.com/gists?per_page=30');
        const existing = list.find((g) => g.files && g.files[GIST_FILENAME]);
        if (!existing) {
          isSyncing = false;
          await pushNow();
          return { updated: false, reason: 'initialized_remote' };
        }
        gistId = existing.id;
        saveConfig({ gistId });
      }

      const gist = await apiFetch(`https://api.github.com/gists/${gistId}`);
      const file = gist.files && gist.files[GIST_FILENAME];
      if (!file) throw new Error('Sync file missing in Gist.');

      let rawText = file.content;
      if (file.truncated && file.raw_url) {
        const rawRes = await fetch(file.raw_url);
        rawText = await rawRes.text();
      }
      const remote = JSON.parse(rawText);
      const localMod = (await global.DB.db.meta.get('lastModified'))?.value || 0;
      const remoteMod = remote.lastModified || 0;

      if (force || remoteMod > localMod) {
        await global.DB.importAllJSON(remote, false);
        saveConfig({ lastSyncedAt: Date.now() });
        updateStatusUI('synced');
        window.dispatchEvent(new CustomEvent('kineticos:synced', { detail: { direction: 'pull' } }));
        return { updated: true, direction: 'pull' };
      } else if (localMod > remoteMod || pendingPush) {
        isSyncing = false;
        await pushNow();
        return { updated: true, direction: 'push' };
      }

      updateStatusUI('synced');
      return { updated: false, direction: 'none' };
    } catch (err) {
      console.error('[SyncEngine] Pull failed:', err);
      updateStatusUI('error');
      return { updated: false, error: err.message };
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
    updateStatusUI(cfg.enabled ? (navigator.onLine ? 'synced' : 'queued') : 'local');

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

    // Silent initial check 1.2s after boot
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
