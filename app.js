/* ==========================================================================
   KineticOS — Main Application Controller v4 (app.js)
   Locked Collapsible Sessions (Zero Doubling) · Direct Widget Edit/Hide
   Auto-Recorded Session Time · Android Back-Swipe Stack · Enter-Key Fix
   Persistent Live Workout · Athletic Quick Activity · Toggleable Subtabs
   Actionable Atlas Graph Links · Standalone AI System Manual
   ========================================================================== */

(function (global) {
  'use strict';

  const ACTIVE_WK_KEY = 'kineticos_active_workout_v4';

  const AppState = {
    view: 'log',
    navHistory: ['log'],
    lastBackTs: 0,
    subtabs: {
      routines: 'routines-list',
      analytics: 'calendar-view'
    },
    currentDate: null,
    selectedExerciseId: null,
    selectedProgramId: null,
    expandedSessions: {},
    uiConfig: null,
    activeWorkout: {
      running: false,
      minimized: false,
      paused: false,
      sessionId: null,
      name: '',
      date: null,
      startedAt: null,
      reopened: false,
      fromPrescription: false,
      originalEndedAt: null,
      originalDurationSec: 0,
      originalRpe: null,
      originalNote: '',
      extraExerciseIds: []
    },
    calMonth: new Date().getMonth(),
    calYear: new Date().getFullYear(),
    calSelectedDate: null,
    calFilterCategory: '',
    calFilterExercise: '',
    calShowWorkouts: true,
    calShowPlans: true,
    calShowNotes: true,
    graphExerciseId: '',
    graphType: 'est_1rm',
    graphExactReps: 8,
    prExerciseId: '',
    prMode: 'actual',
    bodySelectedMetricId: '',
    extractFrom: '',
    extractTo: '',
    lastExtract: null,
    pendingPatch: null,
    guidedFlow: {
      activeSetId: null,
      awaitingCheckSetId: null
    },
    exDbSearch: '',
    exDbCategory: '',
    exDbSort: 'name'
  };

  // ==========================================================================
  // UTILITIES & UNDO TOAST
  // ==========================================================================
  const esc = (str) => String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const safeHex = (color, fallback = '#14B8A6') =>
    /^#[0-9a-fA-F]{3,8}$/.test(String(color || '').trim()) ? String(color).trim() : fallback;

  const safeMediaUrl = (url) => {
    const u = String(url || '').trim();
    return /^https?:\/\//i.test(u) ? u : '';
  };

  const _inFlightLocks = new Set();
  async function withLock(key, fn) {
    if (_inFlightLocks.has(key)) return;
    _inFlightLocks.add(key);
    try { return await fn(); }
    finally { _inFlightLocks.delete(key); }
  }

  function toast(msg, duration = 2800, undoFn = null) {
    const stack = document.getElementById('toast-container');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);

    if (typeof undoFn === 'function') {
      duration = Math.max(duration, 6000);
      const btn = document.createElement('button');
      btn.className = 'toast-undo-btn';
      btn.textContent = 'UNDO';
      btn.addEventListener('click', async () => {
        el.remove();
        await undoFn();
      });
      el.appendChild(btn);
    }

    stack.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, duration);
  }

  function shiftDate(iso, deltaDays) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function formatDateHuman(iso) {
    const today = global.DB.todayISO();
    if (iso === today) return 'Today';
    if (iso === shiftDate(today, -1)) return 'Yesterday';
    if (iso === shiftDate(today, 1)) return 'Tomorrow';
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fmtClockTime(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  function tsToTimeInput(ts) {
    const d = new Date(ts || Date.now());
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function timeInputToTs(dateISO, hhmm) {
    if (!hhmm) return Date.now();
    const [y, m, d] = dateISO.split('-').map(Number);
    const [hh, mm] = hhmm.split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mm || 0, 0).getTime();
  }

  function extractYouTubeId(url) {
    if (!url) return null;
    const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function downloadFile(filename, content, mime = 'application/json') {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('Copied to clipboard');
    }
  }

  function refreshIcons() {
    if (global.lucide) global.lucide.createIcons();
  }

  function updateConnectionSubtitle() {
    const el = document.getElementById('app-brand-sub');
    if (!el) return;
    const syncCfg = global.SyncEngine.getConfig();
    if (!navigator.onLine) el.textContent = 'Offline · Local Mode';
    else if (syncCfg.enabled && syncCfg.token) el.textContent = 'Online · Cloud Sync';
    else el.textContent = 'Online · Local Mode';
  }

  // ==========================================================================
  // PERSISTENT LIVE WORKOUT STORAGE (Survives Android background tab kills)
  // ==========================================================================
  function persistActiveWorkout() {
    try {
      if (AppState.activeWorkout.running) {
        localStorage.setItem(ACTIVE_WK_KEY, JSON.stringify(AppState.activeWorkout));
      } else {
        localStorage.removeItem(ACTIVE_WK_KEY);
      }
    } catch {}
  }

  function restoreActiveWorkout() {
    try {
      const raw = localStorage.getItem(ACTIVE_WK_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.running && saved.startedAt) {
        AppState.activeWorkout = saved;
        AppState.currentDate = saved.date || global.DB.todayISO();
        if (!saved.paused) {
          global.TimerEngine.startWorkoutClock();
        }
      }
    } catch {}
  }

  function getLiveElapsedSec() {
    if (!AppState.activeWorkout.running || !AppState.activeWorkout.startedAt) return 0;
    if (AppState.activeWorkout.reopened) {
      if (AppState.activeWorkout.originalDurationSec > 0) return AppState.activeWorkout.originalDurationSec;
      if (AppState.activeWorkout.originalEndedAt) {
        return Math.max(0, Math.floor((AppState.activeWorkout.originalEndedAt - AppState.activeWorkout.startedAt) / 1000));
      }
    }
    return Math.max(0, Math.floor((Date.now() - AppState.activeWorkout.startedAt) / 1000));
  }

  function formatElapsedClock(totalSec) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ==========================================================================
  // MODAL ENGINE
  // ==========================================================================
  function isModalOpen() {
    return !document.getElementById('modal-backdrop')?.classList.contains('hidden');
  }

  function isDrawerOpen() {
    return !document.getElementById('quick-nav-drawer')?.classList.contains('hidden');
  }

  function openModal(title, bodyHTML, footerHTML = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHTML;
    const footer = document.getElementById('modal-footer');
    if (footerHTML) {
      footer.innerHTML = footerHTML;
      footer.classList.remove('hidden');
    } else {
      footer.innerHTML = '';
      footer.classList.add('hidden');
    }
    document.getElementById('modal-backdrop').classList.remove('hidden');
    refreshIcons();
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
    document.getElementById('modal-footer').innerHTML = '';
  }

  // ==========================================================================
  // ANDROID BACK-SWIPE HISTORY STACK (Prevents accidental WebAPK exit)
  // ==========================================================================
  function initBackGestureStack() {
    try {
      history.replaceState({ k_root: true }, '');
      history.pushState({ k_guard: true }, '');
    } catch {}

    window.addEventListener('popstate', async () => {
      // 1. Close modal if open
      if (isModalOpen()) {
        closeModal();
        history.pushState({ k_guard: true }, '');
        return;
      }
      // 2. Close quick-nav drawer if open
      if (isDrawerOpen()) {
        document.getElementById('quick-nav-backdrop').classList.add('hidden');
        document.getElementById('quick-nav-drawer').classList.add('hidden');
        history.pushState({ k_guard: true }, '');
        return;
      }
      // 3. Minimize Live Focus Mode instead of exiting app
      if (AppState.activeWorkout.running && !AppState.activeWorkout.minimized && AppState.view === 'log') {
        AppState.activeWorkout.minimized = true;
        persistActiveWorkout();
        await renderDailyLog();
        toast('Live workout minimized');
        history.pushState({ k_guard: true }, '');
        return;
      }
      // 4. Navigate back to previous tab
      if (AppState.navHistory.length > 1) {
        AppState.navHistory.pop();
        const prevView = AppState.navHistory[AppState.navHistory.length - 1] || 'log';
        await switchView(prevView, false);
        history.pushState({ k_guard: true }, '');
        return;
      }
      if (AppState.view !== 'log') {
        await switchView('log', false);
        history.pushState({ k_guard: true }, '');
        return;
      }
      // 5. At root Log screen: double-swipe within 2s to exit
      const now = Date.now();
      if (now - AppState.lastBackTs < 2000) {
        history.back();
      } else {
        AppState.lastBackTs = now;
        toast('Swipe back again to exit');
        history.pushState({ k_guard: true }, '');
      }
    });
  }

  // ==========================================================================
  // LIVE FOCUS WORKOUT SESSION ENGINE
  // ==========================================================================
  function ensureActiveWorkoutBar() {
    let bar = document.getElementById('active-workout-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'active-workout-bar';
      bar.className = 'active-workout-bar hidden';
      document.getElementById('top-bar')?.insertAdjacentElement('afterend', bar);
    }
    return bar;
  }

  async function renderActiveWorkoutBar() {
    const bar = ensureActiveWorkoutBar();
    const inFullLive = AppState.activeWorkout.running && !AppState.activeWorkout.minimized && AppState.view === 'log';
    document.body.classList.toggle('live-mode-active', inFullLive);

    if (!AppState.activeWorkout.running || inFullLive) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const daySets = await global.DB.db.sets.where('date').equals(AppState.activeWorkout.date).toArray();
    const sessSets = daySets.filter((s) => !s.sessionId || s.sessionId === AppState.activeWorkout.sessionId);
    const done = sessSets.filter((s) => s.completed).length;
    const clockStr = formatElapsedClock(getLiveElapsedSec());

    bar.innerHTML = `
      <div class="active-workout-meta" style="cursor:pointer;" data-action="maximize-live-workout">
        <span class="active-pulse" style="${AppState.activeWorkout.paused ? 'background:var(--amber);animation:none;' : ''}"></span>
        <div style="min-width:0;">
          <div class="active-workout-title">${esc(AppState.activeWorkout.name)}</div>
          <div class="text-xs mono muted"><span id="aw-clock-mirror">${clockStr}</span> · ${done}/${sessSets.length} sets</div>
        </div>
      </div>
      <div class="active-workout-actions">
        <button class="btn btn-sm btn-primary" data-action="maximize-live-workout">Resume</button>
        <button class="btn btn-sm btn-secondary" data-action="open-finish-workout-modal">Finish</button>
      </div>
    `;
    refreshIcons();
  }

  async function startActiveWorkout(name = 'Freestyle Workout', existingSession = null, opts = {}) {
    if (AppState.activeWorkout.running && (!existingSession || existingSession.id !== AppState.activeWorkout.sessionId)) {
      if (!confirm(`"${AppState.activeWorkout.name}" is still running. Replace it with "${existingSession?.name || name}"?`)) return;
    }
    const isReopen = Boolean(existingSession && existingSession.endedAt);
    AppState.activeWorkout = {
      running: true,
      minimized: false,
      paused: isReopen,
      sessionId: existingSession?.id || global.DB.uid('sess'),
      name: existingSession?.name || name,
      date: existingSession?.date || AppState.currentDate,
      startedAt: existingSession?.startedAt || Date.now(),
      reopened: isReopen,
      fromPrescription: Boolean(opts.fromPrescription),
      originalEndedAt: isReopen ? existingSession.endedAt : null,
      originalDurationSec: isReopen ? (existingSession.durationSec || Math.max(60, Math.round((existingSession.endedAt - existingSession.startedAt) / 1000))) : 0,
      originalRpe: existingSession?.rpe ?? null,
      originalNote: existingSession?.note || '',
      extraExerciseIds: []
    };
    AppState.guidedFlow.activeSetId = null;
    AppState.guidedFlow.awaitingCheckSetId = null;
    AppState.currentDate = AppState.activeWorkout.date;
    persistActiveWorkout();
    global.TimerEngine.stop();
    global.TimerEngine.resetWorkoutClock();
    if (!isReopen) {
      global.TimerEngine.startWorkoutClock();
    }
    if (AppState.view !== 'log') await switchView('log');
    else await renderDailyLog();
    toast(isReopen ? `Editing: ${AppState.activeWorkout.name}` : `Started: ${AppState.activeWorkout.name}`);
  }

  async function openFinishWorkoutModal() {
    if (!AppState.activeWorkout.running) return;
    const date = AppState.activeWorkout.date;
    const startedAt = AppState.activeWorkout.startedAt || Date.now();
    const endedAt = (AppState.activeWorkout.reopened && AppState.activeWorkout.originalEndedAt)
      ? AppState.activeWorkout.originalEndedAt
      : Date.now();
    const elapsedSec = Math.max(60, Math.round((endedAt - startedAt) / 1000));
    const durMin = Math.max(1, Math.round(elapsedSec / 60));

    const [sets, bands, coachPrompts] = await Promise.all([
      global.DB.db.sets.where('date').equals(date).toArray(),
      global.DB.db.bands.toArray(),
      global.DB.getCoachPrompts ? global.DB.getCoachPrompts() : Promise.resolve([])
    ]);
    const activePrompts = (coachPrompts || []).filter((p) => p.enabled !== false);
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
    const sessSets = sets.filter((s) => !s.sessionId || s.sessionId === AppState.activeWorkout.sessionId);
    const completedSets = sessSets.filter((s) => s.completed);
    let volume = 0;
    for (const s of completedSets) {
      if (s.setType !== 'W') volume += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
    }

    openModal('Finish & Save Workout', `
      <form id="finish-session-form" data-auto-start="${startedAt}" data-auto-end="${endedAt}">
        <div class="form-group">
          <label class="form-label">Session Name</label>
          <input type="text" name="name" class="input" value="${esc(AppState.activeWorkout.name)}" />
        </div>

        <div class="card" style="padding:10px 12px;background:var(--bg-input);margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div class="text-xs muted">AUTO-RECORDED TIME</div>
              <div class="mono" style="font-size:14.5px;font-weight:700;color:var(--accent);">${fmtClockTime(startedAt)} – ${fmtClockTime(endedAt)} · ${durMin} min</div>
            </div>
            <button type="button" class="pill-btn sm" onclick="document.getElementById('finish-time-adjust').classList.toggle('hidden')">Adjust time</button>
          </div>
          <div id="finish-time-adjust" class="form-grid-2 hidden" style="margin-top:10px;">
            <div><label class="form-label">Start</label><input type="time" name="startTime" class="input mono" value="${tsToTimeInput(startedAt)}" /></div>
            <div><label class="form-label">End</label><input type="time" name="endTime" class="input mono" value="${tsToTimeInput(endedAt)}" /></div>
          </div>
        </div>

        <div class="session-stats-grid" style="margin-bottom:12px;">
          <div class="session-stat-pill"><strong class="mono">${durMin}m</strong><span class="text-xs muted">Duration</span></div>
          <div class="session-stat-pill"><strong class="mono">${completedSets.length}/${sessSets.length}</strong><span class="text-xs muted">Sets Done</span></div>
          <div class="session-stat-pill"><strong class="mono">${Math.round(volume)} kg</strong><span class="text-xs muted">Volume</span></div>
        </div>

        ${activePrompts.length ? `
          <div id="finish-pulse-wrap" style="margin-bottom:10px;">
            ${activePrompts.map((p) => `
              <div class="pulse-group" data-pulse-id="${esc(p.id)}" data-pulse-target="${esc(p.target || 'thread')}" data-pulse-thread="${esc(p.threadId || '')}" data-pulse-label="${esc(p.label)}">
                <div class="text-xs muted" style="font-weight:600;">${esc(p.label)}</div>
                <div class="pulse-pills-row">
                  ${(p.options || []).map((opt) => `<button type="button" class="pulse-pill" data-action="select-pulse-pill" data-val="${opt.value}" data-opt-label="${esc(opt.label)}">${esc(opt.label)}</button>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <input type="hidden" name="rpe" id="finish-rpe-hidden" value="${AppState.activeWorkout.originalRpe ?? ''}" />
        <div class="form-group">
          <label class="form-label">Session Note</label>
          <textarea name="note" class="textarea" style="min-height:56px;" placeholder="How did joints, energy, and alignment feel?">${esc(AppState.activeWorkout.originalNote || '')}</textarea>
        </div>
      </form>
    `, `
      <button class="btn btn-ghost" data-action="close-modal">Keep Training</button>
      <button class="btn btn-primary" data-action="confirm-finish-workout">Save Completed Session</button>
    `);
  }

  async function confirmFinishWorkout() {
    return withLock('finish-workout', async () => {
    const form = document.getElementById('finish-session-form');
    if (!form) return;
    const fd = new FormData(form);
    const date = AppState.activeWorkout.date;
    const sessId = AppState.activeWorkout.sessionId || global.DB.uid('sess');

    const adjustOpen = !document.getElementById('finish-time-adjust')?.classList.contains('hidden');
    let startedAt = Number(form.getAttribute('data-auto-start')) || AppState.activeWorkout.startedAt || Date.now();
    let endedAt = Number(form.getAttribute('data-auto-end')) || Date.now();
    if (adjustOpen) {
      startedAt = timeInputToTs(date, fd.get('startTime'));
      endedAt = timeInputToTs(date, fd.get('endTime'));
      if (endedAt < startedAt) endedAt += 86400000; // Crossing midnight
    }
    const durationSec = Math.max(60, Math.round((endedAt - startedAt) / 1000));

    // Link completed sets from this workout to sessId; drop unchecked skipped sets so card matches Analytics 1-to-1
    const daySets = await global.DB.db.sets.where('date').equals(date).toArray();
    const mySets = daySets.filter((s) => !s.sessionId || s.sessionId === sessId);
    const anyChecked = mySets.some((s) => s.completed);
    for (const s of mySets) {
      if (anyChecked && !s.completed) {
        await global.DB.db.sets.delete(s.id);
      } else {
        s.sessionId = sessId;
        s.completed = true;
        await global.DB.db.sets.put(s);
      }
    }

    let sessionRpe = fd.get('rpe') !== '' && fd.get('rpe') !== null ? Number(fd.get('rpe')) : null;
    const pulseGroups = [...document.querySelectorAll('#finish-pulse-wrap .pulse-group')];
    for (const grp of pulseGroups) {
      const sel = grp.querySelector('.pulse-pill.active');
      if (!sel) continue;
      const val = Number(sel.getAttribute('data-val'));
      const optLabel = sel.getAttribute('data-opt-label') || '';
      const target = grp.getAttribute('data-pulse-target');
      const threadId = grp.getAttribute('data-pulse-thread');
      if (target === 'rpe' && !isNaN(val)) {
        sessionRpe = val;
      } else if (target === 'thread' && threadId) {
        const entryId = `pulse_${date}_${threadId}`;
        await global.DB.db.dayEntries.put({
          id: entryId,
          date,
          threadId,
          kind: 'thread_log',
          value: isNaN(val) ? null : val,
          text: `${optLabel} (post-workout check-in after ${(fd.get('name') || 'session').trim()})`,
          pinned: val >= 6,
          audited: true,
          createdAt: Date.now()
        });
      }
    }

    await global.DB.db.sessions.put({
      id: sessId,
      kind: 'workout',
      date,
      name: (fd.get('name') || 'Workout Session').trim(),
      startedAt,
      endedAt,
      durationSec,
      rpe: sessionRpe,
      note: (fd.get('note') || '').trim()
    });
    const wMeta = await global.DB.db.workouts.get(date);
    if (wMeta && wMeta.prescription) {
      wMeta.prescription.completed = true;
      await global.DB.db.workouts.put(wMeta);
    }
    await global.DB.touchModified();

    global.TimerEngine.resetWorkoutClock();
    AppState.activeWorkout.running = false;
    AppState.activeWorkout.minimized = false;
    persistActiveWorkout();
    closeModal();
    await renderDailyLog();
    toast('Workout session locked & saved!');
    });
  }

  setInterval(() => {
    if (AppState.activeWorkout.running && !AppState.activeWorkout.paused) {
      const clockStr = formatElapsedClock(getLiveElapsedSec());
      const m1 = document.getElementById('aw-clock-mirror');
      const m2 = document.getElementById('live-clock-display');
      const m3 = document.getElementById('workout-timer-display');
      if (m1) m1.textContent = clockStr;
      if (m2) m2.textContent = clockStr;
      if (m3) m3.textContent = clockStr;
    }
  }, 1000);

  // ==========================================================================
  // LIVE UI CONFIG, SUBTAB VISIBILITY & NAVIGATION
  // ==========================================================================
  function applyUIConfig(cfg) {
    AppState.uiConfig = cfg;
    const root = document.documentElement;
    root.style.setProperty('--accent', cfg.accentColor || '#14B8A6');
    root.style.setProperty('--accent-soft', `${cfg.accentColor || '#14B8A6'}29`);
    root.style.setProperty('--radius-md', `${cfg.borderRadius || 12}px`);
    document.body.setAttribute('data-density', cfg.density || 'comfortable');
    const brandEl = document.getElementById('app-brand-name');
    if (brandEl) brandEl.textContent = cfg.appName || 'KineticOS';

    // Apply toggleable Progress sub-tabs & Phases sub-tab
    const pTabs = cfg.progressSubtabs || {};
    document.querySelectorAll('#view-analytics .subtab').forEach((btn) => {
      const subId = btn.getAttribute('data-subtab');
      const visible = pTabs[subId] !== false;
      btn.classList.toggle('hidden', !visible);
    });
    const phasesBtn = document.querySelector('#view-routines .subtab[data-subtab="phases-db"]');
    if (phasesBtn) phasesBtn.classList.toggle('hidden', cfg.showPhasesSubtab === false);

    // Ensure active analytics subtab is visible
    if (pTabs[AppState.subtabs.analytics] === false) {
      const firstVis = [...document.querySelectorAll('#view-analytics .subtab:not(.hidden)')][0];
      if (firstVis) AppState.subtabs.analytics = firstVis.getAttribute('data-subtab');
    }

    updateConnectionSubtitle();
    renderNavigation(cfg);
  }

  function renderNavigation(cfg) {
    const visibleTabs = (cfg.navTabs || []).filter((t) => t.visible !== false);
    const side = document.getElementById('side-nav-list');
    const bottom = document.getElementById('bottom-nav');
    if (side) {
      side.innerHTML = visibleTabs.map((t) => `
        <button class="nav-item ${AppState.view === t.id ? 'active' : ''}" data-action="switch-view" data-view-id="${t.id}">
          <i data-lucide="${t.icon}"></i><span>${esc(t.label)}</span>
        </button>
      `).join('');
    }
    if (bottom) {
      bottom.innerHTML = visibleTabs.map((t) => `
        <button class="bnav-item ${AppState.view === t.id ? 'active' : ''}" data-action="switch-view" data-view-id="${t.id}">
          <i data-lucide="${t.icon}"></i><span>${esc(t.label)}</span>
        </button>
      `).join('');
    }
    refreshIcons();
  }

  async function switchView(viewId, pushHist = true) {
    if (pushHist && AppState.view !== viewId) {
      AppState.navHistory.push(viewId);
      if (AppState.navHistory.length > 20) AppState.navHistory.shift();
    }
    AppState.view = viewId;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.getAttribute('data-view') === viewId));
    renderNavigation(AppState.uiConfig);
    await renderActiveWorkoutBar();

    const tabObj = (AppState.uiConfig.navTabs || []).find((t) => t.id === viewId);
    document.getElementById('header-title').textContent = tabObj ? tabObj.label : viewId;
    document.getElementById('header-subtitle').textContent = viewId === 'log' ? formatDateHuman(AppState.currentDate) : '';

    if (viewId === 'log') await renderDailyLog();
    else if (viewId === 'routines') await renderRoutinesView();
    else if (viewId === 'atlas') await global.AnatomyAtlas.renderStage();
    else if (viewId === 'analytics') await renderAnalyticsView();
    else if (viewId === 'body') await renderBodyView();
    else if (viewId === 'ai') await renderAIView();
    else if (viewId === 'settings') await renderSettingsView();
    refreshIcons();
  }

  // ==========================================================================
  // VIEW 1: DAILY LOG — ZERO REDUNDANCY, LOCKED COLLAPSIBLE SESSIONS & ATHLETIC HUB
  // ==========================================================================
  async function getOrCreateWorkoutMeta(date) {
    let w = await global.DB.db.workouts.get(date);
    if (!w) w = { date, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, exerciseOrder: [], supersets: {} };
    return w;
  }

  function isTimedExercise(ex, sampleSet = null) {
    if (!ex) return false;
    const t = ex.tracking || {};
    return Boolean(t.hold || t.time || t.breaths || ex.timerPreset || sampleSet?.holdSec || sampleSet?.timeSec);
  }

  async function startGuidedSetForEx(exId, targetSetId = null) {
    const [ex, daySets] = await Promise.all([
      global.DB.db.exercises.get(exId),
      global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder')
    ]);
    if (!ex) return;
    const sessId = AppState.activeWorkout.running ? AppState.activeWorkout.sessionId : null;
    const exSets = daySets.filter((s) => s.exerciseId === exId && (!sessId || !s.sessionId || s.sessionId === sessId));
    const target = targetSetId
      ? exSets.find((s) => s.id === targetSetId)
      : (exSets.find((s) => !s.completed) || exSets[0]);

    if (!target) {
      toast('Add a set first');
      return;
    }

    const setIdx = exSets.findIndex((s) => s.id === target.id) + 1;
    const timed = isTimedExercise(ex, target);

    AppState.guidedFlow.activeSetId = target.id;
    AppState.guidedFlow.awaitingCheckSetId = null;
    await renderDailyLog();

    if (!timed) {
      // Rep-based exercise: 3s Prep -> Go beep -> highlights set as active until user ticks ✓
      global.TimerEngine.startPreset(
        {
          mode: 'prep',
          title: ex.name,
          cycles: 1,
          phases: [{ name: `Get Ready · ${ex.name.slice(0, 18)} Set ${setIdx}`, sec: 3, tone: 'info', badge: 'PREP' }]
        },
        async () => {
          AppState.guidedFlow.activeSetId = null;
          AppState.guidedFlow.awaitingCheckSetId = target.id;
          await renderDailyLog();
          toast(`Go! Do Set ${setIdx}, then tap ✓ for rest`, 3200);
        },
        'go'
      );
      return;
    }

    const workSec = Number(target.holdSec) || Number(target.timeSec) || Number(ex.timerPreset?.phases?.[ex.timerPreset.phases.length - 1]?.sec) || 30;
    const useMultiPhase = Boolean(ex.timerPreset && (ex.timerPreset.mode === 'breathing' || ex.timerPreset.mode === 'interval' || ex.timerPreset.mode === 'tempo'));

    global.TimerEngine.startGuidedSet({
      title: ex.name,
      workSec,
      prepSec: 5,
      timerPreset: useMultiPhase ? ex.timerPreset : null,
      setIndex: setIdx,
      totalSets: exSets.length,
      onWorkDone: async () => {
        AppState.guidedFlow.activeSetId = null;
        AppState.guidedFlow.awaitingCheckSetId = target.id;
        await renderDailyLog();
        toast(`Set ${setIdx} done! Tap ✓ when ready for rest`, 3800);
      }
    });
  }

  async function renderLiveFocusView(workout, sets, exMap, catMap, bandMap) {
    const container = document.getElementById('live-focus-container');
    const std = document.getElementById('standard-log-container');
    container.classList.remove('hidden');
    std.classList.add('hidden');

    const cfg = AppState.uiConfig;
    const sessId = AppState.activeWorkout.sessionId;
    const liveSets = sets.filter((s) => !s.sessionId || s.sessionId === sessId);
    const done = liveSets.filter((s) => s.completed).length;
    const total = liveSets.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const clockStr = formatElapsedClock(getLiveElapsedSec());

    const otherLockedSets = sets.some((s) => s.sessionId && s.sessionId !== sessId);
    const groupedMap = new Map();
    if (!otherLockedSets && !AppState.activeWorkout.reopened) {
      for (const exId of (workout.exerciseOrder || [])) {
        if (exMap[exId]) groupedMap.set(exId, []);
      }
    }
    for (const exId of (AppState.activeWorkout.extraExerciseIds || [])) {
      if (exMap[exId] && !groupedMap.has(exId)) groupedMap.set(exId, []);
    }
    for (const s of liveSets) {
      if (!groupedMap.has(s.exerciseId)) groupedMap.set(s.exerciseId, []);
      groupedMap.get(s.exerciseId).push(s);
    }

    const prevByEx = {};
    for (const exId of groupedMap.keys()) {
      const hist = await global.DB.db.sets.where('exerciseId').equals(exId).toArray();
      const prevDates = [...new Set(hist.filter((s) => s.date < AppState.currentDate).map((s) => s.date))].sort();
      const lastDate = prevDates[prevDates.length - 1];
      prevByEx[exId] = lastDate ? hist.filter((s) => s.date === lastDate).sort((a, b) => a.sortOrder - b.sortOrder) : [];
    }

    const cards = [];
    for (const [exId, exSets] of groupedMap.entries()) {
      const ex = exMap[exId];
      if (!ex) continue;
      const cat = catMap[ex.categoryId];
      const t = ex.tracking || { weight: true, reps: true };
      const inc = Number(ex.weightIncrement) || 2.5;
      const prevList = prevByEx[exId] || [];

      const rows = exSets.map((s, idx) => {
        const prev = prevList[idx] || prevList[prevList.length - 1] || null;
        let deltaHTML = '';
        if (prev && t.weight && s.weight != null && prev.weight != null && Number(s.weight) > Number(prev.weight)) {
          deltaHTML = `<span class="delta-up mono">+${Number((Number(s.weight) - Number(prev.weight)).toFixed(2))}${cfg.weightUnit}</span>`;
        } else if (prev && t.reps && s.reps != null && prev.reps != null && Number(s.reps) > Number(prev.reps)) {
          deltaHTML = `<span class="delta-up mono">+${Number(s.reps) - Number(prev.reps)} rep</span>`;
        }

        const stepField = (field, val, step, unit) => `
          <div class="stepper-box">
            <button type="button" class="stepper-btn" data-action="inline-step" data-set-id="${s.id}" data-field="${field}" data-delta="${-step}">−</button>
            <input type="number" step="${step}" class="stepper-input" data-inline-field="${field}" data-set-id="${s.id}" value="${val ?? ''}" placeholder="0" />
            <span class="stepper-unit">${esc(unit)}</span>
            <button type="button" class="stepper-btn" data-action="inline-step" data-set-id="${s.id}" data-field="${field}" data-delta="${step}">+</button>
          </div>
        `;

        const isAwaiting = AppState.guidedFlow.awaitingCheckSetId === s.id;
        const isGuidedAct = AppState.guidedFlow.activeSetId === s.id;
        const timedEx = isTimedExercise(ex, s);
        return `
          <div class="live-set-row ${s.completed ? 'completed' : ''} ${isAwaiting ? 'awaiting-check' : ''} ${isGuidedAct ? 'guided-active' : ''}">
            <div class="live-set-top">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="set-num mono type-${s.setType || 'N'}">${(s.setType && s.setType !== 'N') ? s.setType : (idx + 1)}</span>
                ${ex.unilateralMode === 'split_lr' ? `<button class="badge badge-info" style="border:none;cursor:pointer;" data-action="inline-toggle-side" data-set-id="${s.id}">${s.side || 'R'}</button>` : ''}
                ${isAwaiting ? `<span class="badge badge-amber">Done · Tap ✓</span>` : ''}
                ${isGuidedAct ? `<span class="badge badge-info">Running...</span>` : ''}
                ${prev ? `<button type="button" class="prev-ghost-pill mono" data-action="copy-ghost-set" data-set-id="${s.id}" data-prev-w="${prev.weight ?? ''}" data-prev-r="${prev.reps ?? ''}" data-prev-h="${prev.holdSec ?? ''}" data-prev-b="${prev.bandId ?? ''}" data-prev-d="${prev.distance ?? ''}" data-prev-c="${prev.customVal ?? ''}">Prev: ${esc(formatSetBrief(prev, bandMap, ex))}</button>` : ''}
                ${deltaHTML}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                ${!s.completed ? `<button class="icon-btn xs" style="color:var(--accent);" data-action="start-guided-set" data-ex-id="${exId}" data-set-id="${s.id}" title="${timedEx ? 'Start Timed Set (5s Prep + Work)' : 'Start Set (3s Prep + Go)'}"><i data-lucide="play"></i></button>` : ''}
                <button class="pill-btn sm" style="padding:3px 7px;font-size:11px;${(s.qualityTags?.length || s.comment) ? 'border-color:var(--accent);color:var(--accent);' : ''}" data-action="edit-set" data-set-id="${s.id}" data-ex-id="${exId}" title="Add Quality Tags or Note"><i data-lucide="tag" style="width:12px;height:12px;"></i>${(s.qualityTags?.length || s.comment) ? ' Edit' : ' Tag'}</button>
                <button class="set-check ${s.completed ? 'checked' : ''}" data-action="toggle-set-complete" data-set-id="${s.id}" data-ex-id="${exId}"><i data-lucide="check" style="width:14px;height:14px;"></i></button>
              </div>
            </div>
            ${(s.qualityTags?.length || s.comment) ? `<div class="set-meta-tags" style="margin-top:2px;">${(s.qualityTags || []).map((tg) => `<span class="badge badge-teal">${esc(tg)}</span>`).join('')}${s.comment ? `<span class="badge" title="${esc(s.comment)}">💬 ${esc(s.comment.slice(0, 32))}${s.comment.length > 32 ? '…' : ''}</span>` : ''}</div>` : ''}
            <div class="live-set-inputs">
              ${t.weight ? stepField('weight', s.weight, inc, cfg.weightUnit) : ''}
              ${t.band ? `<select class="select-sm" data-inline-field="bandId" data-set-id="${s.id}"><option value="">Band</option>${Object.values(bandMap).map((b) => `<option value="${b.id}" ${s.bandId === b.id ? 'selected' : ''}>${esc(b.name.split(' ')[0])} (${b.kgEstimate}kg)</option>`).join('')}</select>` : ''}
              ${t.reps ? stepField('reps', s.reps, 1, 'rep') : ''}
              ${t.hold ? stepField('holdSec', s.holdSec, 5, 's') : ''}
              ${t.durationMin ? stepField('durationMin', s.durationMin, 5, 'min') : ''}
              ${t.breaths ? stepField('breaths', s.breaths, 1, 'br') : ''}
              ${t.distance ? stepField('distance', s.distance, 5, cfg.distanceUnit) : ''}
              ${t.time ? stepField('timeSec', s.timeSec, 15, 's') : ''}
              ${t.custom ? stepField('customVal', s.customVal, 1, ex.customUnit || 'cm') : ''}
              ${t.rir ? stepField('rir', s.rir, 0.5, 'RIR') : ''}
              ${t.rpe ? stepField('rpe', s.rpe, 0.5, 'RPE') : ''}
            </div>
          </div>
        `;
      }).join('');

      cards.push(`
        <article class="exercise-card" id="ex-card-${exId}">
          <div class="ex-card-header">
            <div class="ex-title-block" data-action="open-dossier-card" data-ex-id="${exId}">
              <span class="cat-dot" style="background:${safeHex(cat?.color)}"></span>
              <span class="ex-name">${esc(ex.name)}</span>
            </div>
            <div class="ex-card-actions">
              ${exSets.some((x) => !x.completed) ? `<button class="guided-start-btn" data-action="start-guided-set" data-ex-id="${exId}" title="Start Exercise Flow"><i data-lucide="play" style="width:12px;height:12px;"></i> Start</button>` : ''}
              <button class="icon-btn sm" data-action="open-dossier-card" data-ex-id="${exId}"><i data-lucide="info"></i></button>
              <button class="icon-btn sm" data-action="open-ex-card-menu" data-ex-id="${exId}"><i data-lucide="more-horizontal"></i></button>
            </div>
          </div>
          ${workout.exerciseCues?.[exId] ? `<div class="live-ex-cue"><strong>Cue:</strong> ${esc(workout.exerciseCues[exId])}</div>` : ''}
          <div>${rows || '<div class="text-xs muted" style="padding:10px 12px;">Tap + Add Set below.</div>'}</div>
          <div class="ex-card-footer">
            <span class="text-xs muted mono">${exSets.filter((x) => x.completed).length}/${exSets.length} done</span>
            <button class="btn btn-sm btn-secondary" data-action="quick-add-blank-set" data-ex-id="${exId}"><i data-lucide="plus"></i> Add Set</button>
          </div>
        </article>
      `);
    }

    container.innerHTML = `
      <div class="live-header-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="active-pulse" style="${AppState.activeWorkout.paused ? 'background:var(--amber);animation:none;' : ''}"></span>
              <strong style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(AppState.activeWorkout.name)}</strong>
            </div>
            <div class="text-xs mono muted" style="margin-top:3px;">
              ${AppState.activeWorkout.reopened
                ? `Saved ${fmtClockTime(AppState.activeWorkout.startedAt)}–${fmtClockTime(AppState.activeWorkout.originalEndedAt)} · <strong style="color:var(--amber);">${clockStr}</strong> · ${done}/${total} sets`
                : `Started ${fmtClockTime(AppState.activeWorkout.startedAt)} · <strong style="color:var(--accent);" id="live-clock-display">${clockStr}</strong> · ${done}/${total} sets`}
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button class="icon-btn sm" data-action="minimize-live-workout" title="Minimize"><i data-lucide="minimize-2"></i></button>
            ${!AppState.activeWorkout.reopened ? `<button class="icon-btn sm" data-action="toggle-active-workout-pause" title="Pause/Resume"><i data-lucide="${AppState.activeWorkout.paused ? 'play' : 'pause'}"></i></button>` : ''}
            <button class="btn btn-sm btn-primary" data-action="open-finish-workout-modal">${AppState.activeWorkout.reopened ? 'Save Edits' : 'Finish'}</button>
          </div>
        </div>
        <div class="live-progress-track"><div class="live-progress-fill" style="width:${pct}%"></div></div>
      </div>

      ${cards.join('')}

      <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;">
        <button class="btn btn-secondary" data-action="open-add-exercise"><i data-lucide="plus"></i> Add Exercise</button>
        <button class="btn btn-ghost" data-action="discard-active-workout">Exit Session</button>
      </div>
    `;
    await renderActiveWorkoutBar();
    refreshIcons();
  }

  async function renderDailyLog() {
    const date = AppState.currentDate;
    const cfg = AppState.uiConfig;
    document.getElementById('log-date-label').textContent = formatDateHuman(date);
    document.getElementById('log-date-sub').textContent = date;
    if (AppState.view === 'log') document.getElementById('header-subtitle').textContent = formatDateHuman(date);

    const [workout, sets, sessions, exercises, categories, bands, phases, protocols, coachAsks] = await Promise.all([
      getOrCreateWorkoutMeta(date),
      global.DB.db.sets.where('date').equals(date).sortBy('sortOrder'),
      global.DB.db.sessions.where('date').equals(date).toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.phases.orderBy('sortOrder').toArray(),
      global.DB.db.matchProtocols.toArray(),
      global.DB.getCoachAsks ? global.DB.getCoachAsks() : Promise.resolve([])
    ]);

    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));

    if (AppState.activeWorkout.running && !AppState.activeWorkout.minimized && AppState.activeWorkout.date === date) {
      await renderLiveFocusView(workout, sets, exMap, catMap, bandMap);
      return;
    }

    document.getElementById('live-focus-container').classList.add('hidden');
    document.getElementById('standard-log-container').classList.remove('hidden');

    const widgets = [];

    // 0. Coach Prescribed Day Banner (when AI has programmed this date)
    if (workout.prescription && !workout.prescription.completed && !AppState.activeWorkout.running) {
      widgets.push(`
        <div class="card" style="padding:11px 13px;margin:0;background:linear-gradient(135deg, rgba(20,184,166,0.18), rgba(30,41,59,0.96));border-color:var(--accent);">
          <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
            <div style="min-width:0;flex:1;">
              <span class="badge badge-teal">✨ COACH PRESCRIBED PLAN</span>
              <div style="font-weight:700;font-size:14.5px;margin-top:4px;">${esc(workout.prescription.title || "Today's Plan")}</div>
              ${workout.prescription.directive ? `<div class="text-xs muted" style="margin-top:2px;">${esc(workout.prescription.directive)}</div>` : ''}
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button class="btn btn-sm btn-primary" data-action="start-prescribed-workout"><i data-lucide="play"></i> Start Plan</button>
              <button class="icon-btn xs" data-action="dismiss-prescription" title="Dismiss Banner"><i data-lucide="x"></i></button>
            </div>
          </div>
        </div>
      `);
    }

    // 1. Primary Action Bar: Start Live Workout + Quick Athletic Activity + 1-Tap Raw Dump
    if (!AppState.activeWorkout.running) {
      widgets.push(`
        <div class="card" style="padding:10px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:rgba(20,184,166,0.08);border-color:rgba(20,184,166,0.28);">
          <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;">
            <button class="btn btn-sm btn-primary" style="flex:1;" data-action="open-load-routine"><i data-lucide="play"></i> Routine</button>
            <button class="btn btn-sm btn-secondary" style="flex:1;" data-action="start-freestyle-workout"><i data-lucide="dumbbell"></i> Freestyle</button>
            <button class="btn btn-sm btn-secondary" style="flex:1;border-color:rgba(249,115,22,0.4);color:#FB923C;" data-action="open-quick-activity"><i data-lucide="zap"></i> Activity</button>
            <button class="btn btn-sm btn-secondary" style="flex:0 0 auto;border-color:rgba(168,85,247,0.45);color:#C084FC;" data-action="open-day-entry-modal" data-date="${date}" data-kind="raw_dump" title="Quick Raw Dump"><i data-lucide="notebook-pen"></i> Dump</button>
          </div>
        </div>
      `);
    }

    // 1b. One-Tap Coach Asks Strip (only visible when coach needs specific input; vanishes once answered)
    if (Array.isArray(coachAsks) && coachAsks.length && !AppState.activeWorkout.running) {
      for (const ask of coachAsks) {
        const hasOpts = Array.isArray(ask.options) && ask.options.length > 0;
        widgets.push(`
          <div class="coach-ask-card" data-ask-id="${esc(ask.id)}">
            <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
              <div style="min-width:0;flex:1;">
                <span class="badge badge-purple">COACH ASKS</span>
                <div class="text-sm" style="font-weight:600;margin-top:4px;">${esc(ask.question)}</div>
              </div>
              <button class="icon-btn xs" data-action="dismiss-coach-ask" data-ask-id="${esc(ask.id)}" title="Dismiss"><i data-lucide="x"></i></button>
            </div>
            ${hasOpts
              ? `<div class="coach-ask-row">${ask.options.map((o) => `<button type="button" class="pill-btn sm" data-action="answer-coach-ask-opt" data-ask-id="${esc(ask.id)}" data-val="${o.value ?? ''}" data-lbl="${esc(o.label)}">${esc(o.label)}</button>`).join('')}</div>`
              : `<div class="coach-ask-row"><input type="${ask.kind === 'body' ? 'number' : 'text'}" step="0.1" class="input" id="ask-input-${esc(ask.id)}" style="flex:1;padding:6px 9px;font-size:13px;" placeholder="${ask.kind === 'body' ? `Enter value (${esc(ask.unit || 'kg')})` : 'Type quick answer...'}" /><button type="button" class="btn btn-sm btn-primary" data-action="answer-coach-ask-input" data-ask-id="${esc(ask.id)}">Send</button></div>`}
          </div>
        `);
      }
    }

    // 2. Optional Top Widgets — ALL with direct Edit (✎) & Hide (✕) controls
    const activePhase = phases.find((p) => p.active);
    if (cfg.showPhaseWidget && activePhase) {
      const doneMs = (activePhase.milestones || []).filter((m) => m.done).length;
      widgets.push(`
        <div class="card" style="padding:9px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;"><span class="badge badge-teal">${esc(activePhase.months)}</span><strong style="font-size:13px;">${esc(activePhase.name)}</strong><span class="badge mono">${doneMs}/${(activePhase.milestones || []).length}</span></div>
            <div class="text-xs muted" style="margin-top:2px;">${esc(activePhase.loadingNote || activePhase.objective)}</div>
          </div>
          <div class="widget-ctrl-group">
            <button class="icon-btn xs" data-action="open-phase-editor" data-ph-id="${activePhase.id}" title="Edit Phase"><i data-lucide="pencil"></i></button>
            <button class="icon-btn xs" data-action="hide-log-widget" data-widget="phase" title="Hide Phase Banner"><i data-lucide="x"></i></button>
          </div>
        </div>
      `);
    }

    if (cfg.anchorMode === 'card') {
      const anchorDrills = [
        { id: 'ex_a1', short: '90/90 Wall Breathing' },
        { id: 'ex_a2', short: 'Adductor Knee Shift' },
        { id: 'ex_a3', short: 'Right Short Foot' }
      ];
      const renderToggleRow = (slotKey, title) => {
        const doneMap = workout[slotKey] || {};
        return `
          <div style="margin-top:7px;">
            <div class="text-xs muted" style="font-weight:600;margin-bottom:4px;">${title}</div>
            <div class="anchor-drills-row">
              ${anchorDrills.map((d) => {
                const isDone = Boolean(doneMap[d.id]);
                const exObj = exMap[d.id];
                return `
                  <div class="anchor-pill ${isDone ? 'done' : ''}" data-action="toggle-anchor-pill" data-slot="${slotKey}" data-ex-id="${d.id}">
                    <span class="text-xs" style="font-weight:600;">${isDone ? '✓ ' : ''}${esc(d.short)}</span>
                    ${exObj?.timerPreset ? `<button class="icon-btn xs" data-action="run-ex-timer" data-ex-id="${d.id}" title="Run Timer"><i data-lucide="play"></i></button>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      };
      widgets.push(`
        <div class="anchor-widget">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:13.5px;display:flex;align-items:center;gap:6px;"><i data-lucide="compass" style="width:16px;height:16px;color:var(--accent);"></i>Pre-Workout Anchor (4 Min)</strong>
            <div class="widget-ctrl-group">
              <button class="pill-btn sm" data-action="log-anchor-as-sets">+ Log</button>
              <button class="icon-btn xs" data-action="hide-log-widget" data-widget="anchor" title="Hide Anchor Card"><i data-lucide="x"></i></button>
            </div>
          </div>
          ${renderToggleRow('anchorPre', 'Before Training')}
        </div>
      `);
    }

    if (cfg.showMatchBanner && protocols.length) {
      const mp = protocols[0];
      const checkedCount = Object.values(workout.matchChecks || {}).filter(Boolean).length;
      widgets.push(`
        <div class="card" style="padding:9px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer;" data-action="open-match-mode">
            <i data-lucide="shield-check" style="width:17px;height:17px;color:var(--amber);"></i>
            <div><strong style="font-size:13px;">${esc(mp.name)}</strong><div class="text-xs muted">Primers: ${checkedCount}/${(mp.preMatchSteps || []).length} · Post-Match Timer</div></div>
          </div>
          <div class="widget-ctrl-group">
            <button class="icon-btn xs" data-action="open-match-editor" title="Edit Protocol"><i data-lucide="pencil"></i></button>
            <button class="icon-btn xs" data-action="hide-log-widget" data-widget="match" title="Hide Match Banner"><i data-lucide="x"></i></button>
          </div>
        </div>
      `);
    }

    // 3. LOCKED COLLAPSIBLE COMPLETED SESSIONS & ATHLETIC ACTIVITY CARDS (ZERO DOUBLING!)
    const claimedSetIds = new Set();
    const sessionCardsHTML = [];

    for (let sIdx = 0; sIdx < sessions.length; sIdx++) {
      const sess = sessions[sIdx];
      const isActivity = sess.kind === 'activity';
      // Claim sets explicitly tagged with sess.id, OR if this is the first workout session on the day, claim untagged legacy sets
      const hasOpenPlan = Boolean(workout.prescription && !workout.prescription.completed);
      const sessSets = sets.filter((s) =>
        s.sessionId === sess.id || (!s.sessionId && s.completed !== false && !hasOpenPlan && !isActivity && sIdx === 0)
      );
      sessSets.forEach((s) => claimedSetIds.add(s.id));

      let vol = 0;
      const byEx = new Map();
      for (const s of sessSets) {
        if (s.setType !== 'W') vol += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
        if (!byEx.has(s.exerciseId)) byEx.set(s.exerciseId, []);
        byEx.get(s.exerciseId).push(s);
      }

      const isExpanded = Boolean(AppState.expandedSessions[sess.id]);
      const timeStr = sess.startedAt && sess.endedAt ? `${fmtClockTime(sess.startedAt)} – ${fmtClockTime(sess.endedAt)}` : '';

      const innerExHTML = [...byEx.entries()].map(([exId, list]) => {
        const ex = exMap[exId];
        return `
          <div class="session-locked-ex">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong class="text-sm">${esc(ex ? ex.name : exId)}</strong>
              <span class="text-xs muted mono">${list.length} sets</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${list.map((s, idx) => {
                const tagStr = (s.qualityTags || []).length ? ` · ${s.qualityTags.join(', ')}` : '';
                const cmtStr = s.comment ? ' 💬' : '';
                return `<button type="button" class="pill-btn sm mono" style="font-size:11px;padding:3px 8px;" data-action="edit-set" data-set-id="${s.id}" data-ex-id="${exId}" title="Tap to edit set, tags, or note">#${idx + 1} ${esc(formatSetBrief(s, bandMap, ex))}${esc(tagStr)}${cmtStr}</button>`;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');

      sessionCardsHTML.push(`
        <div class="session-card-v4 ${isActivity ? 'activity-card' : ''}">
          <div class="session-card-head" data-action="toggle-session-expand" data-sess-id="${sess.id}">
            <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
              <div>
                <span class="badge ${isActivity ? 'badge-amber' : 'badge-success'}">${isActivity ? '⚡ ATHLETIC ACTIVITY' : '🔒 COMPLETED SESSION'}</span>
                <div style="font-weight:700;font-size:15px;margin-top:4px;">${esc(sess.name)}</div>
                ${timeStr ? `<div class="text-xs mono muted">${timeStr}</div>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:4px;">
                <button class="icon-btn xs" data-action="reopen-session" data-sess-id="${sess.id}" title="Unlock / Edit in Live Mode"><i data-lucide="unlock"></i></button>
                ${!isActivity ? `<button class="icon-btn xs" data-action="save-day-as-routine" title="Save as Routine"><i data-lucide="bookmark-plus"></i></button>` : ''}
                <button class="icon-btn xs danger" data-action="delete-session" data-sess-id="${sess.id}" title="Delete Session"><i data-lucide="trash-2"></i></button>
                <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" style="width:16px;height:16px;color:var(--text-muted);margin-left:2px;"></i>
              </div>
            </div>
            <div class="session-stats-grid">
              ${sess.durationSec ? `<div class="session-stat-pill"><strong class="mono">${Math.round(sess.durationSec / 60)} min</strong><span class="text-xs muted">Time</span></div>` : ''}
              <div class="session-stat-pill"><strong class="mono">${sessSets.length}</strong><span class="text-xs muted">Sets</span></div>
              ${vol > 0 ? `<div class="session-stat-pill"><strong class="mono">${Math.round(vol)} kg</strong><span class="text-xs muted">Volume</span></div>` : ''}
              ${sess.rpe ? `<div class="session-stat-pill"><strong class="mono">${sess.rpe}/10</strong><span class="text-xs muted">RPE</span></div>` : ''}
            </div>
            ${sess.note ? `<div class="text-xs" style="margin-top:8px;color:var(--text-secondary);">“${esc(sess.note)}”</div>` : ''}
          </div>
          ${isExpanded ? `
            <div class="session-card-body">
              ${innerExHTML || '<p class="text-xs muted" style="margin:0;">No individual sets recorded in this session.</p>'}
            </div>
          ` : ''}
        </div>
      `);
    }

    document.getElementById('log-widgets-slot').innerHTML = widgets.join('') + sessionCardsHTML.join('');

    const commentBar = document.getElementById('workout-comment-bar');
    if (workout.comment) {
      document.getElementById('workout-comment-text').textContent = workout.comment;
      commentBar.classList.remove('hidden');
    } else commentBar.classList.add('hidden');

    // 4. Render ONLY loose/un-archived sets (never duplicate sets already inside a locked session card!)
    const looseSets = sets.filter((s) => !claimedSetIds.has(s.id) && s.source !== 'anchor_pill');
    const groupedMap = new Map();
    if (!sessions.length) {
      for (const exId of (workout.exerciseOrder || [])) {
        if (exMap[exId]) groupedMap.set(exId, []);
      }
    }
    for (const s of looseSets) {
      if (!groupedMap.has(s.exerciseId)) groupedMap.set(s.exerciseId, []);
      groupedMap.get(s.exerciseId).push(s);
    }

    const listEl = document.getElementById('workout-exercises-list');
    const emptyEl = document.getElementById('workout-empty-state');
    const quickNavEl = document.getElementById('quick-nav-list');

    if (groupedMap.size === 0) {
      listEl.innerHTML = '';
      // Only show empty state if there are ALSO zero completed sessions today
      emptyEl.classList.toggle('hidden', sessions.length > 0);
      if (quickNavEl) quickNavEl.innerHTML = sessions.length
        ? `<p class="text-sm muted" style="padding:12px;">${sessions.length} saved session(s) on ${date}.</p>`
        : '<p class="text-sm muted" style="padding:12px;">No exercises logged today.</p>';
      await renderActiveWorkoutBar();
      refreshIcons();
      return;
    }

    emptyEl.classList.add('hidden');
    const allPrIds = new Set();
    for (const exId of groupedMap.keys()) {
      const exSets = await global.DB.db.sets.where('exerciseId').equals(exId).toArray();
      global.AnalyticsEngine.computePRs(exSets, bandMap, cfg.prPrecedence).prSetIds.forEach((id) => allPrIds.add(id));
    }

    const cardsHTML = [];
    const navItemsHTML = [];
    for (const [exId, exSets] of groupedMap.entries()) {
      const ex = exMap[exId];
      if (!ex) continue;
      const cat = catMap[ex.categoryId];
      const ssGroup = workout.supersets?.[exId] || null;
      const doneCount = exSets.filter((s) => s.completed).length;

      navItemsHTML.push(`
        <button class="nav-item" style="width:100%;" data-action="scroll-to-ex" data-ex-id="${exId}">
          <span class="cat-dot" style="background:${safeHex(cat?.color)}"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ex.name)}</span>
          <span class="badge mono">${doneCount}/${exSets.length}</span>
        </button>
      `);

      const rowsHTML = exSets.map((s, idx) => {
        const metaChips = [];
        if (cfg.setFields.rir && s.rir != null && s.rir !== '') metaChips.push(`<span class="badge badge-teal">${s.rir} RIR</span>`);
        if (s.rpe != null && s.rpe !== '') metaChips.push(`<span class="badge badge-amber">RPE ${s.rpe}</span>`);
        if (cfg.setFields.qualityTags && Array.isArray(s.qualityTags)) s.qualityTags.forEach((tag) => metaChips.push(`<span class="badge">${esc(tag)}</span>`));
        if (cfg.setFields.commentIcon && s.comment) metaChips.push(`<span class="badge" title="${esc(s.comment)}">💬</span>`);

        const setType = s.setType || 'N';
        return `
          <div class="set-row ${s.completed ? 'completed' : ''}" data-action="edit-set" data-set-id="${s.id}" data-ex-id="${exId}">
            <div class="set-num mono type-${setType}">${setType === 'N' ? (idx + 1) : setType}</div>
            <div class="set-main">
              <div class="set-metrics mono">${esc(formatSetBrief(s, bandMap, ex))}</div>
              ${metaChips.length ? `<div class="set-meta-tags">${metaChips.join('')}</div>` : ''}
            </div>
            <div class="set-right">
              ${allPrIds.has(s.id) ? `<span class="pr-trophy" title="PR"><i data-lucide="trophy" style="width:15px;height:15px;"></i></span>` : ''}
              ${cfg.showSetCheckboxes ? `<button class="set-check ${s.completed ? 'checked' : ''}" data-action="toggle-set-complete" data-set-id="${s.id}" data-ex-id="${exId}"><i data-lucide="check" style="width:14px;height:14px;"></i></button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      cardsHTML.push(`
        <article class="exercise-card ${ssGroup ? 'superset-grouped' : ''}" id="ex-card-${exId}">
          <div class="ex-card-header">
            <div class="ex-title-block" data-action="inspect-exercise" data-ex-id="${exId}">
              <span class="cat-dot" style="background:${safeHex(cat?.color)}"></span>
              <span class="ex-name">${esc(ex.name)}</span>
              ${ssGroup ? `<span class="badge" style="color:var(--purple);">SS ${esc(ssGroup)}</span>` : ''}
            </div>
            <div class="ex-card-actions">
              ${ex.timerPreset ? `<button class="icon-btn sm" data-action="run-ex-timer" data-ex-id="${exId}" title="Active Drill Timer"><i data-lucide="timer"></i></button>` : ''}
              <button class="icon-btn sm" data-action="open-dossier-card" data-ex-id="${exId}"><i data-lucide="info"></i></button>
              <button class="icon-btn sm" data-action="open-ex-card-menu" data-ex-id="${exId}"><i data-lucide="more-horizontal"></i></button>
            </div>
          </div>
          <div class="set-list">${rowsHTML || '<div class="text-xs muted" style="padding:10px 12px;">No sets yet.</div>'}</div>
          <div class="ex-card-footer">
            <span class="text-xs muted mono">${exSets.length} sets · ${doneCount} done</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-ghost" data-action="start-rest-for-ex" data-ex-id="${exId}"><i data-lucide="coffee"></i> Rest ${ex.defaultRestSec || 60}s</button>
              <button class="btn btn-sm btn-primary" data-action="open-add-set" data-ex-id="${exId}"><i data-lucide="plus"></i> Add Set</button>
            </div>
          </div>
        </article>
      `);
    }

    listEl.innerHTML = cardsHTML.join('');
    if (quickNavEl) quickNavEl.innerHTML = navItemsHTML.join('');
    if (AppState.selectedExerciseId && groupedMap.has(AppState.selectedExerciseId)) await renderSideInspector(AppState.selectedExerciseId);
    await renderActiveWorkoutBar();
    refreshIcons();
  }

  // ==========================================================================
  // QUICK ATHLETIC / SPORT ACTIVITY MODAL (5-Second Logger for Volleyball / Jumps / Cycling)
  // ==========================================================================
  async function openQuickActivityModal() {
    const exercises = await global.DB.db.exercises.orderBy('name').toArray();
    const sportFirst = [
      ...exercises.filter((e) => e.categoryId === 'cat_sport'),
      ...exercises.filter((e) => e.categoryId !== 'cat_sport')
    ];

    openModal('Log Quick Athletic Activity', `
      <form id="quick-activity-form">
        <div class="form-group">
          <label class="form-label">Pick Existing Drill / Sport</label>
          <select name="exerciseId" id="qa-ex-select" class="select">
            <option value="__new__">+ Create New Drill On the Fly...</option>
            ${sportFirst.map((e) => `<option value="${e.id}" ${e.id === 'ex_vb_approach' ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group hidden" id="qa-new-name-wrap">
          <label class="form-label">New Activity / Drill Name</label>
          <input type="text" name="newName" class="input" placeholder="e.g. 40 Shadow Spikes, Beach Scrimmage" />
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Sets</label><input type="number" name="setsCount" class="input mono" value="1" min="1" max="30" /></div>
          <div class="form-group"><label class="form-label">Reps / Jumps</label><input type="number" name="reps" class="input mono" placeholder="e.g. 10" /></div>
          <div class="form-group"><label class="form-label">Duration (min)</label><input type="number" name="durationMin" class="input mono" placeholder="e.g. 120" /></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">RPE (1–10)</label><input type="number" step="0.5" min="1" max="10" name="rpe" class="input mono" placeholder="8" /></div>
          <div class="form-group"><label class="form-label">Measure (cm/km)</label><input type="number" step="0.5" name="customVal" class="input mono" placeholder="310" /></div>
          <div class="form-group"><label class="form-label">Unit</label><input type="text" name="customUnit" class="input mono" value="cm" /></div>
        </div>
        <div class="form-group">
          <label class="form-label">Context / Surface Note (Optional)</label>
          <input type="text" name="note" class="input" placeholder="e.g. Outdoor dirt · Barefoot · High intensity" />
        </div>
      </form>
    `, `
      <button class="btn btn-ghost" data-action="close-modal">Cancel</button>
      <button class="btn btn-primary" data-action="save-quick-activity">Save Activity</button>
    `);

    const sel = document.getElementById('qa-ex-select');
    sel?.addEventListener('change', () => {
      document.getElementById('qa-new-name-wrap')?.classList.toggle('hidden', sel.value !== '__new__');
    });
  }

  async function saveQuickActivityFromModal() {
    const form = document.getElementById('quick-activity-form');
    if (!form) return;
    const fd = new FormData(form);
    let exId = fd.get('exerciseId');
    let exName = '';

    const numOrNull = (k) => (fd.get(k) === null || fd.get(k) === '' ? null : Number(fd.get(k)));
    const setsCount = Math.max(1, Number(fd.get('setsCount')) || 1);
    const reps = numOrNull('reps');
    const durationMin = numOrNull('durationMin');
    const rpe = numOrNull('rpe');
    const customVal = numOrNull('customVal');
    const customUnit = (fd.get('customUnit') || 'cm').trim();
    const note = (fd.get('note') || '').trim();

    if (exId === '__new__') {
      exName = (fd.get('newName') || '').trim();
      if (!exName) { toast('Enter a drill/activity name'); return; }
      exId = global.DB.uid('ex');
      await global.DB.db.exercises.put({
        id: exId, name: exName, categoryId: 'cat_sport', isFavorite: false,
        weightIncrement: 2.5, defaultRestSec: 60, unilateralMode: 'bilateral', linkGroupId: null,
        tracking: {
          weight: false, reps: reps !== null, band: false, distance: false, time: false,
          durationMin: durationMin !== null, hold: false, breaths: false, rir: false,
          rpe: rpe !== null, custom: customVal !== null
        },
        customUnit, timerPreset: null, primaryMuscles: [], secondaryMuscles: [],
        dossier: { target: '', setup: '', execution: '', why: '', whyNot: '', mistake: '' },
        media: null, lastUsed: AppState.currentDate
      });
    } else {
      const ex = await global.DB.db.exercises.get(exId);
      exName = ex ? ex.name : exId;
      if (ex) {
        ex.lastUsed = AppState.currentDate;
        if (customVal !== null && customUnit) ex.customUnit = customUnit;
        await global.DB.db.exercises.put(ex);
      }
    }

    const sessId = global.DB.uid('act');
    const now = Date.now();
    const durSec = durationMin ? durationMin * 60 : 0;

    await global.DB.db.sessions.put({
      id: sessId,
      kind: 'activity',
      date: AppState.currentDate,
      name: exName,
      startedAt: durSec ? now - durSec * 1000 : now,
      endedAt: now,
      durationSec: durSec,
      rpe,
      note
    });

    const existingCount = (await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray()).length;
    for (let i = 0; i < setsCount; i++) {
      await global.DB.db.sets.put({
        id: global.DB.uid('set'),
        date: AppState.currentDate,
        sessionId: sessId,
        exerciseId: exId,
        sortOrder: existingCount + i + 1,
        setType: 'N', side: null,
        weight: null, reps, bandId: null, distance: null, timeSec: null,
        durationMin: i === 0 ? durationMin : null,
        holdSec: null, breaths: null, rir: null, rpe,
        customVal, qualityTags: [], comment: i === 0 ? note : '', completed: true
      });
    }

    await global.DB.touchModified();
    closeModal();
    await renderDailyLog();
    toast(`Saved activity: ${exName}`);
  }

  async function renderSideInspector(exId) {
    AppState.selectedExerciseId = exId;
    const panel = document.getElementById('log-side-inspector');
    if (!panel) return;
    const [ex, sets, bands] = await Promise.all([
      global.DB.db.exercises.get(exId),
      global.DB.db.sets.where('exerciseId').equals(exId).toArray(),
      global.DB.db.bands.toArray()
    ]);
    if (!ex) return;
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
    const recentDates = [...new Set(sets.map((s) => s.date))].sort().reverse().slice(0, 5);
    const mediaHTML = await buildMediaBlockHTML(ex);
    panel.innerHTML = `
      <div class="card-header"><strong style="font-size:15px;">${esc(ex.name)}</strong><button class="btn btn-sm btn-secondary" data-action="open-exercise-editor" data-ex-id="${ex.id}">Edit</button></div>
      ${mediaHTML}
      ${ex.dossier?.target ? `<div class="badge badge-teal" style="margin-bottom:8px;">${esc(ex.dossier.target)}</div>` : ''}
      ${ex.dossier?.execution ? `<p class="text-sm" style="margin:6px 0;"><strong>Execution:</strong> ${esc(ex.dossier.execution)}</p>` : ''}
      ${ex.dossier?.mistake ? `<p class="text-xs" style="color:var(--amber);margin:6px 0;"><strong>Avoid:</strong> ${esc(ex.dossier.mistake)}</p>` : ''}
      <h4 class="form-label" style="margin-top:14px;">RECENT HISTORY</h4>
      ${recentDates.length ? recentDates.map((d) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);"><div class="text-xs mono muted">${d}</div><div class="text-sm mono">${sets.filter((s) => s.date === d).map((s) => formatSetBrief(s, bandMap, ex)).join(' · ')}</div></div>`).join('') : '<p class="text-xs muted">No history yet.</p>'}
    `;
    refreshIcons();
  }

  function formatSetBrief(s, bandMap = {}, ex = null) {
    const bits = [];
    if (s.side) bits.push(s.side);
    if (s.weight != null && s.weight !== '') bits.push(`${s.weight}kg`);
    if (s.bandId && bandMap[s.bandId]) bits.push(bandMap[s.bandId].name.split(' ')[0]);
    if (s.reps != null && s.reps !== '') bits.push(`×${s.reps}`);
    if (s.durationMin) bits.push(`${s.durationMin}m`);
    if (s.holdSec) bits.push(`${s.holdSec}s`);
    if (s.breaths) bits.push(`${s.breaths}br`);
    if (s.distance) bits.push(`${s.distance}m`);
    if (s.timeSec) bits.push(`${global.TimerEngine.formatSec(s.timeSec)}`);
    if (s.customVal != null && s.customVal !== '') bits.push(`${s.customVal}${ex?.customUnit || ''}`);
    return bits.join(' ') || '1 set';
  }

  async function buildMediaBlockHTML(ex) {
    if (!ex?.media?.type) return '';
    if (ex.media.type === 'youtube') {
      const ytId = extractYouTubeId(ex.media.value);
      if (!ytId) return '';
      if (!navigator.onLine) return `<div class="card" style="padding:8px 10px;margin-bottom:10px;"><span class="text-xs muted">YouTube demo saved (connect to stream).</span></div>`;
      return `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;margin-bottom:12px;background:#000;"><iframe src="https://www.youtube-nocookie.com/embed/${ytId}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen loading="lazy"></iframe></div>`;
    }
    if (ex.media.type === 'url' && ex.media.value) {
      const cleanUrl = safeMediaUrl(ex.media.value);
      if (!cleanUrl) return '';
      return /\.(mp4|webm|mov)(\?|$)/i.test(cleanUrl)
        ? `<video src="${esc(cleanUrl)}" controls playsinline style="width:100%;max-height:240px;border-radius:10px;margin-bottom:12px;background:#000;"></video>`
        : `<img src="${esc(cleanUrl)}" alt="${esc(ex.name)}" style="width:100%;max-height:240px;object-fit:contain;border-radius:10px;margin-bottom:12px;background:#0B1220;" />`;
    }
    if (ex.media.type === 'blob' && ex.media.blobId) {
      const rec = await global.DB.db.mediaBlobs.get(ex.media.blobId);
      if (!rec?.dataUrl) return '';
      return rec.mime?.startsWith('video/')
        ? `<video src="${rec.dataUrl}" controls playsinline style="width:100%;max-height:240px;border-radius:10px;margin-bottom:12px;background:#000;"></video>`
        : `<img src="${rec.dataUrl}" alt="${esc(ex.name)}" style="width:100%;max-height:240px;object-fit:contain;border-radius:10px;margin-bottom:12px;background:#0B1220;" />`;
    }
    return '';
  }

  // ==========================================================================
  // SET EDITOR, DOSSIER & EXERCISE EDITOR (Supporting durationMin, rpe, custom)
  // ==========================================================================
  async function openSetModal(exId, setId = null) {
    const [ex, bands, qTags, allExSets] = await Promise.all([
      global.DB.db.exercises.get(exId),
      global.DB.db.bands.orderBy('sortOrder').toArray(),
      global.DB.db.qualityTags.orderBy('sortOrder').toArray(),
      global.DB.db.sets.where('exerciseId').equals(exId).toArray()
    ]);
    if (!ex) return;
    const existing = setId ? allExSets.find((s) => s.id === setId) : null;
    const sortedHist = [...allExSets].sort((a, b) => (b.date.localeCompare(a.date) || (b.sortOrder - a.sortOrder)));
    const prevSet = existing || sortedHist[0] || {};
    const t = ex.tracking || { weight: true, reps: true };
    const selectedTags = new Set(existing?.qualityTags || []);

    openModal(`${setId ? 'Edit' : 'Log'} Set · ${ex.name}`, `
      <form id="set-editor-form" data-ex-id="${ex.id}" data-set-id="${setId || ''}">
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Set Type</label>
            <select name="setType" class="select">
              <option value="N" ${(existing?.setType || 'N') === 'N' ? 'selected' : ''}>Normal</option>
              <option value="W" ${existing?.setType === 'W' ? 'selected' : ''}>Warm-up (W)</option>
              <option value="D" ${existing?.setType === 'D' ? 'selected' : ''}>Drop Set (D)</option>
              <option value="F" ${existing?.setType === 'F' ? 'selected' : ''}>Failure (F)</option>
            </select>
          </div>
          ${ex.unilateralMode === 'split_lr' ? `
            <div class="form-group"><label class="form-label">Side</label>
              <select name="side" class="select">
                <option value="R" ${(existing?.side || prevSet.side || 'R') === 'R' ? 'selected' : ''}>Right (R)</option>
                <option value="L" ${(existing?.side || prevSet.side) === 'L' ? 'selected' : ''}>Left (L)</option>
              </select>
            </div>
          ` : `<div class="form-group"><label class="form-label">RIR</label><input type="number" step="0.5" min="0" max="10" name="rir" class="input mono" value="${existing?.rir ?? prevSet.rir ?? ''}" /></div>`}
        </div>
        <div class="form-grid-2">
          ${t.weight ? `<div class="form-group"><label class="form-label">Weight (${AppState.uiConfig.weightUnit})</label><input type="number" step="0.25" name="weight" class="input mono" value="${existing?.weight ?? prevSet.weight ?? ''}" /></div>` : ''}
          ${t.band ? `<div class="form-group"><label class="form-label">Band</label><select name="bandId" class="select"><option value="">None</option>${bands.map((b) => `<option value="${b.id}" ${(existing?.bandId ?? prevSet.bandId) === b.id ? 'selected' : ''}>${esc(b.name)} (~${b.kgEstimate}kg)</option>`).join('')}</select></div>` : ''}
          ${t.reps ? `<div class="form-group"><label class="form-label">Reps</label><input type="number" step="1" name="reps" class="input mono" value="${existing?.reps ?? prevSet.reps ?? ''}" /></div>` : ''}
          ${t.durationMin ? `<div class="form-group"><label class="form-label">Duration (min)</label><input type="number" step="1" name="durationMin" class="input mono" value="${existing?.durationMin ?? prevSet.durationMin ?? ''}" /></div>` : ''}
          ${t.hold ? `<div class="form-group"><label class="form-label">Hold (sec)</label><input type="number" step="1" name="holdSec" class="input mono" value="${existing?.holdSec ?? prevSet.holdSec ?? ''}" /></div>` : ''}
          ${t.breaths ? `<div class="form-group"><label class="form-label">Breaths</label><input type="number" step="1" name="breaths" class="input mono" value="${existing?.breaths ?? prevSet.breaths ?? 5}" /></div>` : ''}
          ${t.distance ? `<div class="form-group"><label class="form-label">Distance (${AppState.uiConfig.distanceUnit})</label><input type="number" step="1" name="distance" class="input mono" value="${existing?.distance ?? prevSet.distance ?? ''}" /></div>` : ''}
          ${t.time ? `<div class="form-group"><label class="form-label">Time (sec)</label><input type="number" step="1" name="timeSec" class="input mono" value="${existing?.timeSec ?? prevSet.timeSec ?? ''}" /></div>` : ''}
          ${t.custom ? `<div class="form-group"><label class="form-label">Measure (${esc(ex.customUnit || 'cm')})</label><input type="number" step="0.5" name="customVal" class="input mono" value="${existing?.customVal ?? prevSet.customVal ?? ''}" /></div>` : ''}
          ${t.rpe ? `<div class="form-group"><label class="form-label">RPE (1–10)</label><input type="number" step="0.5" min="1" max="10" name="rpe" class="input mono" value="${existing?.rpe ?? prevSet.rpe ?? ''}" /></div>` : ''}
        </div>
        <div class="form-group">
          <label class="form-label">Quality Tags</label>
          <div style="display:flex;flex-wrap:wrap;gap:6px;" id="set-qtags-wrap">
            ${qTags.map((qt) => `<button type="button" class="chip ${selectedTags.has(qt.label) ? 'active' : ''}" data-action="toggle-modal-chip" data-tag="${esc(qt.label)}">${esc(qt.label)}</button>`).join('')}
          </div>
        </div>
        <div class="form-group"><label class="form-label">Comment</label><input type="text" name="comment" class="input" value="${esc(existing?.comment || '')}" /></div>
      </form>
    `, `
      ${setId ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-set" data-set-id="${setId}">Delete</button>` : ''}
      <button class="btn btn-ghost" data-action="close-modal">Cancel</button>
      <button class="btn btn-primary" data-action="save-set-form">${setId ? 'Update' : 'Save'}</button>
    `);
  }

  async function saveSetFromModal() {
    const form = document.getElementById('set-editor-form');
    if (!form) return;
    const exId = form.getAttribute('data-ex-id');
    const setId = form.getAttribute('data-set-id');
    const fd = new FormData(form);
    const numOrNull = (k) => (fd.get(k) === null || fd.get(k) === '' ? null : Number(fd.get(k)));
    const qTags = [...document.querySelectorAll('#set-qtags-wrap .chip.active')].map((c) => c.getAttribute('data-tag'));
    const existing = setId ? await global.DB.db.sets.get(setId) : null;
    const todaySets = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();

    await global.DB.db.sets.put({
      id: setId || global.DB.uid('set'),
      date: AppState.currentDate,
      sessionId: existing?.sessionId || (AppState.activeWorkout.running ? AppState.activeWorkout.sessionId : null),
      exerciseId: exId,
      sortOrder: existing ? existing.sortOrder : (todaySets.length + 1),
      setType: fd.get('setType') || 'N', side: fd.get('side') || null,
      weight: numOrNull('weight'), reps: numOrNull('reps'), bandId: fd.get('bandId') || null,
      distance: numOrNull('distance'), timeSec: numOrNull('timeSec'), durationMin: numOrNull('durationMin'),
      holdSec: numOrNull('holdSec'), breaths: numOrNull('breaths'), rir: numOrNull('rir'),
      rpe: numOrNull('rpe'), customVal: numOrNull('customVal'),
      qualityTags: qTags, comment: (fd.get('comment') || '').trim(),
      completed: existing ? existing.completed : true
    });
    await global.DB.db.exercises.update(exId, { lastUsed: AppState.currentDate });
    const workout = await getOrCreateWorkoutMeta(AppState.currentDate);
    if (!workout.exerciseOrder.includes(exId)) { workout.exerciseOrder.push(exId); await global.DB.db.workouts.put(workout); }
    await global.DB.touchModified();
    closeModal();
    await renderDailyLog();
  }

  async function openDossierModal(exId) {
    const [ex, eqList] = await Promise.all([
      global.DB.db.exercises.get(exId),
      global.DB.db.equipment.toArray()
    ]);
    if (!ex) return;
    const eqMap = Object.fromEntries(eqList.map((q) => [q.id, q]));
    const mediaHTML = await buildMediaBlockHTML(ex);
    const d = ex.dossier || {};
    const muscles = [
      ...(ex.primaryMuscles || []).map((m) => `<span class="badge badge-teal">${esc(global.AnatomyAtlas.STRUCT_MAP[m]?.name || m)}</span>`),
      ...(ex.secondaryMuscles || []).map((m) => `<span class="badge">${esc(global.AnatomyAtlas.STRUCT_MAP[m]?.name || m)}</span>`)
    ].join(' ');
    const eqBadges = (ex.equipmentIds || []).map((id) => eqMap[id] ? `<span class="badge badge-purple">⚙️ ${esc(eqMap[id].name)}</span>` : '').filter(Boolean).join(' ');
    openModal(ex.name, `
      ${mediaHTML}
      ${d.target ? `<div class="badge badge-teal" style="margin-bottom:10px;">${esc(d.target)}</div>` : ''}
      ${eqBadges ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">${eqBadges}</div>` : ''}
      ${muscles ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px;">${muscles}</div>` : ''}
      ${d.setup ? `<div class="form-group"><div class="form-label">SETUP</div><div>${esc(d.setup)}</div></div>` : ''}
      ${d.execution ? `<div class="form-group"><div class="form-label">EXECUTION</div><div>${esc(d.execution)}</div></div>` : ''}
      ${d.why ? `<div class="form-group"><div class="form-label" style="color:var(--success);">WHY</div><div>${esc(d.why)}</div></div>` : ''}
      ${d.whyNot ? `<div class="form-group"><div class="form-label" style="color:var(--danger);">WHY NOT</div><div>${esc(d.whyNot)}</div></div>` : ''}
      ${d.mistake ? `<div class="form-group"><div class="form-label" style="color:var(--amber);">COMMON MISTAKE</div><div>${esc(d.mistake)}</div></div>` : ''}
      ${(!d.setup && !d.execution && !d.why && !mediaHTML) ? `<p class="muted text-sm">No notes or demo media attached yet.</p>` : ''}
    `, `
      ${ex.timerPreset ? `<button class="btn btn-secondary" data-action="run-ex-timer" data-ex-id="${ex.id}"><i data-lucide="play"></i> Active Timer</button>` : ''}
      <button class="btn btn-primary" data-action="open-exercise-editor" data-ex-id="${ex.id}"><i data-lucide="pencil"></i> Edit Exercise</button>
    `);
  }

  async function openExerciseEditorModal(exId = null) {
    const [ex, categories, eqList] = await Promise.all([
      exId ? global.DB.db.exercises.get(exId) : Promise.resolve(null),
      global.DB.db.categories.orderBy('sortOrder').toArray(),
      global.DB.db.equipment.orderBy('sortOrder').toArray()
    ]);
    const e = ex || {
      id: '', name: '', categoryId: categories[0]?.id || '', isFavorite: false,
      weightIncrement: 2.5, defaultRestSec: 60, unilateralMode: 'bilateral', customUnit: 'cm',
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: true, rpe: false, custom: false },
      timerPreset: null, primaryMuscles: [], secondaryMuscles: [],
      dossier: { target: '', setup: '', execution: '', why: '', whyNot: '', mistake: '' }, media: null
    };
    const t = e.tracking || {}, d = e.dossier || {}, tp = e.timerPreset || { mode: '', label: '', cycles: 1, phases: [] };

    const trackList = [
      ['weight', 'Weight'], ['reps', 'Reps'], ['band', 'Band'], ['distance', 'Distance'],
      ['time', 'Time (s)'], ['durationMin', 'Duration (min)'], ['hold', 'Hold (s)'],
      ['breaths', 'Breaths'], ['rir', 'RIR'], ['rpe', 'RPE'], ['custom', 'Custom Measure']
    ];

    openModal(exId ? 'Edit Exercise' : 'New Exercise', `
      ${!exId ? `<div class="card" style="padding:10px;margin-bottom:14px;background:var(--bg-input);"><div class="form-label">ONLINE EXERCISE FETCHER</div><div style="display:flex;gap:6px;"><input type="text" id="online-ex-query" class="input" placeholder="Search Wger (e.g. Squat)..." /><button type="button" class="btn btn-secondary" data-action="search-online-exercise">Fetch</button></div><div id="online-ex-results" style="margin-top:8px;"></div></div>` : ''}
      <form id="exercise-editor-form" data-ex-id="${e.id || ''}">
        <div class="form-group"><label class="form-label">Exercise Name</label><input type="text" name="name" id="ex-ed-name" class="input" value="${esc(e.name)}" required /></div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Category</label><select name="categoryId" class="select">${categories.map((c) => `<option value="${c.id}" ${e.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Side Mode</label><select name="unilateralMode" class="select"><option value="bilateral" ${e.unilateralMode === 'bilateral' ? 'selected' : ''}>Bilateral</option><option value="split_lr" ${e.unilateralMode === 'split_lr' ? 'selected' : ''}>Single-Card L/R Split</option><option value="linked" ${e.unilateralMode === 'linked' ? 'selected' : ''}>Linked Separate Side</option></select></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Rest (sec)</label><input type="number" name="defaultRestSec" class="input mono" value="${e.defaultRestSec ?? 60}" /></div>
          <div class="form-group"><label class="form-label">Increment</label><input type="number" step="0.25" name="weightIncrement" class="input mono" value="${e.weightIncrement ?? 2.5}" /></div>
          <div class="form-group"><label class="form-label">Custom Unit</label><input type="text" name="customUnit" class="input mono" value="${esc(e.customUnit || 'cm')}" placeholder="cm / km" /></div>
        </div>
        <div class="form-group"><label class="form-label">Tracking Fields</label><div style="display:flex;flex-wrap:wrap;gap:6px;">${trackList.map(([k, lbl]) => `<label class="chip ${t[k] ? 'active' : ''}" style="cursor:pointer;"><input type="checkbox" name="track_${k}" ${t[k] ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${lbl}</label>`).join('')}</div></div>
        <div class="form-group"><label class="form-label">Linked Equipment (Custom Gear)</label><div style="display:flex;flex-wrap:wrap;gap:6px;" id="ex-ed-eq-wrap">${eqList.length ? eqList.map((q) => { const sel = (e.equipmentIds || []).includes(q.id); return `<label class="chip ${sel ? 'active' : ''}" style="cursor:pointer;"><input type="checkbox" name="eq_id" value="${q.id}" ${sel ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${esc(q.name)}</label>`; }).join('') : '<span class="text-xs muted">Add equipment in Settings first.</span>'}</div></div>
        <div class="form-group"><label class="form-label">Demo Media (Optional)</label><div class="form-grid-2"><select name="mediaType" id="ex-ed-media-type" class="select"><option value="" ${!e.media ? 'selected' : ''}>None</option><option value="youtube" ${e.media?.type === 'youtube' ? 'selected' : ''}>YouTube URL</option><option value="url" ${e.media?.type === 'url' ? 'selected' : ''}>Direct Image/GIF/MP4 URL</option><option value="blob" ${e.media?.type === 'blob' ? 'selected' : ''}>Offline Local File</option></select><input type="text" name="mediaValue" id="ex-ed-media-val" class="input" value="${esc(e.media?.value || '')}" placeholder="URL..." /></div><input type="file" id="ex-ed-media-file" accept="image/*,video/*" class="input" style="margin-top:6px;padding:6px;" /></div>
        <div class="form-group"><label class="form-label">Anatomical Atlas IDs</label><div class="form-grid-2"><input type="text" name="primaryMuscles" class="input mono text-xs" value="${esc((e.primaryMuscles || []).join(', '))}" placeholder="Primary" /><input type="text" name="secondaryMuscles" class="input mono text-xs" value="${esc((e.secondaryMuscles || []).join(', '))}" placeholder="Secondary" /></div></div>
        <div class="form-group"><label class="form-label">Active Timer Preset</label><div class="form-grid-3"><select name="timerMode" class="select"><option value="" ${!tp.mode ? 'selected' : ''}>None</option><option value="hold" ${tp.mode === 'hold' ? 'selected' : ''}>Hold</option><option value="interval" ${tp.mode === 'interval' ? 'selected' : ''}>Interval</option><option value="breathing" ${tp.mode === 'breathing' ? 'selected' : ''}>Breathing</option><option value="tempo" ${tp.mode === 'tempo' ? 'selected' : ''}>Tempo</option></select><input type="text" name="timerLabel" class="input" value="${esc(tp.label || '')}" placeholder="Label" /><input type="number" name="timerCycles" class="input mono" value="${tp.cycles || 1}" /></div><input type="text" name="timerPhases" class="input mono text-xs" style="margin-top:6px;" value="${esc((tp.phases || []).map((p) => `${p.name}:${p.sec}`).join(', '))}" placeholder="Phases: Hold:45" /></div>
        <div class="form-group"><label class="form-label">Dossier Notes</label><input type="text" name="target" class="input" style="margin-bottom:6px;" value="${esc(d.target || '')}" placeholder="Target" /><textarea name="setup" class="textarea" style="min-height:48px;margin-bottom:6px;" placeholder="Setup">${esc(d.setup || '')}</textarea><textarea name="execution" class="textarea" style="min-height:54px;margin-bottom:6px;" placeholder="Execution">${esc(d.execution || '')}</textarea><input type="text" name="why" class="input" style="margin-bottom:6px;" value="${esc(d.why || '')}" placeholder="Why" /><input type="text" name="whyNot" class="input" style="margin-bottom:6px;" value="${esc(d.whyNot || '')}" placeholder="Why Not" /><input type="text" name="mistake" class="input" value="${esc(d.mistake || '')}" placeholder="Mistake" /></div>
      </form>
    `, `${exId ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-exercise" data-ex-id="${exId}">Delete</button>` : ''}<button class="btn btn-ghost" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="save-exercise-form">Save</button>`);
  }

  async function saveExerciseFromModal() {
    const form = document.getElementById('exercise-editor-form');
    if (!form) return;
    const fd = new FormData(form);
    const name = (fd.get('name') || '').trim();
    if (!name) { toast('Exercise name required'); return; }
    const exId = form.getAttribute('data-ex-id') || global.DB.uid('ex');
    const existing = await global.DB.db.exercises.get(exId);
    const tracking = {};
    for (const k of ['weight', 'reps', 'band', 'distance', 'time', 'durationMin', 'hold', 'breaths', 'rir', 'rpe', 'custom']) {
      tracking[k] = fd.get(`track_${k}`) === 'on';
    }

    let timerPreset = null;
    if (fd.get('timerMode')) {
      const phases = (fd.get('timerPhases') || '').split(',').map((s) => s.trim()).filter(Boolean).map((item, idx) => {
        const [pName, pSec] = item.split(':');
        return { name: (pName || `Phase ${idx + 1}`).trim(), sec: Math.max(1, Number(pSec) || 5), tone: idx % 2 === 0 ? 'teal' : 'info' };
      });
      if (phases.length) timerPreset = { mode: fd.get('timerMode'), label: (fd.get('timerLabel') || fd.get('timerMode')).trim(), cycles: Math.max(1, Number(fd.get('timerCycles')) || 1), phases };
    }

    let media = existing?.media || null;
    const fileInput = document.getElementById('ex-ed-media-file');
    if (fileInput?.files?.[0]) {
      const file = fileInput.files[0];
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const blobId = existing?.media?.blobId || global.DB.uid('med');
      await global.DB.db.mediaBlobs.put({ id: blobId, exerciseId: exId, mime: file.type, dataUrl });
      media = { type: 'blob', blobId, value: file.name };
    } else if (!fd.get('mediaType')) media = null;
    else if (fd.get('mediaType') !== 'blob') media = fd.get('mediaValue')?.trim() ? { type: fd.get('mediaType'), value: fd.get('mediaValue').trim() } : null;

    const parseList = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);
    const equipmentIds = fd.getAll('eq_id').filter(Boolean);
    await global.DB.db.exercises.put({
      createdAt: existing?.createdAt || Date.now(),
      ...(existing || {}), id: exId, name, categoryId: fd.get('categoryId'),
      equipmentIds,
      unilateralMode: fd.get('unilateralMode') || 'bilateral',
      defaultRestSec: Number(fd.get('defaultRestSec')) || 60,
      weightIncrement: Number(fd.get('weightIncrement')) || 2.5,
      customUnit: (fd.get('customUnit') || 'cm').trim(),
      tracking, timerPreset, primaryMuscles: parseList(fd.get('primaryMuscles')), secondaryMuscles: parseList(fd.get('secondaryMuscles')),
      dossier: { target: (fd.get('target') || '').trim(), setup: (fd.get('setup') || '').trim(), execution: (fd.get('execution') || '').trim(), why: (fd.get('why') || '').trim(), whyNot: (fd.get('whyNot') || '').trim(), mistake: (fd.get('mistake') || '').trim() },
      media
    });
    await global.DB.touchModified();
    closeModal();
    toast('Exercise saved');
    if (AppState.view === 'log') await renderDailyLog();
    else if (AppState.view === 'routines') await renderRoutinesView();
    else if (AppState.view === 'atlas') await global.AnatomyAtlas.renderStage();
  }

  // ==========================================================================
  // VIEW 2: 2-LEVEL FITNOTES ROUTINES
  // ==========================================================================
  async function renderRoutinesView() {
    const sub = AppState.subtabs.routines;
    document.querySelectorAll('#view-routines .subtab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-subtab') === sub));
    const vp = document.getElementById('routines-viewport');

    if (sub === 'routines-list') {
      const [programs, exercises, bands] = await Promise.all([
        global.DB.db.routines.orderBy('sortOrder').toArray(),
        global.DB.db.exercises.toArray(),
        global.DB.db.bands.toArray()
      ]);
      const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
      const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
      const activeProg = programs.find((p) => p.id === AppState.selectedProgramId) || programs[0] || null;
      if (activeProg) AppState.selectedProgramId = activeProg.id;

      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${programs.map((p) => `<button class="chip ${activeProg?.id === p.id ? 'active' : ''}" data-action="select-program" data-prog-id="${p.id}">${esc(p.name)} (${(p.days || []).length})</button>`).join('')}
          </div>
          <button class="btn btn-sm btn-primary" data-action="open-program-editor"><i data-lucide="plus"></i> New Routine</button>
        </div>

        ${activeProg ? `
          <div class="card" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:rgba(20,184,166,0.06);">
            <div><strong style="font-size:15px;">${esc(activeProg.name)}</strong><div class="text-xs muted">${(activeProg.days || []).length} workout days</div></div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-primary" data-action="open-day-editor" data-prog-id="${activeProg.id}"><i data-lucide="plus"></i> Add Day</button>
              <button class="icon-btn sm" data-action="open-program-editor" data-prog-id="${activeProg.id}"><i data-lucide="pencil"></i></button>
            </div>
          </div>

          ${(activeProg.days || []).map((day, dIdx) => `
            <div class="card">
              <div class="card-header" style="flex-wrap:wrap;">
                <div>${day.dayHint ? `<span class="badge badge-teal">${esc(day.dayHint)}</span>` : ''}<strong style="margin-left:${day.dayHint ? '6px' : '0'};">${esc(day.name)}</strong></div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                  <button class="btn btn-sm btn-primary" data-action="start-routine-day" data-prog-id="${activeProg.id}" data-day-id="${day.id}"><i data-lucide="play"></i> Start</button>
                  <button class="btn btn-sm btn-secondary" data-action="open-add-ex-to-day" data-prog-id="${activeProg.id}" data-day-id="${day.id}">+ Exercise</button>
                  <button class="icon-btn xs" data-action="move-routine-day" data-prog-id="${activeProg.id}" data-day-idx="${dIdx}" data-dir="-1"><i data-lucide="arrow-up"></i></button>
                  <button class="icon-btn xs" data-action="move-routine-day" data-prog-id="${activeProg.id}" data-day-idx="${dIdx}" data-dir="1"><i data-lucide="arrow-down"></i></button>
                  <button class="icon-btn xs" data-action="open-day-editor" data-prog-id="${activeProg.id}" data-day-id="${day.id}"><i data-lucide="pencil"></i></button>
                </div>
              </div>
              ${(day.items || []).length ? (day.items || []).map((it, iIdx) => {
                const ex = exMap[it.exerciseId];
                if (!ex) return '';
                const modeBadge = it.mode === 'predefined' ? `Predefined (${(it.presetSets || []).length} sets)` : (it.mode === 'on_the_fly' ? 'On the Fly' : 'Copy Previous');
                const previewStr = it.mode === 'predefined' && (it.presetSets || []).length ? ' · ' + it.presetSets.slice(0, 3).map((ps) => formatSetBrief(ps, bandMap, ex)).join(', ') : '';
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.08);">
                    <div style="min-width:0;flex:1;cursor:pointer;" data-action="open-day-item-config" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}">
                      <div class="text-sm"><strong>${esc(ex.name)}</strong></div>
                      <div class="text-xs muted mono">${modeBadge}${esc(previewStr)}</div>
                    </div>
                    <div style="display:flex;gap:2px;flex-shrink:0;">
                      <button class="icon-btn xs" data-action="move-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}" data-dir="-1"><i data-lucide="chevron-up"></i></button>
                      <button class="icon-btn xs" data-action="move-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}" data-dir="1"><i data-lucide="chevron-down"></i></button>
                      <button class="icon-btn xs" data-action="open-day-item-config" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}"><i data-lucide="sliders-horizontal"></i></button>
                      <button class="icon-btn xs danger" data-action="remove-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}"><i data-lucide="x"></i></button>
                    </div>
                  </div>
                `;
              }).join('') : '<p class="text-xs muted" style="margin:4px 0 0;">No exercises yet. Tap + Exercise.</p>'}
            </div>
          `).join('')}
        ` : '<div class="empty-state"><p>Create your first Routine above.</p></div>'}
      `;
    } else if (sub === 'exercises-db') {
      const [allEx, categories, eqList] = await Promise.all([
        global.DB.db.exercises.toArray(),
        global.DB.db.categories.orderBy('sortOrder').toArray(),
        global.DB.db.equipment.toArray()
      ]);
      const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
      const eqMap = Object.fromEntries(eqList.map((q) => [q.id, q]));
      const structMap = global.AnatomyAtlas ? global.AnatomyAtlas.STRUCT_MAP : {};

      let filtered = allEx.filter((ex) => !AppState.exDbCategory || ex.categoryId === AppState.exDbCategory);
      const sortMode = AppState.exDbSort || 'name';
      filtered.sort((a, b) => {
        if (sortMode === 'category') {
          const ca = (catMap[a.categoryId]?.name || '').localeCompare(catMap[b.categoryId]?.name || '');
          return ca !== 0 ? ca : a.name.localeCompare(b.name);
        }
        if (sortMode === 'recent') return (b.lastUsed || '').localeCompare(a.lastUsed || '') || a.name.localeCompare(b.name);
        if (sortMode === 'newest') return (b.createdAt || 0) - (a.createdAt || 0) || a.name.localeCompare(b.name);
        if (sortMode === 'favorites') return (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0) || a.name.localeCompare(b.name);
        return a.name.localeCompare(b.name);
      });

      const qLower = (AppState.exDbSearch || '').toLowerCase();

      vp.innerHTML = `
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <div class="search-box"><i data-lucide="search"></i><input type="text" id="ex-db-search" value="${esc(AppState.exDbSearch || '')}" placeholder="Search name, category, or muscle (e.g. achilles, cuff)..." /></div>
          <button class="btn btn-primary" data-action="open-exercise-editor"><i data-lucide="plus"></i> New</button>
        </div>
        <div class="ex-filter-bar">
          <select id="ex-db-cat-filter" class="select">
            <option value="">All Categories (${allEx.length})</option>
            ${categories.map((c) => `<option value="${c.id}" ${AppState.exDbCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <select id="ex-db-sort-select" class="select">
            <option value="name" ${sortMode === 'name' ? 'selected' : ''}>Sort: Name (A–Z)</option>
            <option value="category" ${sortMode === 'category' ? 'selected' : ''}>Sort: Category</option>
            <option value="recent" ${sortMode === 'recent' ? 'selected' : ''}>Sort: Recently Used</option>
            <option value="newest" ${sortMode === 'newest' ? 'selected' : ''}>Sort: Newest Created</option>
            <option value="favorites" ${sortMode === 'favorites' ? 'selected' : ''}>Sort: Favorites First</option>
          </select>
        </div>
        <div>
          ${filtered.map((ex) => {
            const cat = catMap[ex.categoryId];
            const muscleNames = [...(ex.primaryMuscles || []), ...(ex.secondaryMuscles || [])]
              .map((m) => (structMap[m]?.name || m)).join(' ');
            const eqNames = (ex.equipmentIds || []).map((id) => eqMap[id]?.name || '').join(' ');
            const searchBlob = `${ex.name} ${cat ? cat.name : ''} ${muscleNames} ${eqNames}`.toLowerCase();
            const isHidden = qLower && !searchBlob.includes(qLower);
            return `
              <div class="card ex-db-item ${isHidden ? 'hidden' : ''}" data-search="${esc(searchBlob)}" style="padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="min-width:0;flex:1;cursor:pointer;" data-action="open-dossier-card" data-ex-id="${ex.id}">
                  <div style="display:flex;align-items:center;gap:6px;"><span class="cat-dot" style="background:${safeHex(cat?.color)}"></span><strong>${esc(ex.name)}</strong>${ex.isFavorite ? '<span style="color:var(--amber);">★</span>' : ''}</div>
                  <div class="text-xs muted">${esc(cat ? cat.name : '')} · Rest ${ex.defaultRestSec || 15}s ${ex.lastUsed ? `· Last: ${ex.lastUsed}` : ''}</div>
                </div>
                <div style="display:flex;gap:4px;">
                  <button class="icon-btn sm" data-action="toggle-ex-fav" data-ex-id="${ex.id}"><i data-lucide="star"></i></button>
                  <button class="btn btn-sm btn-secondary" data-action="quick-add-to-log" data-ex-id="${ex.id}">+ Log</button>
                  <button class="icon-btn sm" data-action="open-exercise-editor" data-ex-id="${ex.id}"><i data-lucide="pencil"></i></button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (sub === 'categories-db') {
      const categories = await global.DB.db.categories.orderBy('sortOrder').toArray();
      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="margin:0;">Categories</h3><button class="btn btn-sm btn-primary" data-action="open-category-editor"><i data-lucide="plus"></i> New Category</button></div>
        ${categories.map((c) => `<div class="card" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;"><div style="display:flex;align-items:center;gap:10px;"><span class="cat-dot" style="width:14px;height:14px;background:${c.color}"></span><strong>${esc(c.name)}</strong></div><div style="display:flex;gap:4px;"><button class="icon-btn sm" data-action="open-category-editor" data-cat-id="${c.id}"><i data-lucide="pencil"></i></button><button class="icon-btn sm danger" data-action="delete-category" data-cat-id="${c.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('')}
      `;
    } else if (sub === 'phases-db') {
      const [phases, protocols] = await Promise.all([global.DB.db.phases.orderBy('sortOrder').toArray(), global.DB.db.matchProtocols.toArray()]);
      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="margin:0;">Training Phases & Milestones</h3><button class="btn btn-sm btn-primary" data-action="open-phase-editor"><i data-lucide="plus"></i> Add Phase</button></div>
        ${phases.map((p) => `<div class="card" style="${p.active ? 'border-color:var(--accent);' : ''}"><div class="card-header"><div><span class="badge ${p.active ? 'badge-teal' : ''}">${esc(p.months)}</span><strong style="margin-left:6px;">${esc(p.name)}</strong></div><div style="display:flex;gap:4px;">${!p.active ? `<button class="btn btn-sm btn-secondary" data-action="set-active-phase" data-ph-id="${p.id}">Set Active</button>` : '<span class="badge badge-success">Active</span>'}<button class="icon-btn sm" data-action="open-phase-editor" data-ph-id="${p.id}"><i data-lucide="pencil"></i></button><button class="icon-btn sm danger" data-action="delete-phase" data-ph-id="${p.id}"><i data-lucide="trash-2"></i></button></div></div><p class="text-sm muted" style="margin:4px 0 8px;">${esc(p.objective)}</p><div class="text-xs" style="color:var(--amber);margin-bottom:10px;"><strong>Note:</strong> ${esc(p.loadingNote)}</div>${(p.milestones || []).map((m) => `<label style="display:flex;align-items:center;gap:8px;padding:5px 0;cursor:pointer;"><input type="checkbox" ${m.done ? 'checked' : ''} data-action="toggle-milestone" data-ph-id="${p.id}" data-ms-id="${m.id}" /><span class="text-sm ${m.done ? 'muted' : ''}" style="${m.done ? 'text-decoration:line-through;' : ''}">${esc(m.label)}</span></label>`).join('')}</div>`).join('')}
        <div style="display:flex;justify-content:space-between;align-items:center;margin:18px 0 10px;"><h3 style="margin:0;">Match / Court Protocols</h3><button class="btn btn-sm btn-secondary" data-action="open-match-editor">Edit Protocol</button></div>
        ${protocols.map((mp) => `<div class="card"><strong>${esc(mp.name)}</strong><p class="text-xs muted">${esc(mp.ruleNote)}</p></div>`).join('')}
      `;
    }
    refreshIcons();
  }

  async function openCategorizedPickerForDay(progId, dayId) {
    const [categories, exercises] = await Promise.all([global.DB.db.categories.orderBy('sortOrder').toArray(), global.DB.db.exercises.orderBy('name').toArray()]);
    const groupsHTML = categories.map((cat) => {
      const catEx = exercises.filter((e) => e.categoryId === cat.id);
      if (!catEx.length) return '';
      return `<div style="margin-bottom:12px;"><div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;"><span class="cat-dot" style="background:${cat.color}"></span><span class="form-label" style="margin:0;">${esc(cat.name)}</span></div>${catEx.map((ex) => `<div class="picker-row" data-search="${esc((ex.name + ' ' + cat.name).toLowerCase())}" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;margin-bottom:5px;cursor:pointer;" data-action="pick-ex-for-day" data-prog-id="${progId}" data-day-id="${dayId}" data-ex-id="${ex.id}"><strong class="text-sm">${esc(ex.name)}</strong><span class="badge">Select →</span></div>`).join('')}</div>`;
    }).join('');
    openModal('Add Exercise to Day (By Category)', `<div class="search-box" style="margin-bottom:12px;"><i data-lucide="search"></i><input type="text" id="picker-ex-search" placeholder="Search exercise or category..." /></div><div style="max-height:58dvh;overflow-y:auto;">${groupsHTML}</div>`);
  }

  async function openDayItemConfigModal(progId, dayId, exId, itemIdx = null) {
    const [prog, ex, bands] = await Promise.all([global.DB.db.routines.get(progId), global.DB.db.exercises.get(exId), global.DB.db.bands.orderBy('sortOrder').toArray()]);
    if (!prog || !ex) return;
    const day = (prog.days || []).find((d) => d.id === dayId);
    const existingItem = itemIdx !== null ? day?.items?.[itemIdx] : null;
    const mode = existingItem?.mode || 'predefined';
    const presetSets = existingItem?.presetSets?.length ? existingItem.presetSets : [{}];
    const t = ex.tracking || { weight: true, reps: true };

    const renderPresetRow = (ps, idx) => `
      <div class="preset-set-row" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:var(--bg-input);border-radius:8px;margin-bottom:6px;">
        <span class="badge mono">#${idx + 1}</span>
        ${ex.unilateralMode === 'split_lr' ? `<select class="select-sm ps-side"><option value="R" ${(ps.side || 'R') === 'R' ? 'selected' : ''}>R</option><option value="L" ${ps.side === 'L' ? 'selected' : ''}>L</option></select>` : ''}
        ${t.weight ? `<input type="number" step="0.5" class="input mono text-xs ps-weight" style="width:72px;padding:6px;" value="${ps.weight ?? ''}" placeholder="kg" />` : ''}
        ${t.band ? `<select class="select-sm ps-band"><option value="">Band</option>${bands.map((b) => `<option value="${b.id}" ${ps.bandId === b.id ? 'selected' : ''}>${esc(b.name.split(' ')[0])}</option>`).join('')}</select>` : ''}
        ${t.reps ? `<input type="number" class="input mono text-xs ps-reps" style="width:66px;padding:6px;" value="${ps.reps ?? ''}" placeholder="reps" />` : ''}
        ${t.durationMin ? `<input type="number" class="input mono text-xs ps-dur" style="width:72px;padding:6px;" value="${ps.durationMin ?? ''}" placeholder="min" />` : ''}
        ${t.hold ? `<input type="number" class="input mono text-xs ps-hold" style="width:72px;padding:6px;" value="${ps.holdSec ?? ''}" placeholder="sec" />` : ''}
        ${t.breaths ? `<input type="number" class="input mono text-xs ps-breaths" style="width:72px;padding:6px;" value="${ps.breaths ?? ''}" placeholder="br" />` : ''}
        ${t.distance ? `<input type="number" class="input mono text-xs ps-dist" style="width:72px;padding:6px;" value="${ps.distance ?? ''}" placeholder="m" />` : ''}
        ${t.custom ? `<input type="number" step="0.5" class="input mono text-xs ps-custom" style="width:72px;padding:6px;" value="${ps.customVal ?? ''}" placeholder="${esc(ex.customUnit || 'cm')}" />` : ''}
        ${t.rir ? `<input type="number" step="0.5" class="input mono text-xs ps-rir" style="width:60px;padding:6px;" value="${ps.rir ?? ''}" placeholder="RIR" />` : ''}
        ${t.rpe ? `<input type="number" step="0.5" class="input mono text-xs ps-rpe" style="width:60px;padding:6px;" value="${ps.rpe ?? ''}" placeholder="RPE" />` : ''}
        <button type="button" class="icon-btn xs danger" onclick="this.closest('.preset-set-row').remove()">×</button>
      </div>
    `;

    openModal(`Configure · ${ex.name}`, `
      <form id="day-item-config-form" data-prog-id="${progId}" data-day-id="${dayId}" data-ex-id="${exId}" data-item-idx="${itemIdx ?? ''}">
        <div class="form-group">
          <label class="form-label">Set Population Mode</label>
          <select name="mode" id="dic-mode-select" class="select" onchange="document.getElementById('dic-predefined-box').classList.toggle('hidden', this.value !== 'predefined')">
            <option value="copy_prev" ${mode === 'copy_prev' ? 'selected' : ''}>1. Copy Previous Sets</option>
            <option value="predefined" ${mode === 'predefined' ? 'selected' : ''}>2. Use Predefined Sets</option>
            <option value="on_the_fly" ${mode === 'on_the_fly' ? 'selected' : ''}>3. On the Fly (Blank)</option>
          </select>
        </div>
        <div id="dic-predefined-box" class="${mode === 'predefined' ? '' : 'hidden'}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="form-label" style="margin:0;">PREDEFINED SETS</span>
            <button type="button" class="btn btn-sm btn-secondary" data-action="add-preset-row" data-ex-id="${exId}">+ Add Set</button>
          </div>
          <div id="dic-preset-rows">${presetSets.map((ps, i) => renderPresetRow(ps, i)).join('')}</div>
        </div>
      </form>
    `, `<button class="btn btn-ghost" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="save-day-item-config">Save to Day</button>`);
  }

  async function startRoutineDay(progId, dayId) {
    const prog = await global.DB.db.routines.get(progId);
    const day = prog?.days?.find((d) => d.id === dayId);
    if (!day) return;

    const newSessId = global.DB.uid('sess');
    const w = await getOrCreateWorkoutMeta(AppState.currentDate);
    const existingDaySets = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();
    let orderCounter = existingDaySets.length;

    for (const item of (day.items || [])) {
      if (!w.exerciseOrder.includes(item.exerciseId)) w.exerciseOrder.push(item.exerciseId);
      if (item.supersetGroup) { w.supersets = w.supersets || {}; w.supersets[item.exerciseId] = item.supersetGroup; }

      if (item.mode === 'on_the_fly') continue;

      if (item.mode === 'copy_prev') {
        const hist = await global.DB.db.sets.where('exerciseId').equals(item.exerciseId).toArray();
        const prevDates = [...new Set(hist.filter((s) => s.date < AppState.currentDate).map((s) => s.date))].sort();
        const lastDate = prevDates[prevDates.length - 1];
        if (lastDate) {
          for (const ps of hist.filter((s) => s.date === lastDate).sort((a, b) => a.sortOrder - b.sortOrder)) {
            orderCounter++;
            await global.DB.db.sets.put({ ...ps, id: global.DB.uid('set'), sessionId: newSessId, date: AppState.currentDate, sortOrder: orderCounter, completed: false });
          }
        } else {
          orderCounter++;
          await global.DB.db.sets.put({ id: global.DB.uid('set'), sessionId: newSessId, date: AppState.currentDate, exerciseId: item.exerciseId, sortOrder: orderCounter, setType: 'N', qualityTags: [], comment: '', completed: false });
        }
      } else if (item.mode === 'predefined') {
        const list = Array.isArray(item.presetSets) && item.presetSets.length ? item.presetSets : [{}];
        for (const ps of list) {
          orderCounter++;
          await global.DB.db.sets.put({
            id: global.DB.uid('set'), sessionId: newSessId, date: AppState.currentDate, exerciseId: item.exerciseId, sortOrder: orderCounter,
            setType: ps.setType || 'N', side: ps.side || null,
            weight: ps.weight ?? null, reps: ps.reps ?? null, bandId: ps.bandId || null,
            distance: ps.distance ?? null, timeSec: ps.timeSec ?? null, durationMin: ps.durationMin ?? null,
            holdSec: ps.holdSec ?? null, breaths: ps.breaths ?? null, rir: ps.rir ?? null,
            rpe: ps.rpe ?? null, customVal: ps.customVal ?? null,
            qualityTags: [], comment: '', completed: false
          });
        }
      }
    }

    await global.DB.db.workouts.put(w);
    await global.DB.touchModified();
    closeModal();
    await startActiveWorkout(day.name, { id: newSessId, name: day.name, date: AppState.currentDate, startedAt: Date.now() });
  }

  // ==========================================================================
  // VIEW 4: ANALYTICS (Calendar, 15 Graphs, PRs & Goals, Breakdown, L/R Symmetry)
  // ==========================================================================
  async function renderAnalyticsView() {
    const sub = AppState.subtabs.analytics;
    document.querySelectorAll('#view-analytics .subtab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-subtab') === sub));
    const vp = document.getElementById('analytics-viewport');
    const [exercises, categories, allSetsRaw, sessions, workoutsAll, bands, goals, bodyLogs, threads, dayEntries] = await Promise.all([
      global.DB.db.exercises.orderBy('name').toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.sets.toArray(),
      global.DB.db.sessions.toArray(),
      global.DB.db.workouts.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.goals.toArray(),
      global.DB.db.bodyLogs.orderBy('date').toArray(),
      global.DB.db.threads.orderBy('sortOrder').toArray(),
      global.DB.db.dayEntries.toArray()
    ]);
    const thMap = Object.fromEntries(threads.map((t) => [t.id, t]));
    const sets = allSetsRaw.filter((s) => s.completed !== false);
    const workoutByDate = Object.fromEntries(workoutsAll.map((w) => [w.date, w]));
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));

    if (sub === 'calendar-view') {
      const year = AppState.calYear, month = AppState.calMonth;
      const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const monthLabel = new Date(year, month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      const today = global.DB.todayISO();
      if (!AppState.calSelectedDate) AppState.calSelectedDate = today;

      const filteredSets = sets.filter((s) => {
        if (AppState.calFilterExercise && s.exerciseId !== AppState.calFilterExercise) return false;
        if (AppState.calFilterCategory && exMap[s.exerciseId]?.categoryId !== AppState.calFilterCategory) return false;
        return true;
      });

      const byDate = {};
      let monthSets = 0, monthVol = 0;
      const monthDays = new Set();
      for (const s of filteredSets) {
        if (!byDate[s.date]) byDate[s.date] = { sets: [], colors: new Set() };
        byDate[s.date].sets.push(s);
        byDate[s.date].colors.add(catMap[exMap[s.exerciseId]?.categoryId]?.color || '#14B8A6');
        if (s.date.startsWith(monthPrefix)) {
          monthDays.add(s.date); monthSets++;
          if (s.setType !== 'W') monthVol += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
        }
      }

      const entriesByDate = {};
      for (const e of dayEntries) (entriesByDate[e.date] ||= []).push(e);

      let cells = '';
      for (let i = 0; i < firstDay; i++) cells += `<div class="cal-cell dim"></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${monthPrefix}-${String(d).padStart(2, '0')}`;
        const info = AppState.calShowWorkouts ? byDate[iso] : null;
        const cnt = info ? info.sets.length : 0;
        const plan = workoutByDate[iso]?.prescription;
        const hasPlan = AppState.calShowPlans && Boolean(plan && !plan.completed && cnt === 0);
        const dayNotes = AppState.calShowNotes ? (entriesByDate[iso] || []) : [];
        const hasNote = dayNotes.length > 0;
        cells += `
          <div class="cal-cell ${iso === today ? 'today' : ''} ${cnt ? 'has-workout' : (hasPlan ? 'has-plan' : '')} ${hasNote ? 'has-note' : ''} ${AppState.calSelectedDate === iso ? 'selected-cal' : ''}" data-action="select-cal-date" data-date="${iso}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:2px;">
              <span class="mono text-xs">${d}</span>
              <span style="display:inline-flex;align-items:center;gap:3px;">
                ${hasNote ? `<span class="cal-note-pin" title="${dayNotes.length} note(s)"></span>` : ''}
                ${cnt ? `<span class="cal-set-count mono">${cnt}</span>` : (hasPlan ? `<span class="cal-plan-pill mono">PLAN</span>` : '')}
              </span>
            </div>
            <div class="cal-dots">${(info ? [...info.colors] : []).slice(0, 5).map((col) => `<span class="cal-dot" style="background:${col}"></span>`).join('')}</div>
          </div>
        `;
      }

      const selInfo = byDate[AppState.calSelectedDate];
      const daySess = sessions.filter((s) => s.date === AppState.calSelectedDate);
      const selPlan = workoutByDate[AppState.calSelectedDate]?.prescription;
      let previewHTML = (selPlan && !selPlan.completed)
        ? `<div class="badge badge-amber" style="margin-bottom:6px;">✨ PLAN: ${esc(selPlan.title)}</div><p class="text-xs muted" style="margin:2px 0 0;">${esc(selPlan.directive || 'Scheduled Coach Plan')}</p>`
        : `<p class="text-xs muted" style="margin:6px 0 0;">No workouts logged on ${AppState.calSelectedDate}.</p>`;
      if (selInfo?.sets.length) {
        const grouped = {};
        for (const s of selInfo.sets) (grouped[s.exerciseId] ||= []).push(s);
        previewHTML = (daySess.length ? daySess.map((ds) => `<div class="badge ${ds.kind === 'activity' ? 'badge-amber' : 'badge-success'}" style="margin-bottom:8px;">${ds.kind === 'activity' ? '⚡' : '✓'} ${esc(ds.name)} ${ds.durationSec ? `(${Math.round(ds.durationSec / 60)}m)` : ''}</div>`).join(' ') : '') +
          Object.entries(grouped).map(([exId, list]) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);"><strong class="text-sm">${esc(exMap[exId]?.name || exId)}</strong><div class="text-xs mono muted">${list.map((s) => formatSetBrief(s, bandMap, exMap[exId])).join(' · ')}</div></div>`).join('');
      }

      const selNotes = (entriesByDate[AppState.calSelectedDate] || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const notesHTML = selNotes.length ? selNotes.map((ne) => {
        const th = ne.threadId ? thMap[ne.threadId] : null;
        const isRaw = ne.kind === 'raw_dump';
        return `
          <div class="thread-entry-card ${isRaw ? 'raw-dump' : ''} ${ne.pinned ? 'pinned-entry' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
              <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">
                ${th ? `<button class="badge badge-purple" style="border:none;cursor:pointer;" data-action="open-thread-timeline" data-th-id="${th.id}">🔗 ${esc(th.name)}</button>` : `<span class="badge ${isRaw ? 'badge-amber' : 'badge-info'}">${isRaw ? 'RAW DUMP' : esc(ne.kind || 'Highlight')}</span>`}
                ${ne.value != null && ne.value !== '' ? `<span class="badge badge-teal mono">${ne.value}${th?.unit ? ' ' + esc(th.unit) : ''}</span>` : ''}
                ${ne.pinned ? `<span class="badge badge-purple">📌 Pinned</span>` : ''}
              </div>
              <div style="display:flex;gap:2px;flex-shrink:0;">
                <button class="icon-btn xs" data-action="open-day-entry-modal" data-de-id="${ne.id}" data-date="${ne.date}"><i data-lucide="pencil"></i></button>
                <button class="icon-btn xs danger" data-action="delete-day-entry" data-de-id="${ne.id}"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            <div class="text-sm" style="margin-top:5px;">${esc(ne.text)}</div>
          </div>
        `;
      }).join('') : '<p class="text-xs muted" style="margin:4px 0 0;">No highlights, events, or thread logs on this date.</p>';

      const rawCount = dayEntries.filter((e) => e.kind === 'raw_dump' && !e.audited).length;

      vp.innerHTML = `
        <div class="cal-summary-strip">
          <div class="cal-stat-box"><div class="cal-stat-val mono">${monthDays.size}</div><div class="text-xs muted">Active Days</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${monthSets}</div><div class="text-xs muted">Total Sets</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${Math.round(monthVol)} kg</div><div class="text-xs muted">Volume</div></div>
        </div>
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <button class="icon-btn sm" data-action="cal-prev"><i data-lucide="chevron-left"></i></button>
            <strong>${monthLabel}</strong>
            <button class="icon-btn sm" data-action="cal-next"><i data-lucide="chevron-right"></i></button>
          </div>
          <div class="cal-layer-bar">
            <button class="chip ${AppState.calShowWorkouts ? 'active' : ''}" data-action="toggle-cal-layer" data-layer="calShowWorkouts">Workouts</button>
            <button class="chip ${AppState.calShowPlans ? 'active' : ''}" data-action="toggle-cal-layer" data-layer="calShowPlans">Plans</button>
            <button class="chip ${AppState.calShowNotes ? 'active' : ''}" data-action="toggle-cal-layer" data-layer="calShowNotes">Notes & Threads</button>
            <button class="btn btn-sm btn-secondary" style="margin-left:auto;" data-action="open-threads-manager"><i data-lucide="git-branch"></i> Threads (${threads.length})${rawCount ? ` · ${rawCount} Raw` : ''}</button>
          </div>
          <div class="form-grid-2" style="margin-bottom:10px;">
            <select id="cal-cat-filter" class="select"><option value="">All Categories</option>${categories.map((c) => `<option value="${c.id}" ${AppState.calFilterCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
            <select id="cal-ex-filter" class="select"><option value="">All Exercises</option>${exercises.map((e) => `<option value="${e.id}" ${AppState.calFilterExercise === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
          </div>
          <div class="calendar-grid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => `<div class="cal-day-head">${w}</div>`).join('')}${cells}</div>
        </div>
        <div class="card">
          <div class="card-header" style="margin-bottom:6px;">
            <strong>Training · ${formatDateHuman(AppState.calSelectedDate)} (${AppState.calSelectedDate})</strong>
            <button class="btn btn-sm btn-primary" data-action="jump-to-date" data-date="${AppState.calSelectedDate}">Open Full Log</button>
          </div>
          ${previewHTML}
        </div>
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;flex-wrap:wrap;">
            <strong>Highlights, Events & Threads</strong>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-secondary" data-action="open-day-entry-modal" data-date="${AppState.calSelectedDate}" data-kind="raw_dump">+ Raw Dump</button>
              <button class="btn btn-sm btn-primary" data-action="open-day-entry-modal" data-date="${AppState.calSelectedDate}" data-kind="thread_log">+ Note / Thread</button>
            </div>
          </div>
          ${notesHTML}
        </div>
      `;
    } else if (sub === 'graphs-view') {
      if (!AppState.graphExerciseId && exercises.length) AppState.graphExerciseId = exercises[0].id;
      const exSets = sets.filter((s) => s.exerciseId === AppState.graphExerciseId);
      const series = global.AnalyticsEngine.buildSeries(exSets, AppState.graphType, bandMap, AppState.graphExactReps);
      const prs = global.AnalyticsEngine.computePRs(exSets, bandMap, AppState.uiConfig.prPrecedence);

      vp.innerHTML = `
        <div class="cal-summary-strip">
          <div class="cal-stat-box"><div class="cal-stat-val mono">${prs.bestEst1RM.value ? prs.bestEst1RM.value + ' kg' : '—'}</div><div class="text-xs muted">Best Est 1RM</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${exSets.length}</div><div class="text-xs muted">Logged Sets</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${new Set(exSets.map((s) => s.date)).size}</div><div class="text-xs muted">Sessions</div></div>
        </div>
        <div class="card">
          <div class="form-grid-2" style="margin-bottom:10px;">
            <select id="graph-ex-select" class="select">${exercises.map((e) => `<option value="${e.id}" ${AppState.graphExerciseId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
            <select id="graph-type-select" class="select">${global.AnalyticsEngine.GRAPH_TYPES.map((g) => `<option value="${g.id}" ${AppState.graphType === g.id ? 'selected' : ''}>${g.label}</option>`).join('')}</select>
          </div>
          ${AppState.graphType === 'weight_at_reps' ? `<div class="form-group"><label class="form-label">Exact Reps</label><input type="number" id="graph-exact-reps" class="input mono" value="${AppState.graphExactReps}" /></div>` : ''}
          <div style="height:290px;position:relative;">${series.labels.length ? `<canvas id="progress-chart-canvas"></canvas>` : `<div class="empty-state"><p>Log sets to plot.</p></div>`}</div>
        </div>
      `;
      if (series.labels.length) global.AnalyticsEngine.renderChart('progress-chart-canvas', series, global.AnalyticsEngine.GRAPH_TYPES.find((g) => g.id === AppState.graphType)?.label || 'Progress');
    } else if (sub === 'prs-view') {
      if (!AppState.prExerciseId && exercises.length) AppState.prExerciseId = exercises[0].id;
      const exSets = sets.filter((s) => s.exerciseId === AppState.prExerciseId);
      const prs = global.AnalyticsEngine.computePRs(exSets, bandMap, AppState.uiConfig.prPrecedence);
      const estTable = prs.bestEst1RM.value > 0 ? global.AnalyticsEngine.generateRepMaxTable(prs.bestEst1RM.weight, prs.bestEst1RM.reps) : [];
      const exGoals = goals.filter((g) => g.exerciseId === AppState.prExerciseId);

      vp.innerHTML = `
        <div class="card">
          <div class="form-grid-2" style="margin-bottom:10px;">
            <select id="pr-ex-select" class="select">${exercises.map((e) => `<option value="${e.id}" ${AppState.prExerciseId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
            <div class="segmented-control">
              <button class="seg-btn ${AppState.prMode === 'actual' ? 'active' : ''}" data-action="set-pr-mode" data-mode="actual">Actual PRs</button>
              <button class="seg-btn ${AppState.prMode === 'estimated' ? 'active' : ''}" data-action="set-pr-mode" data-mode="estimated">Estimated</button>
            </div>
          </div>
          ${AppState.prMode === 'actual'
            ? (prs.actual.length ? prs.actual.map((p) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border-subtle);opacity:${p.superseded ? 0.55 : 1};"><span class="mono"><strong>${p.reps}RM</strong> ${p.superseded ? `<span class="text-xs muted">(from ${p.fromReps}RM)</span>` : ''}</span><span class="mono"><strong>${p.weight} ${AppState.uiConfig.weightUnit}</strong> <span class="text-xs muted">${p.date}</span></span></div>`).join('') : '<p class="text-sm muted">No PRs yet.</p>')
            : (estTable.length ? estTable.map((r) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border-subtle);"><span class="mono">${r.reps}RM (${r.pct}%)</span><strong class="mono">${r.weight} ${AppState.uiConfig.weightUnit}</strong></div>`).join('') : '<p class="text-sm muted">No weighted sets yet.</p>')}
        </div>
        <div class="card">
          <div class="card-header"><h4 class="card-title">Exercise Goals</h4><button class="btn btn-sm btn-primary" data-action="open-goal-editor" data-ex-id="${AppState.prExerciseId}">+ Goal</button></div>
          ${exGoals.length ? exGoals.map((g) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border-subtle);"><div><strong>${esc(g.metricType)}: ${g.targetValue}</strong><div class="text-xs muted">${g.startDate || 'Any'} → ${g.endDate || 'Open'}</div></div><div style="display:flex;gap:4px;"><button class="icon-btn sm" data-action="open-goal-editor" data-ex-id="${AppState.prExerciseId}" data-goal-id="${g.id}"><i data-lucide="pencil"></i></button><button class="icon-btn sm danger" data-action="delete-goal" data-goal-id="${g.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('') : '<p class="text-xs muted">No goals set.</p>'}
        </div>
      `;
    } else if (sub === 'breakdown-view') {
      const catCounts = {};
      for (const s of sets) { if (s.setType !== 'W') { const cId = exMap[s.exerciseId]?.categoryId || 'other'; catCounts[cId] = (catCounts[cId] || 0) + 1; } }
      const total = Object.values(catCounts).reduce((a, b) => a + b, 0) || 1;
      vp.innerHTML = `<div class="card"><h3 class="card-title" style="margin-bottom:12px;">Working Sets Breakdown by Category</h3>${categories.map((c) => { const cnt = catCounts[c.id] || 0; const pct = Math.round((cnt / total) * 100); return `<div style="margin-bottom:10px;"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><span>${esc(c.name)}</span><span class="mono">${cnt} sets (${pct}%)</span></div><div style="height:8px;background:var(--bg-input);border-radius:99px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:${c.color};"></div></div></div>`; }).join('')}</div>`;
    } else if (sub === 'symmetry-view') {
      const splitEx = exercises.filter((e) => e.unilateralMode === 'split_lr');
      const splitRows = splitEx.map((ex) => {
        const exS = sets.filter((s) => s.exerciseId === ex.id && s.setType !== 'W');
        const lCnt = exS.filter((s) => s.side === 'L').length, rCnt = exS.filter((s) => s.side === 'R').length;
        const tot = lCnt + rCnt;
        if (!tot) return '';
        const lPct = Math.round((lCnt / tot) * 100), rPct = 100 - lPct;
        const sym = Math.round((Math.min(lCnt, rCnt) / Math.max(lCnt, rCnt)) * 100);
        return `<div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:13px;"><strong>${esc(ex.name)}</strong><span class="badge badge-teal mono">${sym}% sym</span></div><div class="sym-bar-track"><div class="sym-bar-left" style="width:${lPct}%"></div><div class="sym-bar-right" style="width:${rPct}%"></div></div><div style="display:flex;justify-content:space-between;" class="text-xs mono muted"><span>Left: ${lCnt} (${lPct}%)</span><span>Right: ${rCnt} (${rPct}%)</span></div></div>`;
      }).filter(Boolean).join('');

      const pairs = [['Biceps', 'bm_biceps_l', 'bm_biceps_r'], ['Thigh', 'bm_thigh_l', 'bm_thigh_r'], ['Calf', 'bm_calf_l', 'bm_calf_r']];
      const latestVal = (mId) => { const arr = bodyLogs.filter((l) => l.metricId === mId); return arr.length ? arr[arr.length - 1].value : null; };
      const bodyPairHTML = pairs.map(([lbl, lId, rId]) => {
        const lv = latestVal(lId), rv = latestVal(rId);
        if (lv == null && rv == null) return '';
        const diff = lv != null && rv != null ? Number((rv - lv).toFixed(2)) : null;
        return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-subtle);"><strong>${lbl}</strong><span class="mono text-sm">L: ${lv ?? '—'} · R: ${rv ?? '—'} ${diff !== null ? `<span class="badge">${diff > 0 ? '+' : ''}${diff} cm</span>` : ''}</span></div>`;
      }).filter(Boolean).join('');

      vp.innerHTML = `<div class="card"><h3 class="card-title" style="margin-bottom:10px;">Unilateral L/R Volume Symmetry</h3>${splitRows || '<p class="text-xs muted">Log L/R split exercises to compare balance.</p>'}</div><div class="card"><h3 class="card-title" style="margin-bottom:10px;">Left vs. Right Measurements</h3>${bodyPairHTML || '<p class="text-xs muted">Log Left & Right Biceps, Thigh, or Calf in Body tab.</p>'}</div>`;
    }
    refreshIcons();
  }

  // ==========================================================================
  // VIEW 5: BODY TRACKER
  // ==========================================================================
  async function renderBodyView() {
    const vp = document.getElementById('body-viewport');
    const [metrics, logs] = await Promise.all([global.DB.db.bodyMetrics.orderBy('sortOrder').toArray(), global.DB.db.bodyLogs.orderBy('date').toArray()]);
    if (!AppState.bodySelectedMetricId && metrics.length) AppState.bodySelectedMetricId = metrics[0].id;
    const selMetric = metrics.find((m) => m.id === AppState.bodySelectedMetricId) || metrics[0];
    const selLogs = selMetric ? logs.filter((l) => l.metricId === selMetric.id) : [];

    vp.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <h3 style="margin:0;">Body & Athletic Measurements</h3>
        <button class="btn btn-sm btn-primary" data-action="open-body-metric-editor"><i data-lucide="plus"></i> New Metric</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-bottom:14px;">
        ${metrics.map((m) => {
          const mLogs = logs.filter((l) => l.metricId === m.id);
          const latest = mLogs[mLogs.length - 1], prev = mLogs[mLogs.length - 2];
          const delta = latest && prev ? Number((latest.value - prev.value).toFixed(2)) : null;
          let deltaColor = 'var(--text-secondary)';
          if (delta !== null && delta !== 0) deltaColor = ((m.goalDirection === 'increase' && delta > 0) || (m.goalDirection === 'decrease' && delta < 0)) ? 'var(--success)' : 'var(--amber)';
          return `
            <div class="card" style="margin:0;cursor:pointer;${selMetric?.id === m.id ? 'border-color:var(--accent);' : ''}" data-action="select-body-metric" data-bm-id="${m.id}">
              <div style="display:flex;justify-content:space-between;align-items:start;">
                <div><span class="badge">${esc(m.group)}</span><div style="font-weight:700;margin-top:4px;">${esc(m.name)}</div></div>
                <div style="display:flex;gap:2px;">
                  <button class="icon-btn xs" data-action="open-body-log-modal" data-bm-id="${m.id}"><i data-lucide="plus"></i></button>
                  <button class="icon-btn xs" data-action="open-body-metric-editor" data-bm-id="${m.id}"><i data-lucide="pencil"></i></button>
                </div>
              </div>
              <div style="margin-top:8px;display:flex;align-items:baseline;justify-content:space-between;">
                <span class="mono" style="font-size:20px;font-weight:700;">${latest ? `${latest.value} ${esc(m.unit)}` : '—'}</span>
                ${delta !== null ? `<span class="mono text-xs" style="color:${deltaColor};">${delta > 0 ? '+' : ''}${delta} ${esc(m.unit)}</span>` : ''}
              </div>
              <div class="text-xs muted" style="margin-top:4px;">${latest ? `Last: ${latest.date}` : 'No entries'} ${m.goalValue != null && m.goalValue !== '' ? `· Goal: ${m.goalValue}${esc(m.unit)}` : ''}</div>
            </div>
          `;
        }).join('')}
      </div>
      ${selMetric ? `
        <div class="card">
          <div class="card-header"><strong>${esc(selMetric.name)} Trend (${esc(selMetric.unit)})</strong><button class="btn btn-sm btn-primary" data-action="open-body-log-modal" data-bm-id="${selMetric.id}">+ Log Value</button></div>
          <div style="height:230px;position:relative;margin-bottom:14px;">${selLogs.length ? `<canvas id="body-chart-canvas"></canvas>` : `<div class="empty-state"><p>Log your first measurement.</p></div>`}</div>
          <h4 class="form-label">RECORDED ENTRIES</h4>
          ${selLogs.length ? [...selLogs].reverse().map((l) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border-subtle);"><span class="mono text-sm"><strong>${l.value} ${esc(selMetric.unit)}</strong> <span class="text-xs muted">· ${l.date}</span></span><div style="display:flex;gap:4px;"><button class="icon-btn xs" data-action="open-body-log-modal" data-bm-id="${selMetric.id}" data-bl-id="${l.id}"><i data-lucide="pencil"></i></button><button class="icon-btn xs danger" data-action="delete-body-log" data-bl-id="${l.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('') : '<p class="text-xs muted">No entries yet.</p>'}
        </div>
      ` : ''}
    `;
    if (selMetric && selLogs.length) global.AnalyticsEngine.renderChart('body-chart-canvas', { labels: selLogs.map((l) => l.date), values: selLogs.map((l) => l.value), unit: selMetric.unit, chartType: 'line' }, selMetric.name, selMetric.goalValue);
    refreshIcons();
  }

  // ==========================================================================
  // VIEW 6: AI HUB (With Standalone "Copy AI System Manual" Button!)
  // ==========================================================================
  async function renderAIView() {
    const vp = document.getElementById('ai-viewport');
    const [snaps, coachMem, lifestyleRoutines] = await Promise.all([
      global.DB.db.snapshots.orderBy('createdAt').reverse().toArray(),
      global.DB.getCoachMemory(),
      global.DB.getLifestyleRoutines ? global.DB.getLifestyleRoutines() : Promise.resolve([])
    ]);
    const activeLr = (lifestyleRoutines || []).find((r) => r.status === 'active') || null;
    const archivedLrCount = (lifestyleRoutines || []).filter((r) => r.status !== 'active').length;
    if (!AppState.extractTo) AppState.extractTo = global.DB.todayISO();
    if (!AppState.extractFrom) AppState.extractFrom = shiftDate(AppState.extractTo, -30);

    vp.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg, rgba(20,184,166,0.16), rgba(30,41,59,0.96));border-color:rgba(20,184,166,0.4);">
        <div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <div style="flex:1;min-width:210px;">
            <span class="badge badge-teal">🧠 ZERO-BLANK-SLATE CONTINUITY</span>
            <h3 style="margin:5px 0 3px;font-size:15.5px;">One-Tap Coach Handover Packet</h3>
            <div class="text-xs muted">Copies your Coach Rolling Memory, 7d/30d Anatomical Muscle/Tendon Heatmap, last 14 days of sets (with exact IDs), body logs, and live ID map for any new chat.</div>
          </div>
          <button class="btn btn-primary" data-action="ai-copy-manual"><i data-lucide="copy"></i> Copy Handover Packet</button>
        </div>
        <div style="background:rgba(11,18,32,0.65);border:1px solid var(--border-subtle);border-radius:8px;padding:9px 11px;position:relative;">
          <button class="icon-btn xs" style="position:absolute;top:6px;right:6px;" data-action="open-coach-memory-editor" title="Edit Coach Memory Manually"><i data-lucide="pencil"></i></button>
          <div class="text-xs" style="padding-right:26px;"><strong style="color:var(--accent);">Current Focus:</strong> ${esc(coachMem.currentFocus)}</div>
          <div class="text-xs" style="margin-top:4px;"><strong style="color:var(--amber);">Next Directive:</strong> ${esc(coachMem.nextSessionDirective)}</div>
          ${coachMem.updatedAt ? `<div class="text-xs muted mono" style="margin-top:4px;">Memory Updated: ${new Date(coachMem.updatedAt).toLocaleString()}</div>` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px;flex-wrap:wrap;">
          <h3 class="card-title"><i data-lucide="clock"></i> Active Lifestyle Routine</h3>
          <div style="display:flex;gap:6px;">
            ${archivedLrCount ? `<button class="btn btn-sm btn-ghost" data-action="open-lifestyle-archive">Archive (${archivedLrCount})</button>` : ''}
            <button class="btn btn-sm btn-secondary" data-action="open-routine-dump">Update (Dump)</button>
          </div>
        </div>
        ${activeLr ? `
          <div style="margin-bottom:6px;">
            <strong class="text-sm">${esc(activeLr.name)}</strong>
            <span class="badge badge-teal" style="margin-left:6px;">Since ${esc(activeLr.startDate)}</span>
            ${activeLr.trainingWindow ? `<div class="text-xs muted" style="margin-top:2px;">Training Window: ${esc(activeLr.trainingWindow)}</div>` : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${(activeLr.blocks || []).map((b) => `<div class="text-xs" style="display:flex;gap:8px;padding:4px 6px;background:var(--bg-input);border-radius:6px;"><span class="mono" style="color:var(--accent);min-width:74px;">${esc(b.time)}</span><span>${esc(b.activity)}</span></div>`).join('')}
          </div>
        ` : '<p class="text-xs muted" style="margin:0;">No lifestyle routine saved yet. Tap "Update (Dump)" to share your daily schedule and Coach will structure it.</p>'}
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;"><i data-lucide="table-2"></i> Custom Data Extraction Matrix</h3>
        <div class="form-grid-2" style="margin-bottom:8px;">
          <div class="form-group" style="margin:0;"><label class="form-label">From Date</label><input type="date" id="ext-from" class="input mono" value="${AppState.extractFrom}" /></div>
          <div class="form-group" style="margin:0;"><label class="form-label">To Date</label><input type="date" id="ext-to" class="input mono" value="${AppState.extractTo}" /></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          <button class="pill-btn sm" data-action="ext-preset" data-days="7">Last 7d</button>
          <button class="pill-btn sm" data-action="ext-preset" data-days="30">Last 30d</button>
          <button class="pill-btn sm" data-action="ext-preset" data-days="90">Last 90d</button>
          <button class="btn btn-sm btn-primary" data-action="run-data-extract">Generate Table</button>
        </div>
        <div id="ext-output-slot">${AppState.lastExtract ? renderExtractOutputHTML(AppState.lastExtract) : '<p class="text-xs muted">Select a range and tap Generate Table.</p>'}</div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title"><i data-lucide="terminal"></i> Inbound: AI Command Console (APP_PATCH v5)</h3><button class="btn btn-sm btn-ghost" data-action="ai-load-sample">Load Sample</button></div>
        <textarea id="ai-patch-input" class="textarea mono text-xs" style="min-height:130px;" placeholder='Paste {"schema": "kineticos-patch-v5", "ops": [...]} here...'></textarea>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn btn-secondary" data-action="ai-preview-patch">Validate & Preview Diff</button>
          <button class="btn btn-primary hidden" id="btn-ai-apply-patch" data-action="ai-apply-patch">Apply Patch</button>
        </div>
        <div id="ai-patch-preview-box" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title"><i data-lucide="history"></i> Safety Snapshots (${snaps.length})</h3>${snaps.length ? `<button class="btn btn-sm btn-danger" data-action="clear-all-snapshots">Clear All</button>` : ''}</div>
        ${snaps.length ? snaps.map((s) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border-subtle);"><div style="min-width:0;flex:1;"><strong class="text-sm">${esc(s.label)}</strong><div class="text-xs muted mono">${new Date(s.createdAt).toLocaleString()}</div></div><div style="display:flex;gap:4px;"><button class="btn btn-sm btn-secondary" data-action="restore-snapshot" data-snap-id="${s.id}">Restore</button><button class="icon-btn xs" data-action="download-snapshot" data-snap-id="${s.id}"><i data-lucide="download"></i></button><button class="icon-btn xs" data-action="rename-snapshot" data-snap-id="${s.id}"><i data-lucide="pencil"></i></button><button class="icon-btn xs danger" data-action="delete-snapshot" data-snap-id="${s.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('') : '<p class="text-xs muted">Auto-saved before AI patches or imports.</p>'}
      </div>
    `;
    refreshIcons();
  }

  function renderExtractOutputHTML(ext) {
    return `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <button class="btn btn-sm btn-primary" data-action="copy-ext-ai">Copy AI Analysis Prompt + JSON</button>
        <button class="btn btn-sm btn-secondary" data-action="copy-ext-md">Copy Markdown Table</button>
        <button class="btn btn-sm btn-ghost" data-action="dl-ext-csv">Download CSV</button>
        <button class="btn btn-sm btn-secondary" data-action="print-ext-pdf"><i data-lucide="printer"></i> Print / Save PDF</button>
      </div>
      <div class="extract-table-wrap">
        <table class="extract-table mono">
          <thead><tr><th>Date</th><th>Time</th><th>Dur</th><th>Exercise</th><th>Sets</th><th>Detail</th><th>Top</th><th>RIR</th></tr></thead>
          <tbody>${ext.tableRows.length ? ext.tableRows.map((r) => `<tr><td>${r.date}</td><td>${esc(r.sessionTime)}</td><td>${r.duration}</td><td>${esc(r.exercise)}</td><td>${r.setsCount}</td><td>${esc(r.setsDetail)}</td><td>${r.topLoad}</td><td>${r.avgRir}</td></tr>`).join('') : '<tr><td colspan="8" class="muted">No sets in range.</td></tr>'}</tbody>
        </table>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 7: SETTINGS (With Toggleable Progress Sub-Tabs & Phases Sub-Tab)
  // ==========================================================================
  async function renderSettingsView() {
    const vp = document.getElementById('settings-viewport');
    const [cfg, bands, qTags, equipment] = await Promise.all([
      global.DB.getUIConfig(),
      global.DB.db.bands.orderBy('sortOrder').toArray(),
      global.DB.db.qualityTags.orderBy('sortOrder').toArray(),
      global.DB.db.equipment.orderBy('sortOrder').toArray()
    ]);
    const syncCfg = global.SyncEngine.getConfig();
    const mirrorCfg = global.SheetsMirror ? global.SheetsMirror.getConfig() : { enabled: false, url: '', secret: '', lastSyncedAt: 0, lastError: '' };
    const pTabs = cfg.progressSubtabs || {};

    vp.innerHTML = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;"><i data-lucide="cloud"></i> Multi-Device Auto-Sync (GitHub Gist)</h3>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">GitHub Classic Token (gist scope)</label><input type="password" id="sync-token-input" class="input mono" value="${esc(syncCfg.token || '')}" placeholder="ghp_..." /></div>
          <div class="form-group"><label class="form-label">Gist ID (auto-filled)</label><input type="text" id="sync-gist-input" class="input mono" value="${esc(syncCfg.gistId || '')}" placeholder="Auto" /></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
          <label class="chip ${syncCfg.enabled ? 'active' : ''}"><input type="checkbox" id="sync-enabled-toggle" ${syncCfg.enabled ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />Enable Auto-Sync</label>
          <button class="btn btn-sm btn-primary" data-action="save-sync-config">Save & Test Sync</button>
          <button class="btn btn-sm btn-secondary" data-action="force-pull-sync">Force Pull Remote</button>
        </div>
        <div class="text-xs mono" style="padding:8px 10px;border-radius:8px;background:var(--bg-input);color:${syncCfg.lastError ? 'var(--danger)' : 'var(--text-secondary)'};">${syncCfg.lastError ? `Error: ${esc(syncCfg.lastError)}` : (syncCfg.lastSyncedAt ? `Synced: ${new Date(syncCfg.lastSyncedAt).toLocaleString()} · Gist: ${esc(syncCfg.gistId || 'None')}` : 'Not synced yet.')}</div>
      </div>

      <div class="card" style="border-color:rgba(20,184,166,0.35);">
        <h3 class="card-title" style="margin-bottom:6px;"><i data-lucide="sheet"></i> Google Sheet Live Mirror (AI Brain)</h3>
        <p class="text-xs muted" style="margin:0 0 10px;">One-way mirror to your private <strong>KineticOS Live Mirror</strong> Sheet so Gemini can read your full live state in any chat.</p>
        <div class="form-group"><label class="form-label">Apps Script Web App URL (ends in /exec)</label><input type="url" id="mirror-url-input" class="input mono text-xs" value="${esc(mirrorCfg.url || '')}" placeholder="https://script.google.com/macros/s/.../exec" /></div>
        <div class="form-group"><label class="form-label">Secret Passcode</label><input type="password" id="mirror-secret-input" class="input mono" value="${esc(mirrorCfg.secret || '')}" placeholder="Your SECRET_KEY from Apps Script" /></div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
          <label class="chip ${mirrorCfg.enabled ? 'active' : ''}"><input type="checkbox" id="mirror-enabled-toggle" ${mirrorCfg.enabled ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />Enable Auto-Mirror</label>
          <button class="btn btn-sm btn-primary" data-action="save-sheets-mirror-config">Save & Test Ping</button>
          <button class="btn btn-sm btn-secondary" data-action="push-sheets-mirror-now">Push Full Mirror Now</button>
        </div>
        <div class="text-xs mono" style="padding:8px 10px;border-radius:8px;background:var(--bg-input);color:${mirrorCfg.lastError ? 'var(--danger)' : 'var(--text-secondary)'};">${mirrorCfg.lastError ? `Error: ${esc(mirrorCfg.lastError)}` : (mirrorCfg.lastSyncedAt ? `Mirrored ${mirrorCfg.lastTabsCount || 11} tabs: ${new Date(mirrorCfg.lastSyncedAt).toLocaleString()}` : 'Not mirrored yet.')}</div>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;"><i data-lucide="database"></i> Backup, Restore & Import</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" data-action="open-import-modal"><i data-lucide="download"></i> Import Data (JSON / CSV)</button>
          <button class="btn btn-secondary" data-action="export-json-backup">Export Full JSON</button>
          <button class="btn btn-secondary" data-action="export-csv">Export FitNotes CSV</button>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;"><i data-lucide="palette"></i> Live UI & Layout Customizer</h3>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">App Brand Name</label><input type="text" id="ui-app-name" class="input" value="${esc(cfg.appName)}" /></div>
          <div class="form-group"><label class="form-label">Accent Colour</label><input type="color" id="ui-accent-color" class="input" style="height:38px;padding:3px;" value="${cfg.accentColor}" /></div>
          <div class="form-group"><label class="form-label">Density</label><select id="ui-density" class="select"><option value="comfortable" ${cfg.density === 'comfortable' ? 'selected' : ''}>Comfortable</option><option value="compact" ${cfg.density === 'compact' ? 'selected' : ''}>Compact</option></select></div>
          <div class="form-group"><label class="form-label">Daily 8-Min Anchor</label><select id="ui-anchor-mode" class="select"><option value="card" ${cfg.anchorMode === 'card' ? 'selected' : ''}>Pinned Card</option><option value="log" ${cfg.anchorMode === 'log' ? 'selected' : ''}>Full Log Mode</option><option value="off" ${cfg.anchorMode === 'off' ? 'selected' : ''}>Hidden</option></select></div>
        </div>
        <div class="form-group"><label class="form-label">Widgets & Timers</label><div style="display:flex;flex-wrap:wrap;gap:6px;">${[['showPhaseWidget', 'Phase Banner'], ['showMatchBanner', 'Match Banner'], ['showPhasesSubtab', 'Phases & Match Subtab'], ['showSetCheckboxes', 'Set Checkboxes'], ['autoStartRestTimer', 'Auto Rest on ✓'], ['prPrecedence', 'PR Precedence']].map(([k, lbl]) => `<label class="chip ${cfg[k] !== false ? 'active' : ''}"><input type="checkbox" data-ui-bool="${k}" ${cfg[k] !== false ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${lbl}</label>`).join('')}</div></div>
        <div class="form-group"><label class="form-label">Visible Progress Sub-Tabs (Hide L/R Symmetry or any tab anytime)</label><div style="display:flex;flex-wrap:wrap;gap:6px;">${[['calendar-view', 'Calendar'], ['graphs-view', 'Exercise Graphs'], ['prs-view', 'PRs & Goals'], ['breakdown-view', 'Volume Breakdown'], ['symmetry-view', 'L/R Symmetry']].map(([k, lbl]) => `<label class="chip ${pTabs[k] !== false ? 'active' : ''}"><input type="checkbox" data-psub-vis="${k}" ${pTabs[k] !== false ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${lbl}</label>`).join('')}</div></div>
        <div class="form-group"><label class="form-label">Navigation Tabs</label>${(cfg.navTabs || []).map((t, idx) => `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;"><input type="checkbox" data-tab-vis="${idx}" ${t.visible !== false ? 'checked' : ''} ${t.id === 'settings' ? 'disabled' : ''} /><input type="text" class="input" data-tab-lbl="${idx}" value="${esc(t.label)}" style="padding:6px 9px;" /><span class="badge mono">${t.id}</span></div>`).join('')}</div>
        <button class="btn btn-primary" data-action="save-ui-customizer">Apply UI Changes</button>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Barbell & Plate Inventory</h3><button class="btn btn-sm btn-secondary" data-action="open-barbell-editor">Edit Plates</button></div>
        <div class="text-xs mono muted">Barbell: ${cfg.barbellWeight} ${cfg.weightUnit} · Plates: ${(cfg.plates || []).map((p) => `${p.count}×${p.weight}`).join(', ')}</div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Custom Equipment Inventory (${equipment.length})</h3><button class="btn btn-sm btn-primary" data-action="open-equipment-editor">+ Add Gear</button></div>
        ${equipment.length ? equipment.map((q) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border-subtle);"><div style="min-width:0;flex:1;cursor:pointer;" data-action="open-equipment-editor" data-eq-id="${q.id}"><div><strong>${esc(q.name)}</strong> <span class="badge">${esc(q.category || 'Gear')}</span>${q.weightSpec ? ` <span class="badge badge-teal mono">${esc(q.weightSpec)}</span>` : ''}</div>${q.notes ? `<div class="text-xs muted">${esc(q.notes)}</div>` : ''}</div><div style="display:flex;gap:4px;"><button class="icon-btn xs" data-action="open-equipment-editor" data-eq-id="${q.id}"><i data-lucide="pencil"></i></button><button class="icon-btn xs danger" data-action="delete-equipment" data-eq-id="${q.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('') : '<p class="text-xs muted">Add your home gear (book backpack, pull-up station, skipping rope, etc.) to link with exercises.</p>'}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Resistance Bands</h3><button class="btn btn-sm btn-secondary" data-action="open-band-editor">+ Add Band</button></div>
        ${bands.map((b) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border-subtle);"><span style="display:flex;align-items:center;gap:8px;cursor:pointer;" data-action="open-band-editor" data-band-id="${b.id}"><span class="cat-dot" style="background:${b.color}"></span><strong>${esc(b.name)}</strong> <span class="mono text-xs muted">(~${b.kgEstimate} kg)</span></span><div style="display:flex;gap:4px;"><button class="icon-btn xs" data-action="open-band-editor" data-band-id="${b.id}"><i data-lucide="pencil"></i></button><button class="icon-btn xs danger" data-action="delete-band" data-band-id="${b.id}"><i data-lucide="trash-2"></i></button></div></div>`).join('')}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Movement Quality Tags</h3><button class="btn btn-sm btn-secondary" data-action="open-qtag-editor">+ Add Tag</button></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">${qTags.map((qt) => `<span class="chip active"><span style="cursor:pointer;" data-action="open-qtag-editor" data-qt-id="${qt.id}">${esc(qt.label)}</span><button class="icon-btn xs" style="width:18px;height:18px;" data-action="delete-qtag" data-qt-id="${qt.id}">×</button></span>`).join('')}</div>
      </div>
    `;
    refreshIcons();
  }

  function openImportModal() {
    openModal('Import Data (JSON Backup or FitNotes CSV)', `
      <div class="form-group"><label class="form-label">1. IMPORT FROM FILE (.json or .csv)</label><input type="file" id="modal-import-file" accept=".json,.csv,application/json,text/csv" class="input" style="padding:8px;" /><button class="btn btn-primary" style="margin-top:8px;width:100%;" data-action="run-file-import">Import Selected File</button></div>
      <hr style="border:0;border-top:1px solid var(--border-subtle);margin:16px 0;" />
      <div class="form-group"><label class="form-label">2. PASTE JSON BACKUP DIRECTLY</label><textarea id="modal-import-paste" class="textarea mono text-xs" placeholder='Paste JSON backup...'></textarea><button class="btn btn-secondary" style="margin-top:8px;width:100%;" data-action="run-paste-import">Import Pasted JSON</button></div>
    `);
  }

  function openToolsModal() {
    const cfg = AppState.uiConfig;
    openModal('Workout Tools & Calculators', `
      <div class="form-group"><h4 class="form-label">1RM & REP-MAX CALCULATOR</h4><div class="form-grid-3"><input type="number" id="calc-w" class="input mono" value="60" /><input type="number" id="calc-r" class="input mono" value="8" /><button class="btn btn-primary" data-action="run-1rm-calc">Calculate</button></div><div id="calc-1rm-out" style="margin-top:8px;"></div></div>
      <hr style="border:0;border-top:1px solid var(--border-subtle);margin:14px 0;" />
      <div class="form-group"><h4 class="form-label">PLATE CALCULATOR (Barbell: ${cfg.barbellWeight} ${cfg.weightUnit})</h4><div class="form-grid-2"><input type="number" id="plate-target" class="input mono" value="60" /><button class="btn btn-secondary" data-action="run-plate-calc">Compute Plates</button></div><div id="calc-plate-out" style="margin-top:8px;"></div></div>
      <hr style="border:0;border-top:1px solid var(--border-subtle);margin:14px 0;" />
      <div class="form-group"><h4 class="form-label">MANUAL REST TIMER</h4><div style="display:flex;flex-wrap:wrap;gap:6px;">${[30, 45, 60, 90, 120].map((s) => `<button class="btn btn-sm btn-secondary mono" data-action="quick-rest" data-sec="${s}">${s}s</button>`).join('')}</div></div>
    `);
  }

  async function openMatchModeModal() {
    const [protocols, workout] = await Promise.all([global.DB.db.matchProtocols.toArray(), getOrCreateWorkoutMeta(AppState.currentDate)]);
    const mp = protocols[0];
    if (!mp) return;
    const checks = workout.matchChecks || {};
    openModal(mp.name, `
      <div class="badge badge-amber" style="margin-bottom:10px;">${esc(mp.ruleNote)}</div>
      <h4 class="form-label">PRE-MATCH WARM-UP CHECKLIST</h4>
      ${(mp.preMatchSteps || []).map((st) => `<label style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border-subtle);cursor:pointer;"><input type="checkbox" ${checks[st.id] ? 'checked' : ''} data-action="toggle-match-step" data-step-id="${st.id}" /><span class="text-sm">${esc(st.label)}</span></label>`).join('')}
      <h4 class="form-label" style="margin-top:14px;">COURT CUES</h4>
      ${(mp.courtCues || []).map((c) => `<p class="text-sm" style="margin:4px 0;">• ${esc(c)}</p>`).join('')}
      <h4 class="form-label" style="margin-top:14px;">POST-MATCH DECOMPRESSION</h4>
      <p class="text-sm muted" style="margin:0 0 10px;">${esc(mp.postDecompressionNote)}</p>
      <button class="btn btn-primary" data-action="quick-rest" data-sec="${mp.postDecompressionSec || 60}"><i data-lucide="play"></i> Start ${mp.postDecompressionSec || 60}s Timer</button>
    `);
  }

  // ==========================================================================
  // GLOBAL ACTION DISPATCHER
  // ==========================================================================
  async function handleAction(action, el, e) {
    switch (action) {
      case 'switch-view': await switchView(el.getAttribute('data-view-id')); break;
      case 'close-modal': closeModal(); break;
      case 'open-quick-nav': document.getElementById('quick-nav-backdrop').classList.remove('hidden'); document.getElementById('quick-nav-drawer').classList.remove('hidden'); break;
      case 'close-quick-nav': document.getElementById('quick-nav-backdrop').classList.add('hidden'); document.getElementById('quick-nav-drawer').classList.add('hidden'); break;
      case 'scroll-to-ex': handleAction('close-quick-nav', el, e); document.getElementById(`ex-card-${el.getAttribute('data-ex-id')}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;

      // Direct Hide Log Widgets (with Undo!)
      case 'hide-log-widget': {
        e.stopPropagation();
        const w = el.getAttribute('data-widget');
        const map = {
          phase: { patch: { showPhaseWidget: false }, undo: { showPhaseWidget: true }, lbl: 'Phase banner hidden' },
          anchor: { patch: { anchorMode: 'off' }, undo: { anchorMode: 'card' }, lbl: 'Daily Anchor hidden' },
          match: { patch: { showMatchBanner: false }, undo: { showMatchBanner: true }, lbl: 'Match banner hidden' }
        }[w];
        if (map) {
          applyUIConfig(await global.DB.saveUIConfig(map.patch));
          await renderDailyLog();
          toast(map.lbl, 5500, async () => {
            applyUIConfig(await global.DB.saveUIConfig(map.undo));
            await renderDailyLog();
          });
        }
        break;
      }

      // Quick Athletic Activity
      case 'open-quick-activity': await openQuickActivityModal(); break;
      case 'save-quick-activity': await withLock('save-qa', saveQuickActivityFromModal); break;

      // Locked Collapsible Session Card Controls
      case 'toggle-session-expand': {
        if (e.target.closest('button')) return;
        const id = el.getAttribute('data-sess-id');
        AppState.expandedSessions[id] = !AppState.expandedSessions[id];
        await renderDailyLog();
        break;
      }
      case 'start-prescribed-workout': {
        const w = await getOrCreateWorkoutMeta(AppState.currentDate);
        const title = w.prescription?.title || "Coach Prescribed Plan";
        await startActiveWorkout(title, null, { fromPrescription: true });
        break;
      }
      case 'dismiss-prescription': {
        const w = await getOrCreateWorkoutMeta(AppState.currentDate);
        delete w.prescription;
        await global.DB.db.workouts.put(w);
        await global.DB.touchModified();
        await renderDailyLog();
        break;
      }
      case 'open-workout-timer':
        if (AppState.activeWorkout.running) {
          AppState.activeWorkout.minimized = false;
          persistActiveWorkout();
          await switchView('log');
        } else {
          openToolsModal();
        }
        break;
      case 'open-timer-sheet':
        openToolsModal();
        break;
      case 'start-freestyle-workout': await startActiveWorkout('Freestyle Workout'); break;
      case 'minimize-live-workout': AppState.activeWorkout.minimized = true; persistActiveWorkout(); await renderDailyLog(); break;
      case 'maximize-live-workout': AppState.activeWorkout.minimized = false; AppState.currentDate = AppState.activeWorkout.date; persistActiveWorkout(); await switchView('log'); break;
      case 'toggle-active-workout-pause':
        AppState.activeWorkout.paused = !AppState.activeWorkout.paused;
        persistActiveWorkout();
        if (AppState.activeWorkout.paused) global.TimerEngine.pauseWorkoutClock();
        else global.TimerEngine.startWorkoutClock();
        await renderDailyLog();
        break;
      case 'open-finish-workout-modal': await openFinishWorkoutModal(); break;
      case 'confirm-finish-workout': await confirmFinishWorkout(); break;
      case 'discard-active-workout': {
        const isReopen = Boolean(AppState.activeWorkout.reopened);
        const isPresc = Boolean(AppState.activeWorkout.fromPrescription);
        const msg = isReopen
          ? 'Close edit mode and return to the saved session?'
          : (isPresc
            ? 'Exit without saving? All checked sets will be reset to unchecked.'
            : 'Exit and discard this unsaved session? Sets logged in this session will be removed.');
        if (!confirm(msg)) return;

        const wkDate = AppState.activeWorkout.date;
        const wkSessId = AppState.activeWorkout.sessionId;
        global.TimerEngine.stop();
        global.TimerEngine.resetWorkoutClock();
        AppState.guidedFlow.activeSetId = null;
        AppState.guidedFlow.awaitingCheckSetId = null;

        if (!isReopen && wkDate) {
          const daySets = await global.DB.db.sets.where('date').equals(wkDate).toArray();
          const mine = daySets.filter((s) => !s.sessionId || s.sessionId === wkSessId);
          if (isPresc) {
            for (const s of mine) {
              s.completed = false;
              s.sessionId = null;
              await global.DB.db.sets.put(s);
            }
          } else {
            if (mine.length) await global.DB.db.sets.bulkDelete(mine.map((s) => s.id));
            const remaining = await global.DB.db.sets.where('date').equals(wkDate).toArray();
            const remainingExIds = new Set(remaining.map((s) => s.exerciseId));
            const w = await global.DB.db.workouts.get(wkDate);
            if (w) {
              w.exerciseOrder = (w.exerciseOrder || []).filter((id) => remainingExIds.has(id));
              await global.DB.db.workouts.put(w);
            }
          }
          await global.DB.touchModified();
        }

        AppState.activeWorkout.running = false;
        AppState.activeWorkout.minimized = false;
        AppState.activeWorkout.reopened = false;
        AppState.activeWorkout.fromPrescription = false;
        persistActiveWorkout();
        await renderDailyLog();
        toast(isReopen ? 'Closed edit mode' : 'Session discarded cleanly');
        break;
      }
      case 'reopen-session': {
        e.stopPropagation();
        const sess = await global.DB.db.sessions.get(el.getAttribute('data-sess-id'));
        if (sess) await startActiveWorkout(sess.name, sess);
        break;
      }
      case 'delete-session': {
        e.stopPropagation();
        const id = el.getAttribute('data-sess-id');
        const backupSess = await global.DB.db.sessions.get(id);
        const linkedSets = (await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray()).filter((s) => s.sessionId === id);
        await global.DB.db.sessions.delete(id);
        if (linkedSets.length) await global.DB.db.sets.bulkDelete(linkedSets.map((s) => s.id));
        await global.DB.touchModified();
        await renderDailyLog();
        if (backupSess) {
          toast('Session deleted', 6000, async () => {
            await global.DB.db.sessions.put(backupSess);
            if (linkedSets.length) await global.DB.db.sets.bulkPut(linkedSets);
            await global.DB.touchModified();
            await renderDailyLog();
          });
        }
        break;
      }
      case 'save-day-as-routine': {
        e.stopPropagation();
        const name = prompt('Name for this Routine Day:', `Workout ${AppState.currentDate}`);
        if (!name) return;
        const [w, daySets, progs] = await Promise.all([
          getOrCreateWorkoutMeta(AppState.currentDate),
          global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'),
          global.DB.db.routines.orderBy('sortOrder').toArray()
        ]);
        const exIds = [...new Set([...(w.exerciseOrder || []), ...daySets.map((s) => s.exerciseId)])];
        const items = exIds.map((exId) => ({
          exerciseId: exId, mode: 'predefined', supersetGroup: w.supersets?.[exId] || null,
          presetSets: daySets.filter((s) => s.exerciseId === exId).map((s) => ({
            weight: s.weight, reps: s.reps, bandId: s.bandId, holdSec: s.holdSec, durationMin: s.durationMin,
            breaths: s.breaths, distance: s.distance, timeSec: s.timeSec, rir: s.rir, rpe: s.rpe, customVal: s.customVal, side: s.side
          }))
        }));
        const targetProg = progs[0] || { id: global.DB.uid('prog'), name: 'Saved Workouts', sortOrder: 1, days: [] };
        targetProg.days = [...(targetProg.days || []), { id: global.DB.uid('day'), name: name.trim(), dayHint: 'Custom', sortOrder: (targetProg.days?.length || 0) + 1, items }];
        await global.DB.db.routines.put(targetProg);
        await global.DB.touchModified();
        toast(`Saved "${name}" to ${targetProg.name}`);
        break;
      }

      // Live Mode Inline Steppers
      case 'inline-step': {
        const s = await global.DB.db.sets.get(el.getAttribute('data-set-id'));
        const field = el.getAttribute('data-field'), delta = Number(el.getAttribute('data-delta')) || 0;
        if (s) { s[field] = Math.max(0, Number(((Number(s[field]) || 0) + delta).toFixed(2))); await global.DB.db.sets.put(s); await global.DB.touchModified(); await renderDailyLog(); }
        break;
      }
      case 'inline-toggle-side': {
        const s = await global.DB.db.sets.get(el.getAttribute('data-set-id'));
        if (s) { s.side = s.side === 'L' ? 'R' : 'L'; await global.DB.db.sets.put(s); await global.DB.touchModified(); await renderDailyLog(); }
        break;
      }
      case 'copy-ghost-set': {
        const s = await global.DB.db.sets.get(el.getAttribute('data-set-id'));
        if (s) {
          if (el.getAttribute('data-prev-w') !== '') s.weight = Number(el.getAttribute('data-prev-w'));
          if (el.getAttribute('data-prev-r') !== '') s.reps = Number(el.getAttribute('data-prev-r'));
          if (el.getAttribute('data-prev-h') !== '') s.holdSec = Number(el.getAttribute('data-prev-h'));
          if (el.getAttribute('data-prev-d') !== '') s.distance = Number(el.getAttribute('data-prev-d'));
          if (el.getAttribute('data-prev-c') !== '') s.customVal = Number(el.getAttribute('data-prev-c'));
          if (el.getAttribute('data-prev-b')) s.bandId = el.getAttribute('data-prev-b');
          await global.DB.db.sets.put(s); await global.DB.touchModified(); await renderDailyLog();
        }
        break;
      }
      case 'quick-add-blank-set': {
        const exId = el.getAttribute('data-ex-id');
        const daySets = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();
        const sameEx = daySets.filter((x) => x.exerciseId === exId);
        const last = sameEx[sameEx.length - 1] || {};
        await global.DB.db.sets.put({
          id: global.DB.uid('set'), date: AppState.currentDate,
          sessionId: AppState.activeWorkout.running ? AppState.activeWorkout.sessionId : null,
          exerciseId: exId, sortOrder: daySets.length + 1,
          setType: 'N', side: last.side || null, weight: last.weight ?? null, reps: last.reps ?? null,
          bandId: last.bandId || null, distance: last.distance ?? null, timeSec: last.timeSec ?? null,
          durationMin: last.durationMin ?? null, holdSec: last.holdSec ?? null, breaths: last.breaths ?? null,
          rir: last.rir ?? null, rpe: last.rpe ?? null, customVal: last.customVal ?? null,
          qualityTags: [], comment: '', completed: false
        });
        await global.DB.touchModified();
        await renderDailyLog();
        break;
      }

      // 2-Level Routines
      case 'select-program': AppState.selectedProgramId = el.getAttribute('data-prog-id'); await renderRoutinesView(); break;
      case 'open-program-editor': {
        const pId = el.getAttribute('data-prog-id'), prog = pId ? await global.DB.db.routines.get(pId) : null;
        openModal(prog ? 'Edit Routine' : 'New Routine', `<form id="prog-ed-form" data-prog-id="${prog?.id || ''}"><div class="form-group"><label class="form-label">Routine Name</label><input name="name" class="input" value="${esc(prog?.name || '')}" required /></div></form>`, `${prog ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-program" data-prog-id="${prog.id}">Delete</button>` : ''}<button class="btn btn-primary" data-action="save-program-form">Save</button>`);
        break;
      }
      case 'save-program-form': { const form = document.getElementById('prog-ed-form'), name = (new FormData(form).get('name') || '').trim(); if (!name) return; const id = form.getAttribute('data-prog-id') || global.DB.uid('prog'), ex = await global.DB.db.routines.get(id); await global.DB.db.routines.put({ id, name, sortOrder: ex ? ex.sortOrder : 99, days: ex ? ex.days : [] }); AppState.selectedProgramId = id; await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }
      case 'delete-program': if (!confirm('Delete entire Routine?')) return; await global.DB.db.routines.delete(el.getAttribute('data-prog-id')); AppState.selectedProgramId = null; await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break;
      case 'open-day-editor': { const progId = el.getAttribute('data-prog-id'), dayId = el.getAttribute('data-day-id'), prog = await global.DB.db.routines.get(progId), day = dayId ? prog?.days?.find((d) => d.id === dayId) : null; openModal(day ? 'Edit Day' : 'Add Day', `<form id="day-ed-form" data-prog-id="${progId}" data-day-id="${dayId || ''}"><div class="form-group"><label class="form-label">Day Name</label><input name="name" class="input" value="${esc(day?.name || '')}" required /></div><div class="form-group"><label class="form-label">Tag / Hint</label><input name="dayHint" class="input" value="${esc(day?.dayHint || '')}" /></div></form>`, `${day ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-routine-day" data-prog-id="${progId}" data-day-id="${dayId}">Delete Day</button>` : ''}<button class="btn btn-primary" data-action="save-day-form">Save</button>`); break; }
      case 'save-day-form': { const form = document.getElementById('day-ed-form'), fd = new FormData(form), prog = await global.DB.db.routines.get(form.getAttribute('data-prog-id')), dayId = form.getAttribute('data-day-id'), name = (fd.get('name') || '').trim(); if (!prog || !name) return; prog.days = prog.days || []; if (dayId) prog.days = prog.days.map((d) => d.id === dayId ? { ...d, name, dayHint: (fd.get('dayHint') || '').trim() } : d); else prog.days.push({ id: global.DB.uid('day'), name, dayHint: (fd.get('dayHint') || '').trim(), sortOrder: prog.days.length + 1, items: [] }); await global.DB.db.routines.put(prog); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }
      case 'delete-routine-day': { const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id')); if (prog) { prog.days = (prog.days || []).filter((d) => d.id !== el.getAttribute('data-day-id')); await global.DB.db.routines.put(prog); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); } break; }
      case 'move-routine-day': { const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id')), idx = Number(el.getAttribute('data-day-idx')), dir = Number(el.getAttribute('data-dir')); if (prog?.days && idx + dir >= 0 && idx + dir < prog.days.length) { const [m] = prog.days.splice(idx, 1); prog.days.splice(idx + dir, 0, m); await global.DB.db.routines.put(prog); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'open-add-ex-to-day': await openCategorizedPickerForDay(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id')); break;
      case 'pick-ex-for-day': await openDayItemConfigModal(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id'), el.getAttribute('data-ex-id'), null); break;
      case 'open-day-item-config': { const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id')), day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id')), idx = Number(el.getAttribute('data-item-idx')); if (day?.items?.[idx]) await openDayItemConfigModal(prog.id, day.id, day.items[idx].exerciseId, idx); break; }
      case 'add-preset-row': {
        const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id')), bands = await global.DB.db.bands.orderBy('sortOrder').toArray(), wrap = document.getElementById('dic-preset-rows');
        if (!ex || !wrap) return;
        const t = ex.tracking || { weight: true, reps: true }, idx = wrap.querySelectorAll('.preset-set-row').length;
        const div = document.createElement('div'); div.className = 'preset-set-row';
        div.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:var(--bg-input);border-radius:8px;margin-bottom:6px;';
        div.innerHTML = `<span class="badge mono">#${idx + 1}</span>${ex.unilateralMode === 'split_lr' ? `<select class="select-sm ps-side"><option value="R">R</option><option value="L">L</option></select>` : ''}${t.weight ? `<input type="number" step="0.5" class="input mono text-xs ps-weight" style="width:72px;padding:6px;" placeholder="kg" />` : ''}${t.band ? `<select class="select-sm ps-band"><option value="">Band</option>${bands.map((b) => `<option value="${b.id}">${esc(b.name.split(' ')[0])}</option>`).join('')}</select>` : ''}${t.reps ? `<input type="number" class="input mono text-xs ps-reps" style="width:66px;padding:6px;" placeholder="reps" />` : ''}${t.durationMin ? `<input type="number" class="input mono text-xs ps-dur" style="width:72px;padding:6px;" placeholder="min" />` : ''}${t.hold ? `<input type="number" class="input mono text-xs ps-hold" style="width:72px;padding:6px;" placeholder="sec" />` : ''}${t.breaths ? `<input type="number" class="input mono text-xs ps-breaths" style="width:72px;padding:6px;" placeholder="br" />` : ''}${t.distance ? `<input type="number" class="input mono text-xs ps-dist" style="width:72px;padding:6px;" placeholder="m" />` : ''}${t.custom ? `<input type="number" step="0.5" class="input mono text-xs ps-custom" style="width:72px;padding:6px;" placeholder="${esc(ex.customUnit || 'cm')}" />` : ''}${t.rir ? `<input type="number" step="0.5" class="input mono text-xs ps-rir" style="width:60px;padding:6px;" placeholder="RIR" />` : ''}${t.rpe ? `<input type="number" step="0.5" class="input mono text-xs ps-rpe" style="width:60px;padding:6px;" placeholder="RPE" />` : ''}<button type="button" class="icon-btn xs danger" onclick="this.closest('.preset-set-row').remove()">×</button>`;
        wrap.appendChild(div);
        break;
      }
      case 'save-day-item-config': {
        const form = document.getElementById('day-item-config-form'), progId = form.getAttribute('data-prog-id'), dayId = form.getAttribute('data-day-id'), exId = form.getAttribute('data-ex-id'), itemIdxRaw = form.getAttribute('data-item-idx');
        const mode = document.getElementById('dic-mode-select').value, rows = [...document.querySelectorAll('#dic-preset-rows .preset-set-row')];
        const nv = (r, cls) => { const v = r.querySelector(cls)?.value; return v === '' || v == null ? null : Number(v); };
        const presetSets = mode === 'predefined' ? rows.map((r) => ({ side: r.querySelector('.ps-side')?.value || null, weight: nv(r, '.ps-weight'), bandId: r.querySelector('.ps-band')?.value || null, reps: nv(r, '.ps-reps'), durationMin: nv(r, '.ps-dur'), holdSec: nv(r, '.ps-hold'), breaths: nv(r, '.ps-breaths'), distance: nv(r, '.ps-dist'), customVal: nv(r, '.ps-custom'), rir: nv(r, '.ps-rir'), rpe: nv(r, '.ps-rpe') })) : [];
        const prog = await global.DB.db.routines.get(progId), day = prog?.days?.find((d) => d.id === dayId);
        if (day) { day.items = day.items || []; const ni = { exerciseId: exId, mode, supersetGroup: null, presetSets }; if (itemIdxRaw !== '') day.items[Number(itemIdxRaw)] = ni; else day.items.push(ni); await global.DB.db.routines.put(prog); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); toast('Saved'); }
        break;
      }
      case 'move-day-item': { const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id')), day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id')), idx = Number(el.getAttribute('data-item-idx')), dir = Number(el.getAttribute('data-dir')); if (day && idx + dir >= 0 && idx + dir < day.items.length) { const [m] = day.items.splice(idx, 1); day.items.splice(idx + dir, 0, m); await global.DB.db.routines.put(prog); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'remove-day-item': { const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id')), day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id')); if (day) { day.items.splice(Number(el.getAttribute('data-item-idx')), 1); await global.DB.db.routines.put(prog); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'start-routine-day': await startRoutineDay(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id')); break;
      case 'open-load-routine': {
        const progs = await global.DB.db.routines.orderBy('sortOrder').toArray();
        openModal('Start Workout from Routine', progs.map((p) => `<div style="margin-bottom:12px;"><div class="form-label">${esc(p.name)}</div>${(p.days || []).map((d) => `<div class="card" style="padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><strong>${esc(d.name)}</strong><div class="text-xs muted">${(d.items || []).length} exercises</div></div><button class="btn btn-sm btn-primary" data-action="start-routine-day" data-prog-id="${p.id}" data-day-id="${d.id}"><i data-lucide="play"></i> Start</button></div>`).join('')}</div>`).join(''));
        break;
      }

      // Date Navigation
      case 'date-prev': AppState.currentDate = shiftDate(AppState.currentDate, -1); await renderDailyLog(); break;
      case 'date-next': AppState.currentDate = shiftDate(AppState.currentDate, 1); await renderDailyLog(); break;
      case 'date-today': AppState.currentDate = global.DB.todayISO(); await renderDailyLog(); break;
      case 'jump-to-date': AppState.currentDate = el.getAttribute('data-date'); await switchView('log'); break;
      case 'select-cal-date': AppState.calSelectedDate = el.getAttribute('data-date'); await renderAnalyticsView(); break;
      case 'open-date-picker': openModal('Jump to Date', `<form><input type="date" id="jump-date-input" class="input mono" value="${AppState.currentDate}" /></form>`, `<button class="btn btn-primary" data-action="confirm-date-picker">Go</button>`); break;
      case 'confirm-date-picker': { const v = document.getElementById('jump-date-input')?.value; if (v) { AppState.currentDate = v; closeModal(); await renderDailyLog(); } break; }

      // Timers
      case 'timer-minus': global.TimerEngine.adjustSeconds(-10); break;
      case 'timer-plus': global.TimerEngine.adjustSeconds(10); break;
      case 'timer-toggle': global.TimerEngine.togglePause(); break;
      case 'timer-stop': global.TimerEngine.stop(); break;
      case 'quick-rest': global.TimerEngine.startPreset({ mode: 'rest', title: 'Rest', cycles: 1, phases: [{ name: 'Rest Between Sets', sec: Number(el.getAttribute('data-sec')) || 60, tone: 'amber' }] }); closeModal(); break;
      case 'start-rest-for-ex': { const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id')); if (ex) global.TimerEngine.startPreset({ mode: 'rest', title: `Rest`, cycles: 1, phases: [{ name: `Rest (${ex.name.slice(0, 14)})`, sec: ex.defaultRestSec || 60, tone: 'amber' }] }); break; }
      case 'run-ex-timer': { e.stopPropagation(); const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id')); if (ex?.timerPreset) { global.TimerEngine.startPreset({ ...ex.timerPreset, title: ex.name }); closeModal(); } break; }

      // Anchor & Match
      case 'toggle-anchor-pill': { if (e.target.closest('button')) return; const w = await getOrCreateWorkoutMeta(AppState.currentDate), slot = el.getAttribute('data-slot'), exId = el.getAttribute('data-ex-id'); w[slot] = w[slot] || {}; w[slot][exId] = !w[slot][exId]; await global.DB.db.workouts.put(w); await global.DB.syncAnchorPillSet(AppState.currentDate, slot, exId, w[slot][exId]); await global.DB.touchModified(); await renderDailyLog(); break; }
      case 'log-anchor-as-sets': { const progs = await global.DB.db.routines.toArray(); for (const p of progs) { const d = (p.days || []).find((x) => x.id === 'rt_anchor'); if (d) { await startRoutineDay(p.id, d.id); return; } } toast('Anchor routine not found'); break; }
      case 'open-match-mode': await openMatchModeModal(); break;
      case 'toggle-match-step': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); w.matchChecks = w.matchChecks || {}; w.matchChecks[el.getAttribute('data-step-id')] = el.checked; await global.DB.db.workouts.put(w); await global.DB.touchModified(); await renderDailyLog(); break; }

      // Add Exercise & Sets
      case 'open-add-exercise': {
        const [exercises, categories] = await Promise.all([global.DB.db.exercises.orderBy('name').toArray(), global.DB.db.categories.toArray()]);
        const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
        openModal('Add Exercise to Workout', `<div class="search-box" style="margin-bottom:10px;"><i data-lucide="search"></i><input type="text" id="picker-ex-search" placeholder="Search exercises..." /></div><div style="max-height:55dvh;overflow-y:auto;">${exercises.map((ex) => `<div class="picker-row" data-search="${esc(ex.name.toLowerCase())}" style="display:flex;justify-content:space-between;align-items:center;padding:9px 8px;border-bottom:1px solid var(--border-subtle);cursor:pointer;" data-action="quick-add-to-log" data-ex-id="${ex.id}"><span style="display:flex;align-items:center;gap:8px;"><span class="cat-dot" style="background:${catMap[ex.categoryId]?.color || '#14B8A6'}"></span><strong>${esc(ex.name)}</strong></span><span class="text-xs muted">${esc(catMap[ex.categoryId]?.name || '')}</span></div>`).join('')}</div>`, `<button class="btn btn-secondary" data-action="open-exercise-editor">+ Create New Exercise</button>`);
        break;
      }
      case 'quick-add-to-log': {
        const exId = el.getAttribute('data-ex-id'), w = await getOrCreateWorkoutMeta(AppState.currentDate);
        if (!w.exerciseOrder.includes(exId)) { w.exerciseOrder.push(exId); await global.DB.db.workouts.put(w); await global.DB.touchModified(); }
        if (AppState.activeWorkout.running) {
          AppState.activeWorkout.extraExerciseIds = [...new Set([...(AppState.activeWorkout.extraExerciseIds || []), exId])];
          persistActiveWorkout();
        }
        closeModal();
        if (AppState.view !== 'log') await switchView('log');
        if (AppState.activeWorkout.running && !AppState.activeWorkout.minimized) await handleAction('quick-add-blank-set', { getAttribute: () => exId }, e);
        else { await renderDailyLog(); await openSetModal(exId); }
        break;
      }
      case 'open-add-set': await openSetModal(el.getAttribute('data-ex-id'), null); break;
      case 'edit-set': if (e.target.closest('[data-action="toggle-set-complete"]')) return; await openSetModal(el.getAttribute('data-ex-id'), el.getAttribute('data-set-id')); break;
      case 'start-guided-set':
        e.stopPropagation();
        await startGuidedSetForEx(el.getAttribute('data-ex-id'), el.getAttribute('data-set-id') || null);
        break;
      case 'toggle-set-complete': {
        e.stopPropagation();
        global.TimerEngine.unlockAudio();
        const s = await global.DB.db.sets.get(el.getAttribute('data-set-id'));
        if (s) {
          s.completed = !s.completed;
          await global.DB.db.sets.put(s);
          await global.DB.touchModified();

          if (AppState.guidedFlow.awaitingCheckSetId === s.id) AppState.guidedFlow.awaitingCheckSetId = null;
          if (AppState.guidedFlow.activeSetId === s.id) {
            AppState.guidedFlow.activeSetId = null;
            global.TimerEngine.stop();
          }

          if (s.completed && AppState.activeWorkout.running) {
            const [ex, daySets] = await Promise.all([
              global.DB.db.exercises.get(s.exerciseId),
              global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder')
            ]);
            const sessId = AppState.activeWorkout.sessionId;
            const exSets = daySets.filter((x) => x.exerciseId === s.exerciseId && (!sessId || !x.sessionId || x.sessionId === sessId));
            const nextSet = exSets.find((x) => !x.completed);

            if (!nextSet) {
              global.TimerEngine.stop();
              global.TimerEngine.playExerciseComplete();
              const nextOther = daySets.find((x) => x.exerciseId !== s.exerciseId && !x.completed && (!sessId || !x.sessionId || x.sessionId === sessId));
              if (nextOther) {
                const nextEx = await global.DB.db.exercises.get(nextOther.exerciseId);
                toast(`✓ ${ex ? ex.name : 'Exercise'} complete! Next: ${nextEx ? nextEx.name : 'Next exercise'} — tap ▶ Start`, 4200);
                setTimeout(() => {
                  document.getElementById(`ex-card-${nextOther.exerciseId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 250);
              } else {
                toast(`✓ ${ex ? ex.name : 'Exercise'} complete! All sets done — tap Finish`, 4200);
              }
            } else if (AppState.uiConfig.autoStartRestTimer !== false && ex) {
              const restSec = Number(ex.defaultRestSec) > 0 ? Number(ex.defaultRestSec) : 15;
              const nextIdx = exSets.findIndex((x) => x.id === nextSet.id) + 1;
              const timed = isTimedExercise(ex, nextSet);
              global.TimerEngine.startRestThenChain({
                title: ex.name,
                restSec,
                nextLabel: `Set ${nextIdx}/${exSets.length}`,
                onRestDone: () => {
                  if (timed && AppState.activeWorkout.running) {
                    startGuidedSetForEx(ex.id, nextSet.id);
                  } else {
                    toast(`Rest done — Set ${nextIdx} ready!`, 3000);
                  }
                }
              });
            }
          }
          await renderDailyLog();
        }
        break;
      }
      case 'toggle-modal-chip': el.classList.toggle('active'); break;
      case 'save-set-form': await withLock('save-set', saveSetFromModal); break;
      case 'delete-set': { const id = el.getAttribute('data-set-id'), b = await global.DB.db.sets.get(id); await global.DB.db.sets.delete(id); await global.DB.touchModified(); closeModal(); await renderDailyLog(); if (b) toast('Set deleted', 5500, async () => { await global.DB.db.sets.put(b); await global.DB.touchModified(); await renderDailyLog(); }); break; }

      // Exercise Card & Day Actions
      case 'inspect-exercise': await renderSideInspector(el.getAttribute('data-ex-id')); if (window.innerWidth < 900) await openDossierModal(el.getAttribute('data-ex-id')); break;
      case 'open-dossier-card': await openDossierModal(el.getAttribute('data-ex-id')); break;
      case 'open-ex-card-menu': { const exId = el.getAttribute('data-ex-id'); openModal('Exercise Options', `<div style="display:flex;flex-direction:column;gap:8px;"><div class="form-grid-2"><button class="btn btn-secondary" data-action="move-log-ex" data-ex-id="${exId}" data-dir="-1">↑ Move Up</button><button class="btn btn-secondary" data-action="move-log-ex" data-ex-id="${exId}" data-dir="1">↓ Move Down</button></div><button class="btn btn-secondary" data-action="open-exercise-editor" data-ex-id="${exId}">Edit Exercise / Media / Timer</button><button class="btn btn-secondary" data-action="start-rest-for-ex" data-ex-id="${exId}">Start Manual Rest Timer</button><button class="btn btn-secondary" data-action="toggle-superset" data-ex-id="${exId}">Toggle Superset</button><button class="btn btn-danger" data-action="remove-ex-from-day" data-ex-id="${exId}">Remove From Today</button></div>`); break; }
      case 'move-log-ex': { const exId = el.getAttribute('data-ex-id'), dir = Number(el.getAttribute('data-dir')), w = await getOrCreateWorkoutMeta(AppState.currentDate), idx = (w.exerciseOrder || []).indexOf(exId); if (idx >= 0 && idx + dir >= 0 && idx + dir < w.exerciseOrder.length) { const [m] = w.exerciseOrder.splice(idx, 1); w.exerciseOrder.splice(idx + dir, 0, m); await global.DB.db.workouts.put(w); await global.DB.touchModified(); closeModal(); await renderDailyLog(); } break; }
      case 'toggle-superset': { const exId = el.getAttribute('data-ex-id'), w = await getOrCreateWorkoutMeta(AppState.currentDate); w.supersets = w.supersets || {}; w.supersets[exId] = w.supersets[exId] ? null : 'A'; await global.DB.db.workouts.put(w); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }
      case 'remove-ex-from-day': { const exId = el.getAttribute('data-ex-id'), w = await getOrCreateWorkoutMeta(AppState.currentDate); w.exerciseOrder = (w.exerciseOrder || []).filter((id) => id !== exId); await global.DB.db.workouts.put(w); const ds = await global.DB.db.sets.where({ date: AppState.currentDate, exerciseId: exId }).toArray(); await global.DB.db.sets.bulkDelete(ds.map((s) => s.id)); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }
      case 'open-day-actions': openModal(`Workout Actions · ${AppState.currentDate}`, `<div style="display:flex;flex-direction:column;gap:8px;"><button class="btn btn-secondary" data-action="edit-workout-comment">Add / Edit Workout Comment</button><button class="btn btn-secondary" data-action="save-day-as-routine">Save Today as Routine</button><button class="btn btn-secondary" data-action="share-workout-text">Copy Formatted Text</button><button class="btn btn-primary" data-action="share-workout-png">Download Summary PNG</button><button class="btn btn-secondary" data-action="copy-workout-to-today">Copy This Day to Today</button><button class="btn btn-danger" data-action="clear-day-workout">Clear Entire Day</button></div>`); break;
      case 'edit-workout-comment': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); openModal('Workout Comment', `<form><textarea id="day-comment-input" class="textarea">${esc(w.comment || '')}</textarea></form>`, `<button class="btn btn-primary" data-action="save-workout-comment">Save</button>`); break; }
      case 'save-workout-comment': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); w.comment = (document.getElementById('day-comment-input')?.value || '').trim(); await global.DB.db.workouts.put(w); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }
      case 'share-workout-text': { const [sets, exercises, bands] = await Promise.all([global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'), global.DB.db.exercises.toArray(), global.DB.db.bands.toArray()]); const exMap = Object.fromEntries(exercises.map((x) => [x.id, x])), bandMap = Object.fromEntries(bands.map((b) => [b.id, b])); const lines = [`KineticOS Workout · ${AppState.currentDate}`, '']; const byEx = {}; for (const s of sets) (byEx[s.exerciseId] ||= []).push(s); for (const [id, list] of Object.entries(byEx)) { lines.push(`# ${exMap[id]?.name || id}`); list.forEach((s, i) => lines.push(`  ${i + 1}. ${formatSetBrief(s, bandMap, exMap[id])}`)); } await copyText(lines.join('\n')); closeModal(); break; }
      case 'share-workout-png': { const a = document.createElement('a'); a.href = await global.AnalyticsEngine.generateWorkoutCardPNG(AppState.currentDate); a.download = `KineticOS_${AppState.currentDate}.png`; a.click(); toast('PNG downloaded'); closeModal(); break; }
      case 'copy-workout-to-today': { const today = global.DB.todayISO(), srcSets = await global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'), targetW = await getOrCreateWorkoutMeta(today); const cloned = srcSets.map((s) => { if (!targetW.exerciseOrder.includes(s.exerciseId)) targetW.exerciseOrder.push(s.exerciseId); return { ...s, id: global.DB.uid('set'), sessionId: null, date: today, completed: false }; }); if (cloned.length) await global.DB.db.sets.bulkPut(cloned); await global.DB.db.workouts.put(targetW); await global.DB.touchModified(); AppState.currentDate = today; closeModal(); await renderDailyLog(); toast('Copied to Today'); break; }
      case 'clear-day-workout': { if (!confirm(`Clear all sets and sessions on ${AppState.currentDate}?`)) return; const ds = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray(), ss = await global.DB.db.sessions.where('date').equals(AppState.currentDate).toArray(); await global.DB.db.sets.bulkDelete(ds.map((s) => s.id)); await global.DB.db.sessions.bulkDelete(ss.map((s) => s.id)); await global.DB.db.workouts.delete(AppState.currentDate); await global.DB.touchModified(); closeModal(); await renderDailyLog(); toast('Day cleared'); break; }

      // Exercise / Category / Phase / Match CRUD (Orphan-Clean Delete!)
      case 'open-exercise-editor': await openExerciseEditorModal(el.getAttribute('data-ex-id') || null); break;
      case 'save-exercise-form': await saveExerciseFromModal(); break;
      case 'delete-exercise': if (!confirm('Delete exercise and clean it from routines?')) return; await global.DB.deleteExerciseClean(el.getAttribute('data-ex-id')); closeModal(); if (AppState.view === 'routines') await renderRoutinesView(); else await renderDailyLog(); toast('Exercise deleted'); break;
      case 'toggle-ex-fav': { const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id')); if (ex) { ex.isFavorite = !ex.isFavorite; await global.DB.db.exercises.put(ex); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'search-online-exercise': { const q = (document.getElementById('online-ex-query')?.value || '').trim(), out = document.getElementById('online-ex-results'); if (!q || !out) return; if (!navigator.onLine) { out.innerHTML = '<span class="text-xs muted">Offline.</span>'; return; } out.innerHTML = '<span class="text-xs muted">Searching...</span>'; try { const data = await (await fetch(`https://wger.de/api/v2/exercise/search/?term=${encodeURIComponent(q)}&language=english`)).json(); out.innerHTML = (data.suggestions || []).slice(0, 5).map((item) => `<div style="display:flex;justify-content:space-between;padding:5px;border:1px solid var(--border-subtle);border-radius:6px;margin-bottom:4px;"><span class="text-sm">${esc(item.value)}</span><button type="button" class="btn btn-sm btn-primary" data-action="apply-online-ex" data-name="${esc(item.value)}" data-img="${esc(item.data?.image ? (item.data.image.startsWith('http') ? item.data.image : 'https://wger.de' + item.data.image) : '')}">Use</button></div>`).join('') || '<span class="text-xs muted">No matches.</span>'; } catch { out.innerHTML = '<span class="text-xs muted">Fetch failed.</span>'; } break; }
      case 'apply-online-ex': document.getElementById('ex-ed-name').value = el.getAttribute('data-name') || ''; if (el.getAttribute('data-img')) { document.getElementById('ex-ed-media-type').value = 'url'; document.getElementById('ex-ed-media-val').value = el.getAttribute('data-img'); } toast('Filled'); break;

      case 'open-category-editor': { const c = el.getAttribute('data-cat-id') ? await global.DB.db.categories.get(el.getAttribute('data-cat-id')) : null; openModal(c ? 'Edit Category' : 'New Category', `<form id="cat-ed-form" data-cat-id="${c?.id || ''}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(c?.name || '')}" /></div><div class="form-group"><label class="form-label">Colour</label><input type="color" name="color" class="input" style="height:40px;" value="${c?.color || '#14B8A6'}" /></div></form>`, `<button class="btn btn-primary" data-action="save-category-form">Save</button>`); break; }
      case 'save-category-form': { const form = document.getElementById('cat-ed-form'), fd = new FormData(form); if (!fd.get('name')?.trim()) return; await global.DB.db.categories.put({ id: form.getAttribute('data-cat-id') || global.DB.uid('cat'), name: fd.get('name').trim(), color: fd.get('color') || '#14B8A6', sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }
      case 'delete-category': await global.DB.db.categories.delete(el.getAttribute('data-cat-id')); await global.DB.touchModified(); await renderRoutinesView(); break;
      case 'set-active-phase': { const id = el.getAttribute('data-ph-id'); for (const p of await global.DB.db.phases.toArray()) { p.active = p.id === id; await global.DB.db.phases.put(p); } await global.DB.touchModified(); await renderRoutinesView(); break; }
      case 'toggle-milestone': { const p = await global.DB.db.phases.get(el.getAttribute('data-ph-id')), msId = el.getAttribute('data-ms-id'); if (p) { p.milestones = (p.milestones || []).map((m) => m.id === msId ? { ...m, done: el.checked } : m); await global.DB.db.phases.put(p); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'open-phase-editor': { e.stopPropagation(); const p = el.getAttribute('data-ph-id') ? await global.DB.db.phases.get(el.getAttribute('data-ph-id')) : null; openModal(p ? 'Edit Phase' : 'New Phase', `<form id="phase-ed-form" data-ph-id="${p?.id || ''}"><div class="form-grid-2"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(p?.name || '')}" /></div><div class="form-group"><label class="form-label">Timeframe</label><input name="months" class="input" value="${esc(p?.months || '')}" /></div></div><div class="form-group"><label class="form-label">Objective</label><textarea name="objective" class="textarea">${esc(p?.objective || '')}</textarea></div><div class="form-group"><label class="form-label">Loading Note</label><input name="loadingNote" class="input" value="${esc(p?.loadingNote || '')}" /></div><div class="form-group"><label class="form-label">Milestones (one per line)</label><textarea name="milestones" class="textarea">${esc((p?.milestones || []).map((m) => m.label).join('\n'))}</textarea></div></form>`, `<button class="btn btn-primary" data-action="save-phase-form">Save</button>`); break; }
      case 'save-phase-form': { const form = document.getElementById('phase-ed-form'), fd = new FormData(form), id = form.getAttribute('data-ph-id') || global.DB.uid('ph'), ex = await global.DB.db.phases.get(id); await global.DB.db.phases.put({ id, name: fd.get('name').trim() || 'Phase', months: fd.get('months').trim(), active: ex ? ex.active : false, sortOrder: ex ? ex.sortOrder : 99, objective: fd.get('objective').trim(), loadingNote: fd.get('loadingNote').trim(), milestones: (fd.get('milestones') || '').split('\n').map((s) => s.trim()).filter(Boolean).map((label, i) => ({ id: ex?.milestones?.[i]?.id || global.DB.uid('ms'), label, done: ex?.milestones?.[i]?.done || false })) }); await global.DB.touchModified(); closeModal(); if (AppState.view === 'log') await renderDailyLog(); else await renderRoutinesView(); break; }
      case 'delete-phase': await global.DB.db.phases.delete(el.getAttribute('data-ph-id')); await global.DB.touchModified(); await renderRoutinesView(); break;
      case 'open-match-editor': { e.stopPropagation(); const mp = (await global.DB.db.matchProtocols.toArray())[0] || { id: 'mp_volleyball', name: 'Match Protocol', ruleNote: '', preMatchSteps: [], courtCues: [], postDecompressionSec: 60, postDecompressionNote: '' }; openModal('Edit Match Protocol', `<form id="mp-ed-form" data-mp-id="${mp.id}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(mp.name)}" /></div><div class="form-group"><label class="form-label">Rule Note</label><input name="ruleNote" class="input" value="${esc(mp.ruleNote)}" /></div><div class="form-group"><label class="form-label">Pre-Match Steps</label><textarea name="steps" class="textarea">${esc((mp.preMatchSteps || []).map((s) => s.label).join('\n'))}</textarea></div><div class="form-group"><label class="form-label">Court Cues</label><textarea name="cues" class="textarea">${esc((mp.courtCues || []).join('\n'))}</textarea></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Timer (s)</label><input type="number" name="sec" class="input mono" value="${mp.postDecompressionSec || 60}" /></div><div class="form-group"><label class="form-label">Note</label><input name="note" class="input" value="${esc(mp.postDecompressionNote || '')}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-match-form">Save</button>`); break; }
      case 'save-match-form': { const form = document.getElementById('mp-ed-form'), fd = new FormData(form); await global.DB.db.matchProtocols.put({ id: form.getAttribute('data-mp-id') || 'mp_volleyball', name: fd.get('name').trim(), ruleNote: fd.get('ruleNote').trim(), preMatchSteps: fd.get('steps').split('\n').map((s) => s.trim()).filter(Boolean).map((label, i) => ({ id: `pm_${i + 1}`, label })), courtCues: fd.get('cues').split('\n').map((s) => s.trim()).filter(Boolean), postDecompressionSec: Number(fd.get('sec')) || 60, postDecompressionNote: fd.get('note').trim() }); await global.DB.touchModified(); closeModal(); if (AppState.view === 'log') await renderDailyLog(); else await renderRoutinesView(); break; }

      // Atlas Actions (Including Direct Jump to Progress Graph!)
      case 'atlas-zoom-in': global.AnatomyAtlas.adjustZoom(0.25); break;
      case 'atlas-zoom-out': global.AnatomyAtlas.adjustZoom(-0.25); break;
      case 'atlas-zoom-reset': global.AnatomyAtlas.resetZoom(); break;
      case 'jump-to-ex-graph': {
        const exId = el.getAttribute('data-ex-id');
        AppState.graphExerciseId = exId;
        AppState.subtabs.analytics = 'graphs-view';
        await switchView('analytics');
        break;
      }
      case 'atlas-assign-modal': { const sId = el.getAttribute('data-struct-id'), st = global.AnatomyAtlas.STRUCT_MAP[sId], exercises = await global.DB.db.exercises.orderBy('name').toArray(); openModal(`Assign → ${st?.name || sId}`, `<form id="atlas-assign-form" data-struct-id="${sId}"><div class="form-group"><label class="form-label">Exercise</label><select name="exerciseId" class="select">${exercises.map((ex) => `<option value="${ex.id}">${esc(ex.name)}</option>`).join('')}</select></div><div class="form-group"><label class="form-label">Role</label><select name="role" class="select"><option value="primary">Primary</option><option value="secondary">Secondary</option></select></div></form>`, `<button class="btn btn-primary" data-action="save-atlas-assign">Assign</button>`); break; }
      case 'save-atlas-assign': { const form = document.getElementById('atlas-assign-form'), fd = new FormData(form), sId = form.getAttribute('data-struct-id'), ex = await global.DB.db.exercises.get(fd.get('exerciseId')), key = fd.get('role') === 'primary' ? 'primaryMuscles' : 'secondaryMuscles'; if (ex) { ex[key] = [...new Set([...(ex[key] || []), sId])]; await global.DB.db.exercises.put(ex); await global.DB.touchModified(); closeModal(); await global.AnatomyAtlas.selectStructure(sId); } break; }
      case 'atlas-unassign': { const sId = el.getAttribute('data-struct-id'), exId = el.getAttribute('data-ex-id'), key = el.getAttribute('data-role') === 'primary' ? 'primaryMuscles' : 'secondaryMuscles', ex = await global.DB.db.exercises.get(exId); if (ex) { ex[key] = (ex[key] || []).filter((id) => id !== sId); await global.DB.db.exercises.put(ex); await global.DB.touchModified(); await global.AnatomyAtlas.selectStructure(sId); toast(`Unlinked ${ex.name}`, 6000, async () => { const c = await global.DB.db.exercises.get(exId); if (c) { c[key] = [...new Set([...(c[key] || []), sId])]; await global.DB.db.exercises.put(c); await global.DB.touchModified(); await global.AnatomyAtlas.selectStructure(sId); } }); } break; }

      // Analytics / Goals / Calculators
      case 'cal-prev': AppState.calMonth--; if (AppState.calMonth < 0) { AppState.calMonth = 11; AppState.calYear--; } await renderAnalyticsView(); break;
      case 'cal-next': AppState.calMonth++; if (AppState.calMonth > 11) { AppState.calMonth = 0; AppState.calYear++; } await renderAnalyticsView(); break;
      case 'set-pr-mode': AppState.prMode = el.getAttribute('data-mode'); await renderAnalyticsView(); break;
      case 'open-goal-editor': { const gId = el.getAttribute('data-goal-id'), g = gId ? await global.DB.db.goals.get(gId) : null; openModal(g ? 'Edit Goal' : 'Add Goal', `<form id="goal-ed-form" data-ex-id="${el.getAttribute('data-ex-id')}" data-goal-id="${g?.id || ''}"><div class="form-group"><label class="form-label">Metric</label><select name="metricType" class="select">${['Max Weight', 'Est 1RM', 'Workout Volume', 'Max Reps', 'Max Hold', 'Max Custom Measure'].map((m) => `<option ${g?.metricType === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div class="form-group"><label class="form-label">Target Value</label><input type="number" step="0.5" name="targetValue" class="input mono" value="${g?.targetValue ?? ''}" required /></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Start</label><input type="date" name="startDate" class="input mono" value="${g?.startDate || global.DB.todayISO()}" /></div><div class="form-group"><label class="form-label">Target Date</label><input type="date" name="endDate" class="input mono" value="${g?.endDate || ''}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-goal-form">Save</button>`); break; }
      case 'save-goal-form': { const form = document.getElementById('goal-ed-form'), fd = new FormData(form); await global.DB.db.goals.put({ id: form.getAttribute('data-goal-id') || global.DB.uid('goal'), exerciseId: form.getAttribute('data-ex-id'), metricType: fd.get('metricType'), targetValue: Number(fd.get('targetValue')) || 0, startDate: fd.get('startDate') || null, endDate: fd.get('endDate') || null, achieved: false }); await global.DB.touchModified(); closeModal(); await renderAnalyticsView(); break; }
      case 'delete-goal': await global.DB.db.goals.delete(el.getAttribute('data-goal-id')); await global.DB.touchModified(); await renderAnalyticsView(); break;
      case 'open-tools-modal': openToolsModal(); break;
      case 'run-1rm-calc': { const rows = global.AnalyticsEngine.generateRepMaxTable(Number(document.getElementById('calc-w')?.value) || 0, Number(document.getElementById('calc-r')?.value) || 0); document.getElementById('calc-1rm-out').innerHTML = rows.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">${rows.slice(0, 12).map((x) => `<div class="badge mono" style="justify-content:space-between;padding:5px 8px;"><span>${x.reps}RM</span><strong>${x.weight}kg</strong></div>`).join('')}</div>` : '<span class="text-xs muted">Enter values > 0</span>'; break; }
      case 'run-plate-calc': { const res = global.AnalyticsEngine.calculatePlates(Number(document.getElementById('plate-target')?.value) || 0, AppState.uiConfig.barbellWeight, AppState.uiConfig.plates); document.getElementById('calc-plate-out').innerHTML = res.perSide.length ? `<div class="text-sm"><strong>Per Side:</strong> ${res.perSide.map((p) => `<span class="badge mono" style="border-left:3px solid ${p.color}">${p.count}× ${p.weight}kg</span>`).join(' ')} ${res.remainder > 0 ? `<span class="text-xs muted">(Rem: ${res.remainder}kg)</span>` : ''}</div>` : '<span class="text-xs muted">At or below barbell weight.</span>'; break; }

      // Body Metrics
      case 'select-body-metric': if (e.target.closest('button')) return; AppState.bodySelectedMetricId = el.getAttribute('data-bm-id'); await renderBodyView(); break;
      case 'open-body-log-modal': { e.stopPropagation(); const m = await global.DB.db.bodyMetrics.get(el.getAttribute('data-bm-id')), blId = el.getAttribute('data-bl-id'), ex = blId ? await global.DB.db.bodyLogs.get(blId) : null; if (!m) return; openModal(`${ex ? 'Edit' : 'Log'} ${m.name}`, `<form id="bm-log-form" data-bm-id="${m.id}" data-bl-id="${ex?.id || ''}"><div class="form-grid-2"><div class="form-group"><label class="form-label">Value (${esc(m.unit)})</label><input type="number" step="0.1" name="value" class="input mono" value="${ex?.value ?? ''}" required /></div><div class="form-group"><label class="form-label">Date</label><input type="date" name="date" class="input mono" value="${ex?.date || global.DB.todayISO()}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-body-log">Save</button>`); break; }
      case 'save-body-log': { const form = document.getElementById('bm-log-form'), fd = new FormData(form); try { await global.DB.upsertBodyLog(form.getAttribute('data-bm-id'), fd.get('date') || global.DB.todayISO(), fd.get('value'), form.getAttribute('data-bl-id') || null); closeModal(); await renderBodyView(); toast('Saved'); } catch (err) { toast(err.message); } break; }
      case 'delete-body-log': { const rec = await global.DB.deleteBodyLog(el.getAttribute('data-bl-id')); await renderBodyView(); if (rec) toast('Deleted', 5500, async () => { await global.DB.db.bodyLogs.put(rec); await global.DB.touchModified(); await renderBodyView(); }); break; }
      case 'open-body-metric-editor': { e.stopPropagation(); const m = el.getAttribute('data-bm-id') ? await global.DB.db.bodyMetrics.get(el.getAttribute('data-bm-id')) : null; openModal(m ? 'Edit Metric' : 'New Metric', `<form id="bm-ed-form" data-bm-id="${m?.id || ''}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(m?.name || '')}" /></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Unit</label><input name="unit" class="input" value="${esc(m?.unit || 'cm')}" /></div><div class="form-group"><label class="form-label">Group</label><input name="group" class="input" value="${esc(m?.group || 'Measurements')}" /></div></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Goal Direction</label><select name="goalDirection" class="select"><option value="increase" ${m?.goalDirection === 'increase' ? 'selected' : ''}>Increase</option><option value="decrease" ${m?.goalDirection === 'decrease' ? 'selected' : ''}>Decrease</option><option value="specific" ${m?.goalDirection === 'specific' ? 'selected' : ''}>Specific</option></select></div><div class="form-group"><label class="form-label">Goal Value</label><input type="number" step="0.1" name="goalValue" class="input mono" value="${m?.goalValue ?? ''}" /></div></div></form>`, `${m ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-body-metric" data-bm-id="${m.id}">Delete</button>` : ''}<button class="btn btn-primary" data-action="save-body-metric">Save</button>`); break; }
      case 'save-body-metric': { const form = document.getElementById('bm-ed-form'), fd = new FormData(form), gv = fd.get('goalValue'); await global.DB.db.bodyMetrics.put({ id: form.getAttribute('data-bm-id') || global.DB.uid('bm'), name: fd.get('name').trim() || 'Metric', unit: fd.get('unit').trim(), group: fd.get('group').trim() || 'Measurements', goalDirection: fd.get('goalDirection') || 'increase', goalValue: gv === '' ? null : Number(gv), sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderBodyView(); break; }
      case 'delete-body-metric': await global.DB.db.bodyMetrics.delete(el.getAttribute('data-bm-id')); await global.DB.touchModified(); closeModal(); await renderBodyView(); break;

      // AI Hub
      case 'ai-copy-manual': await copyText(await global.AIBridge.buildSystemManual()); break;
      case 'ext-preset': { const days = Number(el.getAttribute('data-days')) || 30; AppState.extractTo = global.DB.todayISO(); AppState.extractFrom = shiftDate(AppState.extractTo, -days); document.getElementById('ext-from').value = AppState.extractFrom; document.getElementById('ext-to').value = AppState.extractTo; await handleAction('run-data-extract', el, e); break; }
      case 'run-data-extract': { AppState.extractFrom = document.getElementById('ext-from')?.value || ''; AppState.extractTo = document.getElementById('ext-to')?.value || ''; AppState.lastExtract = await global.AIBridge.extractData({ fromDate: AppState.extractFrom, toDate: AppState.extractTo, includeSessions: true, includeSets: true, includeBody: true, includeGoals: true }); const slot = document.getElementById('ext-output-slot'); if (slot) slot.innerHTML = renderExtractOutputHTML(AppState.lastExtract); toast(`Extracted ${AppState.lastExtract.tableRows.length} rows`); break; }
      case 'copy-ext-ai': if (AppState.lastExtract) await copyText(AppState.lastExtract.aiPrompt); break;
      case 'copy-ext-md': if (AppState.lastExtract) await copyText(AppState.lastExtract.markdown); break;
      // v5.0: Google Sheet Live Mirror
      // v5.3: Finish-Modal Quick Pulse Pills & Coach Asks
      case 'select-pulse-pill': {
        const grp = el.closest('.pulse-group');
        if (!grp) return;
        const wasActive = el.classList.contains('active');
        grp.querySelectorAll('.pulse-pill').forEach((b) => b.classList.remove('active'));
        if (!wasActive) el.classList.add('active');
        if (grp.getAttribute('data-pulse-target') === 'rpe') {
          const hid = document.getElementById('finish-rpe-hidden');
          if (hid) hid.value = wasActive ? '' : (el.getAttribute('data-val') || '');
        }
        break;
      }
      case 'answer-coach-ask-opt': {
        const askId = el.getAttribute('data-ask-id');
        const valRaw = el.getAttribute('data-val');
        const lbl = el.getAttribute('data-lbl') || '';
        const asks = await global.DB.getCoachAsks();
        const ask = asks.find((a) => a.id === askId);
        if (!ask) return;
        const val = valRaw !== '' && valRaw !== null ? Number(valRaw) : null;
        if (ask.kind === 'body' && ask.metricId && val !== null && !isNaN(val)) {
          await global.DB.upsertBodyLog(ask.metricId, AppState.currentDate, val);
        } else {
          await global.DB.db.dayEntries.put({
            id: global.DB.uid('de'),
            date: AppState.currentDate,
            threadId: ask.threadId || null,
            kind: ask.threadId ? 'thread_log' : 'highlight',
            value: isNaN(val) ? null : val,
            text: `${lbl} — ${ask.question}`,
            pinned: false,
            audited: true,
            createdAt: Date.now()
          });
        }
        await global.DB.saveCoachAsks(asks.filter((a) => a.id !== askId));
        await renderDailyLog();
        toast(`Logged: ${lbl}`);
        break;
      }
      case 'answer-coach-ask-input': {
        const askId = el.getAttribute('data-ask-id');
        const inp = document.getElementById(`ask-input-${askId}`);
        const raw = (inp?.value || '').trim();
        if (!raw) { toast('Enter a value first'); return; }
        const asks = await global.DB.getCoachAsks();
        const ask = asks.find((a) => a.id === askId);
        if (!ask) return;
        if (ask.kind === 'body' && ask.metricId) {
          const parsedNum = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
          if (isNaN(parsedNum)) { toast('Enter a valid number (e.g. 74)'); return; }
          try {
            await global.DB.upsertBodyLog(ask.metricId, AppState.currentDate, parsedNum);
          } catch (err) {
            toast(`Could not save: ${err.message}`, 4000);
            return;
          }
        } else {
          await global.DB.db.dayEntries.put({
            id: global.DB.uid('de'),
            date: AppState.currentDate,
            threadId: ask.threadId || null,
            kind: ask.threadId ? 'thread_log' : 'highlight',
            value: null,
            text: `${raw} — (${ask.question})`,
            pinned: false,
            audited: true,
            createdAt: Date.now()
          });
        }
        await global.DB.saveCoachAsks(asks.filter((a) => a.id !== askId));
        await renderDailyLog();
        toast('Answer logged for Coach');
        break;
      }
      case 'open-lifestyle-archive': {
        const list = (await global.DB.getLifestyleRoutines()).filter((r) => r.status !== 'active');
        openModal('Archived Lifestyle Routines', list.length ? list.map((r) => `
          <div class="card" style="padding:10px 12px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
              <strong>${esc(r.name)}</strong>
              <span class="badge mono">${esc(r.startDate)} → ${esc(r.endDate || '?')}</span>
            </div>
            ${r.trainingWindow ? `<div class="text-xs muted" style="margin-bottom:6px;">Training: ${esc(r.trainingWindow)}</div>` : ''}
            ${(r.blocks || []).map((b) => `<div class="text-xs" style="display:flex;gap:8px;padding:3px 0;border-bottom:1px solid var(--border-subtle);"><span class="mono" style="color:var(--accent);min-width:70px;">${esc(b.time)}</span><span>${esc(b.activity)}</span></div>`).join('')}
            ${r.notes ? `<div class="text-xs muted" style="margin-top:6px;">${esc(r.notes)}</div>` : ''}
          </div>
        `).join('') : '<p class="text-sm muted">No archived routines yet.</p>');
        break;
      }
      case 'open-routine-dump': {
        openModal('Update Lifestyle Routine (Raw Dump)', `
          <form id="de-ed-form" data-de-id="">
            <input type="hidden" name="date" value="${global.DB.todayISO()}" />
            <input type="hidden" name="kind" value="raw_dump" />
            <input type="hidden" name="threadId" value="" />
            <div class="form-group">
              <label class="form-label">Describe your new daily routine (Coach will organize & archive the old one)</label>
              <textarea name="text" class="textarea" style="min-height:110px;" required>[ROUTINE UPDATE] </textarea>
            </div>
          </form>
        `, `<button class="btn btn-ghost" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="save-day-entry-form">Save for Coach</button>`);
        break;
      }
      case 'dismiss-coach-ask': {
        const askId = el.getAttribute('data-ask-id');
        const asks = await global.DB.getCoachAsks();
        await global.DB.saveCoachAsks(asks.filter((a) => a.id !== askId));
        await renderDailyLog();
        break;
      }
      case 'save-sheets-mirror-config': {
        if (!global.SheetsMirror) return;
        global.SheetsMirror.saveConfig({
          url: (document.getElementById('mirror-url-input')?.value || '').trim(),
          secret: (document.getElementById('mirror-secret-input')?.value || '').trim(),
          enabled: Boolean(document.getElementById('mirror-enabled-toggle')?.checked),
          lastError: ''
        });
        toast('Testing Apps Script connection...');
        const ping = await global.SheetsMirror.testConnection();
        await renderSettingsView();
        toast(ping.ok ? `Connected to ${ping.sheet}! Tap "Push Full Mirror Now"` : `Ping failed: ${ping.error}`, 5000);
        break;
      }
      case 'push-sheets-mirror-now': {
        if (!global.SheetsMirror) return;
        toast('Pushing all 11 tabs to Google Sheet...');
        const res = await global.SheetsMirror.pushNow();
        await renderSettingsView();
        toast(res.ok ? `Mirrored ${res.updated.length} tabs to Google Sheet!` : `Mirror error: ${res.error}`, 5000);
        break;
      }

      // v5.0: Custom Equipment Inventory CRUD
      case 'open-equipment-editor': {
        const eqId = el.getAttribute('data-eq-id');
        const q = eqId ? await global.DB.db.equipment.get(eqId) : null;
        openModal(q ? 'Edit Equipment' : 'Add Custom Equipment', `
          <form id="eq-ed-form" data-eq-id="${q?.id || ''}">
            <div class="form-group"><label class="form-label">Equipment Name</label><input name="name" class="input" value="${esc(q?.name || '')}" placeholder="e.g. Book-Loaded Backpack, Water Jug, Cylinder" required /></div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Category</label><select name="category" class="select">${['Load', 'Station', 'Prop', 'Cardio', 'Band', 'Other'].map((c) => `<option ${q?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
              <div class="form-group"><label class="form-label">Status</label><select name="status" class="select">${['Active', 'Modified/Damaged', 'Retired'].map((s) => `<option ${q?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            </div>
            <div class="form-group"><label class="form-label">Weight / Spec (Optional)</label><input name="weightSpec" class="input mono" value="${esc(q?.weightSpec || '')}" placeholder="e.g. Adjustable 4–18 kg, 14.2 kg" /></div>
            <div class="form-group"><label class="form-label">Notes</label><textarea name="notes" class="textarea" style="min-height:56px;" placeholder="How you use it or grip options...">${esc(q?.notes || '')}</textarea></div>
          </form>
        `, `${q ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-equipment" data-eq-id="${q.id}">Delete</button>` : ''}<button class="btn btn-primary" data-action="save-equipment-form">Save</button>`);
        break;
      }
      case 'save-equipment-form': {
        const form = document.getElementById('eq-ed-form');
        const fd = new FormData(form);
        const name = (fd.get('name') || '').trim();
        if (!name) { toast('Equipment name required'); return; }
        const id = form.getAttribute('data-eq-id') || global.DB.uid('eq');
        const ex = await global.DB.db.equipment.get(id);
        await global.DB.db.equipment.put({
          id, name, category: fd.get('category') || 'Load',
          weightSpec: (fd.get('weightSpec') || '').trim(),
          status: fd.get('status') || 'Active',
          notes: (fd.get('notes') || '').trim(),
          sortOrder: ex ? ex.sortOrder : 99
        });
        await global.DB.touchModified();
        closeModal();
        await renderSettingsView();
        toast('Equipment saved');
        break;
      }
      case 'delete-equipment': {
        const id = el.getAttribute('data-eq-id');
        if (!confirm('Delete this equipment and unlink it from exercises?')) return;
        await global.DB.deleteEquipmentClean(id);
        closeModal();
        await renderSettingsView();
        toast('Equipment deleted');
        break;
      }

      // v5.0: Calendar Linked Threads, Day Entries & Raw Dumps
      case 'toggle-cal-layer': {
        const key = el.getAttribute('data-layer');
        if (key in AppState) { AppState[key] = !AppState[key]; await renderAnalyticsView(); }
        break;
      }
      case 'open-day-entry-modal': {
        const deId = el.getAttribute('data-de-id');
        const defDate = el.getAttribute('data-date') || AppState.calSelectedDate || global.DB.todayISO();
        const defKind = el.getAttribute('data-kind') || 'thread_log';
        const [entry, threads] = await Promise.all([
          deId ? global.DB.db.dayEntries.get(deId) : Promise.resolve(null),
          global.DB.db.threads.orderBy('sortOrder').toArray()
        ]);
        const kind = entry?.kind || defKind;
        openModal(entry ? 'Edit Calendar Entry' : (kind === 'raw_dump' ? 'Quick Raw Dump (For AI Audit)' : 'Add Calendar Note / Thread Log'), `
          <form id="de-ed-form" data-de-id="${entry?.id || ''}">
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Date</label><input type="date" name="date" class="input mono" value="${entry?.date || defDate}" required /></div>
              <div class="form-group"><label class="form-label">Entry Type</label>
                <select name="kind" class="select">
                  <option value="thread_log" ${kind === 'thread_log' ? 'selected' : ''}>Linked Thread Log</option>
                  <option value="highlight" ${kind === 'highlight' ? 'selected' : ''}>Highlight / Memory</option>
                  <option value="event" ${kind === 'event' ? 'selected' : ''}>Future Event / Plan</option>
                  <option value="raw_dump" ${kind === 'raw_dump' ? 'selected' : ''}>Raw Dump (AI Audit Queue)</option>
                </select>
              </div>
            </div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Link to Thread (Optional)</label>
                <select name="threadId" class="select">
                  <option value="">None (Standalone)</option>
                  ${threads.map((t) => `<option value="${t.id}" ${entry?.threadId === t.id ? 'selected' : ''}>${esc(t.name)}${t.unit ? ` (${esc(t.unit)})` : ''}</option>`).join('')}
                </select>
              </div>
              <div class="form-group"><label class="form-label">Intensity / Number (Optional)</label><input type="number" step="0.5" name="value" class="input mono" value="${entry?.value ?? ''}" placeholder="e.g. 6 (out of 10)" /></div>
            </div>
            <div class="form-group"><label class="form-label">Note / Details</label><textarea name="text" class="textarea" style="min-height:84px;" placeholder="${kind === 'raw_dump' ? 'Dump anything messy here — Gemini will audit & organize it into clean linked threads...' : 'What happened, how did it feel, or what is planned?'}" required>${esc(entry?.text || '')}</textarea></div>
            <label class="chip ${entry?.pinned ? 'active' : ''}" style="cursor:pointer;"><input type="checkbox" name="pinned" ${entry?.pinned ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />📌 Pin Important Item</label>
          </form>
        `, `${entry ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-day-entry" data-de-id="${entry.id}">Delete</button>` : ''}<button class="btn btn-ghost" data-action="close-modal">Cancel</button><button class="btn btn-primary" data-action="save-day-entry-form">Save</button>`);
        break;
      }
      case 'save-day-entry-form': {
        const form = document.getElementById('de-ed-form');
        const fd = new FormData(form);
        const text = (fd.get('text') || '').trim();
        if (!text) { toast('Enter a note first'); return; }
        const id = form.getAttribute('data-de-id') || global.DB.uid('de');
        const ex = await global.DB.db.dayEntries.get(id);
        const valRaw = fd.get('value');
        const kind = fd.get('kind') || 'highlight';
        await global.DB.db.dayEntries.put({
          id,
          date: fd.get('date') || global.DB.todayISO(),
          threadId: fd.get('threadId') || null,
          kind,
          value: valRaw === '' || valRaw === null ? null : Number(valRaw),
          text,
          pinned: fd.get('pinned') === 'on',
          audited: kind === 'raw_dump' ? false : true,
          createdAt: ex?.createdAt || Date.now()
        });
        await global.DB.touchModified();
        closeModal();
        if (AppState.view === 'log') await renderDailyLog();
        else if (AppState.view === 'ai') await renderAIView();
        else await renderAnalyticsView();
        toast(kind === 'raw_dump' ? 'Raw dump saved for Coach audit' : 'Calendar entry saved');
        break;
      }
      case 'delete-day-entry': {
        const id = el.getAttribute('data-de-id');
        const b = await global.DB.db.dayEntries.get(id);
        await global.DB.db.dayEntries.delete(id);
        await global.DB.touchModified();
        closeModal();
        await renderAnalyticsView();
        if (b) toast('Entry deleted', 5500, async () => { await global.DB.db.dayEntries.put(b); await global.DB.touchModified(); await renderAnalyticsView(); });
        break;
      }
      case 'open-threads-manager': {
        const [threads, entries] = await Promise.all([
          global.DB.db.threads.orderBy('sortOrder').toArray(),
          global.DB.db.dayEntries.toArray()
        ]);
        const rawEntries = entries.filter((e) => e.kind === 'raw_dump' && !e.audited).sort((a, b) => b.date.localeCompare(a.date));
        openModal('Linked Threads & Notes Search', `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
            <span class="form-label" style="margin:0;">LINKED THREADS (${threads.length})</span>
            <button class="btn btn-sm btn-primary" data-action="open-thread-editor">+ New Thread</button>
          </div>
          ${threads.length ? threads.map((t) => {
            const cnt = entries.filter((e) => e.threadId === t.id).length;
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;margin-bottom:6px;"><div style="min-width:0;flex:1;cursor:pointer;" data-action="open-thread-timeline" data-th-id="${t.id}"><strong>🔗 ${esc(t.name)}</strong> <span class="badge">${esc(t.group)}</span> <span class="badge badge-teal mono">${cnt} logs</span></div><div style="display:flex;gap:3px;"><button class="icon-btn xs" data-action="open-thread-editor" data-th-id="${t.id}"><i data-lucide="pencil"></i></button><button class="icon-btn xs danger" data-action="delete-thread" data-th-id="${t.id}"><i data-lucide="trash-2"></i></button></div></div>`;
          }).join('') : '<p class="text-xs muted">No threads yet (e.g. Right Knee Stiffness, Sleep Hours, Study Pace).</p>'}
          ${rawEntries.length ? `<h4 class="form-label" style="margin-top:14px;color:var(--amber);">UNAUDITED RAW DUMPS (${rawEntries.length})</h4>${rawEntries.map((r) => `<div class="thread-entry-card raw-dump"><div class="text-xs mono muted">${r.date}</div><div class="text-sm">${esc(r.text)}</div></div>`).join('')}` : ''}
        `);
        break;
      }
      case 'open-thread-editor': {
        const thId = el.getAttribute('data-th-id');
        const t = thId ? await global.DB.db.threads.get(thId) : null;
        openModal(t ? 'Edit Thread' : 'New Linked Thread', `
          <form id="th-ed-form" data-th-id="${t?.id || ''}">
            <div class="form-group"><label class="form-label">Thread Name</label><input name="name" class="input" value="${esc(t?.name || '')}" placeholder="e.g. Right Knee Stiffness, Sleep Hours" required /></div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Group</label><select name="group" class="select">${['Recovery/Body', 'Event/Milestone', 'Study/Life', 'Idea/Gear'].map((g) => `<option ${t?.group === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
              <div class="form-group"><label class="form-label">Status</label><select name="status" class="select">${['active', 'monitoring', 'resolved'].map((s) => `<option ${t?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            </div>
            <div class="form-group"><label class="form-label">Scale / Unit (Optional)</label><input name="unit" class="input mono" value="${esc(t?.unit || '')}" placeholder="e.g. 1-10, hrs, km (or leave blank)" /></div>
          </form>
        `, `<button class="btn btn-primary" data-action="save-thread-form">Save Thread</button>`);
        break;
      }
      case 'save-thread-form': {
        const form = document.getElementById('th-ed-form');
        const fd = new FormData(form);
        const name = (fd.get('name') || '').trim();
        if (!name) return;
        const id = form.getAttribute('data-th-id') || global.DB.uid('th');
        const ex = await global.DB.db.threads.get(id);
        await global.DB.db.threads.put({
          id, name, group: fd.get('group') || 'Recovery/Body',
          unit: (fd.get('unit') || '').trim(),
          status: fd.get('status') || 'active',
          color: ex?.color || '#A855F7',
          sortOrder: ex ? ex.sortOrder : 99
        });
        await global.DB.touchModified();
        closeModal();
        await renderAnalyticsView();
        toast('Thread saved');
        break;
      }
      case 'delete-thread': {
        if (!confirm('Delete this thread? (Linked calendar entries stay as standalone notes)')) return;
        await global.DB.deleteThreadClean(el.getAttribute('data-th-id'));
        closeModal();
        await renderAnalyticsView();
        toast('Thread deleted');
        break;
      }
      case 'open-thread-timeline': {
        const thId = el.getAttribute('data-th-id');
        const [t, entries] = await Promise.all([
          global.DB.db.threads.get(thId),
          global.DB.db.dayEntries.where('threadId').equals(thId).toArray()
        ]);
        if (!t) return;
        const sorted = entries.sort((a, b) => b.date.localeCompare(a.date));
        openModal(`Thread · ${t.name}`, `
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="badge badge-purple">${esc(t.group)}</span>
            <span class="badge">${esc(t.status)}</span>
            ${t.unit ? `<span class="badge badge-teal mono">Unit: ${esc(t.unit)}</span>` : ''}
          </div>
          ${sorted.length ? sorted.map((e) => `<div class="thread-entry-card"><div style="display:flex;justify-content:space-between;align-items:center;"><strong class="mono text-xs">${e.date}</strong>${e.value != null && e.value !== '' ? `<span class="badge badge-teal mono">${e.value}${t.unit ? ' ' + esc(t.unit) : ''}</span>` : ''}</div><div class="text-sm" style="margin-top:4px;">${esc(e.text)}</div></div>`).join('') : '<p class="text-xs muted">No entries logged in this thread yet.</p>'}
        `, `<button class="btn btn-primary" data-action="open-day-entry-modal" data-date="${global.DB.todayISO()}" data-kind="thread_log">+ Add Entry</button>`);
        break;
      }
      case 'print-ext-pdf':
        if (AppState.lastExtract) {
          try { global.AIBridge.openPrintableReport(AppState.lastExtract, AppState.extractFrom, AppState.extractTo); }
          catch (err) { toast(err.message, 4000); }
        }
        break;
      case 'dl-ext-csv': if (AppState.lastExtract) downloadFile(`KineticOS_Extract_${AppState.extractFrom}_${AppState.extractTo}.csv`, AppState.lastExtract.csv, 'text/csv'); break;
      case 'ai-export-builder': await copyText(await global.AIBridge.buildProgramBuilderBundle()); break;
      case 'ai-load-sample': { const ta = document.getElementById('ai-patch-input'); if (ta) ta.value = JSON.stringify(global.AIBridge.SAMPLE_TEST_PATCH, null, 2); await handleAction('ai-preview-patch', el, e); break; }
      case 'open-coach-memory-editor': {
        const cm = await global.DB.getCoachMemory();
        openModal('Edit Coach Rolling Memory', `
          <form id="cm-ed-form">
            <div class="form-group"><label class="form-label">Overall Summary</label><textarea name="summary" class="textarea" style="min-height:60px;">${esc(cm.summary || '')}</textarea></div>
            <div class="form-group"><label class="form-label">Current Focus</label><input name="currentFocus" class="input" value="${esc(cm.currentFocus || '')}" /></div>
            <div class="form-group"><label class="form-label">Next Session Directive</label><input name="nextSessionDirective" class="input" value="${esc(cm.nextSessionDirective || '')}" /></div>
            <div class="form-group"><label class="form-label">Coach Notes (one per line)</label><textarea name="notes" class="textarea" style="min-height:60px;">${esc((cm.notes || []).join('\n'))}</textarea></div>
          </form>
        `, `<button class="btn btn-primary" data-action="save-coach-memory-form">Save Memory</button>`);
        break;
      }
      case 'save-coach-memory-form': {
        const fd = new FormData(document.getElementById('cm-ed-form'));
        await global.DB.saveCoachMemory({
          summary: (fd.get('summary') || '').trim(),
          currentFocus: (fd.get('currentFocus') || '').trim(),
          nextSessionDirective: (fd.get('nextSessionDirective') || '').trim(),
          notes: (fd.get('notes') || '').split('\n').map((s) => s.trim()).filter(Boolean)
        });
        closeModal();
        await renderAIView();
        toast('Coach memory updated');
        break;
      }
      case 'ai-preview-patch': {
        const box = document.getElementById('ai-patch-preview-box'), applyBtn = document.getElementById('btn-ai-apply-patch');
        try {
          const patch = global.AIBridge.parsePatchInput(document.getElementById('ai-patch-input').value);
          const diff = await global.AIBridge.previewPatch(patch);
          const allWarns = diff.flatMap((d) => d.warnings || []);
          AppState.pendingPatch = patch;
          box.innerHTML = `<div class="badge ${allWarns.length ? 'badge-amber' : 'badge-success'}" style="margin-bottom:8px;">Valid Patch · ${diff.length} ops${allWarns.length ? ` · ${allWarns.length} warning(s)` : ''}</div>${patch.summary ? `<div class="text-sm" style="margin-bottom:6px;">${esc(patch.summary)}</div>` : ''}${diff.map((d) => `<div class="text-xs mono" style="padding:3px 0;color:${d.isDelete ? 'var(--danger)' : 'var(--text-primary)'};">${d.isDelete ? '🗑️' : '✨'} ${esc(d.description)}${(d.warnings || []).map((w) => `<div style="color:var(--amber);padding-left:16px;">⚠️ ${esc(w)}</div>`).join('')}</div>`).join('')}`;
          applyBtn.classList.remove('hidden');
        } catch (err) { AppState.pendingPatch = null; applyBtn.classList.add('hidden'); box.innerHTML = `<div class="badge badge-danger">${esc(err.message)}</div>`; }
        break;
      }
      case 'ai-apply-patch': {
        await withLock('ai-apply-patch', async () => {
          if (!AppState.pendingPatch) return;
          try {
            const res = await global.AIBridge.applyPatch(AppState.pendingPatch);
            AppState.pendingPatch = null;
            const ta = document.getElementById('ai-patch-input');
            if (ta) ta.value = '';
            applyUIConfig(await global.DB.getUIConfig());
            toast(`Applied ${res.appliedCount} changes`);
            await renderAIView();
          } catch (err) {
            toast(err.message || 'Patch failed', 5000);
          }
        });
        break;
      }
      case 'restore-snapshot': if (!confirm('Restore this snapshot?')) return; await global.DB.restoreSnapshot(el.getAttribute('data-snap-id')); applyUIConfig(await global.DB.getUIConfig()); toast('Snapshot restored'); await renderAIView(); break;
      case 'delete-snapshot': await global.DB.deleteSnapshot(el.getAttribute('data-snap-id')); await renderAIView(); break;
      case 'clear-all-snapshots': if (!confirm('Delete all safety snapshots?')) return; await global.DB.clearSnapshots(); await renderAIView(); break;
      case 'rename-snapshot': { const id = el.getAttribute('data-snap-id'), s = await global.DB.db.snapshots.get(id), lbl = prompt('Snapshot name:', s?.label || ''); if (lbl) { await global.DB.renameSnapshot(id, lbl.trim()); await renderAIView(); } break; }
      case 'download-snapshot': { const s = await global.DB.db.snapshots.get(el.getAttribute('data-snap-id')); if (s) downloadFile(`Snapshot_${s.id}.json`, JSON.stringify(s.data, null, 2)); break; }

      // Settings, Sync, Import/Export, Bands, Tags, Plates
      case 'trigger-sync': { const cfg = global.SyncEngine.getConfig(); if (!cfg.enabled || !cfg.token) { await switchView('settings'); toast('Configure GitHub Token in Settings'); } else { const r = await global.SyncEngine.pullIfNewer(false); updateConnectionSubtitle(); toast(r.error ? r.error : `Synced (${r.direction || 'OK'})`, 4000); if (AppState.view === 'settings') await renderSettingsView(); } break; }
      case 'save-sync-config': { global.SyncEngine.saveConfig({ token: (document.getElementById('sync-token-input')?.value || '').trim(), gistId: (document.getElementById('sync-gist-input')?.value || '').trim(), enabled: Boolean(document.getElementById('sync-enabled-toggle')?.checked), lastError: '' }); const res = await global.SyncEngine.pullIfNewer(false); updateConnectionSubtitle(); await renderSettingsView(); toast(res.error ? `Error: ${res.error}` : 'Sync Connected!', 4500); break; }
      case 'force-pull-sync': { const res = await global.SyncEngine.pullIfNewer(true); await renderSettingsView(); if (res.updated) { applyUIConfig(await global.DB.getUIConfig()); toast('Pulled latest remote database'); } else toast(res.error || 'Already up to date', 4000); break; }
      case 'open-import-modal': openImportModal(); break;
      case 'run-file-import': { const file = document.getElementById('modal-import-file')?.files?.[0]; if (!file) { toast('Choose a file'); return; } try { const text = await file.text(); if (file.name.toLowerCase().endsWith('.csv')) toast(`Imported ${await global.DB.importFitNotesCSV(text)} sets`); else { await global.DB.importAllJSON(JSON.parse(text), true); await global.DB.migrateRoutinesToTwoLevel(); applyUIConfig(await global.DB.getUIConfig()); toast('Backup restored'); } closeModal(); await switchView('log'); } catch (err) { toast(`Import failed: ${err.message}`, 4500); } break; }
      case 'run-paste-import': { const text = (document.getElementById('modal-import-paste')?.value || '').trim(); if (!text) return; try { await global.DB.importAllJSON(JSON.parse(text), true); await global.DB.migrateRoutinesToTwoLevel(); applyUIConfig(await global.DB.getUIConfig()); closeModal(); await switchView('log'); toast('Backup restored'); } catch (err) { toast(`Invalid JSON: ${err.message}`, 4500); } break; }
      case 'save-ui-customizer': {
        const cur = await global.DB.getUIConfig();
        const patch = { appName: (document.getElementById('ui-app-name')?.value || 'KineticOS').trim(), accentColor: document.getElementById('ui-accent-color')?.value || '#14B8A6', density: document.getElementById('ui-density')?.value || 'comfortable', anchorMode: document.getElementById('ui-anchor-mode')?.value || 'card', progressSubtabs: {} };
        document.querySelectorAll('[data-ui-bool]').forEach((cb) => { patch[cb.getAttribute('data-ui-bool')] = cb.checked; });
        document.querySelectorAll('[data-psub-vis]').forEach((cb) => { patch.progressSubtabs[cb.getAttribute('data-psub-vis')] = cb.checked; });
        patch.navTabs = (cur.navTabs || []).map((t, idx) => ({ ...t, visible: t.id === 'settings' ? true : Boolean(document.querySelector(`[data-tab-vis="${idx}"]`)?.checked), label: (document.querySelector(`[data-tab-lbl="${idx}"]`)?.value || t.label).trim() }));
        applyUIConfig(await global.DB.saveUIConfig(patch)); toast('UI updated'); break;
      }
      case 'open-barbell-editor': { const cfg = await global.DB.getUIConfig(); openModal('Barbell & Plate Inventory', `<form id="barbell-ed-form"><div class="form-group"><label class="form-label">Barbell Weight (${cfg.weightUnit})</label><input type="number" step="0.5" name="barbellWeight" class="input mono" value="${cfg.barbellWeight}" /></div><div class="form-group"><label class="form-label">Plates (weight:count per line)</label><textarea name="platesText" class="textarea mono text-xs">${(cfg.plates || []).map((p) => `${p.weight}:${p.count}`).join('\n')}</textarea></div></form>`, `<button class="btn btn-primary" data-action="save-barbell-form">Save</button>`); break; }
      case 'save-barbell-form': { const fd = new FormData(document.getElementById('barbell-ed-form')), colors = ['#EF4444', '#3B82F6', '#F59E0B', '#22C55E', '#E2E8F0', '#94A3B8', '#64748B']; const plates = (fd.get('platesText') || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => { const [w, c] = l.split(':'); return { weight: Number(w) || 5, count: Number(c) || 2, color: colors[i % colors.length] }; }); applyUIConfig(await global.DB.saveUIConfig({ barbellWeight: Number(fd.get('barbellWeight')) || 20, plates })); closeModal(); await renderSettingsView(); toast('Saved'); break; }
      case 'open-band-editor': { const bId = el.getAttribute('data-band-id'), b = bId ? await global.DB.db.bands.get(bId) : null; openModal(b ? 'Edit Band' : 'Add Band', `<form id="band-ed-form" data-band-id="${b?.id || ''}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(b?.name || '')}" /></div><div class="form-grid-2"><div class="form-group"><label class="form-label">kg Estimate</label><input type="number" name="kgEstimate" class="input mono" value="${b?.kgEstimate ?? 20}" /></div><div class="form-group"><label class="form-label">Colour</label><input type="color" name="color" class="input" style="height:40px;" value="${b?.color || '#22C55E'}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-band-form">Save</button>`); break; }
      case 'save-band-form': { const form = document.getElementById('band-ed-form'), fd = new FormData(form); await global.DB.db.bands.put({ id: form.getAttribute('data-band-id') || global.DB.uid('band'), name: (fd.get('name') || 'Band').trim(), kgEstimate: Number(fd.get('kgEstimate')) || 10, color: fd.get('color') || '#14B8A6', sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderSettingsView(); break; }
      case 'delete-band': await global.DB.db.bands.delete(el.getAttribute('data-band-id')); await global.DB.touchModified(); await renderSettingsView(); break;
      case 'open-qtag-editor': { const qtId = el.getAttribute('data-qt-id'), qt = qtId ? await global.DB.db.qualityTags.get(qtId) : null; openModal(qt ? 'Edit Tag' : 'Add Tag', `<form><input id="qtag-label-in" data-qt-id="${qt?.id || ''}" class="input" value="${esc(qt?.label || '')}" /></form>`, `<button class="btn btn-primary" data-action="save-qtag-form">Save</button>`); break; }
      case 'save-qtag-form': { const inp = document.getElementById('qtag-label-in'), lbl = (inp?.value || '').trim(); if (!lbl) return; await global.DB.db.qualityTags.put({ id: inp.getAttribute('data-qt-id') || global.DB.uid('qt'), label: lbl, tone: 'teal', sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderSettingsView(); break; }
      case 'delete-qtag': await global.DB.db.qualityTags.delete(el.getAttribute('data-qt-id')); await global.DB.touchModified(); await renderSettingsView(); break;
      case 'export-json-backup': downloadFile(`KineticOS_Backup_${global.DB.todayISO()}.json`, JSON.stringify(await global.DB.exportAllJSON(true), null, 2)); toast('Backup exported'); break;
      case 'export-csv': downloadFile(`KineticOS_Workouts_${global.DB.todayISO()}.csv`, await global.DB.exportFitNotesCSV(), 'text/csv'); toast('CSV exported'); break;
    }
  }

  // ==========================================================================
  // BOOTSTRAP & GLOBAL LISTENERS
  // ==========================================================================
  function bindGlobalListeners() {
    // Global Form Submit Interceptor (FIXES Android keyboard OK/Enter reloading to Log!)
    document.addEventListener('submit', (e) => {
      e.preventDefault();
      const modal = e.target.closest('#modal-dialog');
      if (modal) {
        const saveBtn = modal.querySelector('.modal-footer .btn-primary');
        if (saveBtn) saveBtn.click();
      }
    });

    document.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) { handleAction(actionEl.getAttribute('data-action'), actionEl, e); return; }

      const subBtn = e.target.closest('.subtab');
      if (subBtn) {
        const vId = subBtn.closest('.view')?.getAttribute('data-view');
        if (vId && AppState.subtabs[vId] !== undefined) {
          AppState.subtabs[vId] = subBtn.getAttribute('data-subtab');
          if (vId === 'routines') renderRoutinesView();
          else if (vId === 'analytics') renderAnalyticsView();
        }
        return;
      }

      const atlasViewBtn = e.target.closest('[data-atlas-view]');
      if (atlasViewBtn) {
        document.querySelectorAll('[data-atlas-view]').forEach((b) => b.classList.remove('active'));
        atlasViewBtn.classList.add('active');
        global.AnatomyAtlas.setView(atlasViewBtn.getAttribute('data-atlas-view'));
        return;
      }
      const atlasLayerBtn = e.target.closest('[data-atlas-layer]');
      if (atlasLayerBtn) {
        const active = global.AnatomyAtlas.toggleLayer(atlasLayerBtn.getAttribute('data-atlas-layer'));
        atlasLayerBtn.classList.toggle('active', active);
        return;
      }
      if (e.target.id === 'modal-backdrop') closeModal();
    });

    document.addEventListener('input', (e) => {
      if (e.target.id === 'ex-db-search') {
        AppState.exDbSearch = e.target.value;
        const q = e.target.value.toLowerCase();
        document.querySelectorAll('.ex-db-item').forEach((el) => el.classList.toggle('hidden', !el.getAttribute('data-search').includes(q)));
      } else if (e.target.id === 'picker-ex-search') {
        const q = e.target.value.toLowerCase();
        document.querySelectorAll('.picker-row').forEach((el) => el.classList.toggle('hidden', !el.getAttribute('data-search').includes(q)));
      } else if (e.target.id === 'atlas-search-input') {
        const matches = global.AnatomyAtlas.searchStructures(e.target.value);
        if (matches.length) global.AnatomyAtlas.selectStructure(matches[0].id);
      }
    });

    document.addEventListener('change', async (e) => {
      const inlineField = e.target.getAttribute?.('data-inline-field');
      if (inlineField) {
        const s = await global.DB.db.sets.get(e.target.getAttribute('data-set-id'));
        if (s) {
          const val = e.target.value;
          s[inlineField] = inlineField === 'bandId' ? (val || null) : (val === '' ? null : Number(val));
          await global.DB.db.sets.put(s);
          await global.DB.touchModified();
        }
        return;
      }

      if (e.target.id === 'atlas-heatmap-range') global.AnatomyAtlas.setHeatmapRange(e.target.value);
      else if (e.target.id === 'cal-cat-filter') { AppState.calFilterCategory = e.target.value; await renderAnalyticsView(); }
      else if (e.target.id === 'cal-ex-filter') { AppState.calFilterExercise = e.target.value; await renderAnalyticsView(); }
      else if (e.target.id === 'graph-ex-select') { AppState.graphExerciseId = e.target.value; await renderAnalyticsView(); }
      else if (e.target.id === 'graph-type-select') { AppState.graphType = e.target.value; await renderAnalyticsView(); }
      else if (e.target.id === 'graph-exact-reps') { AppState.graphExactReps = Number(e.target.value) || 8; await renderAnalyticsView(); }
      else if (e.target.id === 'pr-ex-select') { AppState.prExerciseId = e.target.value; await renderAnalyticsView(); }
      else if (e.target.id === 'ex-db-cat-filter') { AppState.exDbCategory = e.target.value; await renderRoutinesView(); }
      else if (e.target.id === 'ex-db-sort-select') { AppState.exDbSort = e.target.value; await renderRoutinesView(); }
    });

    let touchStartX = 0;
    const swipeZone = document.getElementById('date-swipe-zone');
    if (swipeZone) {
      swipeZone.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
      swipeZone.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(dx) > 48) { AppState.currentDate = shiftDate(AppState.currentDate, dx < 0 ? 1 : -1); renderDailyLog(); }
      }, { passive: true });
    }

    window.addEventListener('online', updateConnectionSubtitle);
    window.addEventListener('offline', updateConnectionSubtitle);

    window.addEventListener('kineticos:synced', async (ev) => {
      await global.DB.migrateRoutinesToTwoLevel();
      applyUIConfig(await global.DB.getUIConfig());
      await switchView(AppState.view, false);
      toast(ev?.detail?.conflictSaved
        ? 'Synced from other device (local conflict backup saved in AI Hub)'
        : 'Synced latest data from other device', 4500);
    });
  }

  async function boot() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const cfg = await global.DB.init();
    AppState.currentDate = global.DB.todayISO();
    restoreActiveWorkout();
    applyUIConfig(cfg);
    bindGlobalListeners();
    initBackGestureStack();
    global.SyncEngine.initAutoSync();
    await switchView('log', false);
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
