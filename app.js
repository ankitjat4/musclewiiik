/* ==========================================================================
   KineticOS — Main Application Controller v3 (app.js)
   Live Focus Mode + Inline Steppers + Stored Sessions + 2-Level FitNotes Routines
   + Full CRUD Audit + L/R Symmetry + AI Data Extraction Matrix + Live Status
   ========================================================================== */

(function (global) {
  'use strict';

  const AppState = {
    view: 'log',
    subtabs: {
      routines: 'routines-list',
      analytics: 'calendar-view'
    },
    currentDate: null,
    selectedExerciseId: null,
    selectedProgramId: null,
    uiConfig: null,
    activeWorkout: {
      running: false,
      minimized: false,
      paused: false,
      sessionId: null,
      name: '',
      date: null,
      startedAt: null
    },
    calMonth: new Date().getMonth(),
    calYear: new Date().getFullYear(),
    calSelectedDate: null,
    calFilterCategory: '',
    calFilterExercise: '',
    graphExerciseId: '',
    graphType: 'est_1rm',
    graphExactReps: 8,
    prExerciseId: '',
    prMode: 'actual',
    bodySelectedMetricId: '',
    extractFrom: '',
    extractTo: '',
    lastExtract: null,
    pendingPatch: null
  };

  // ==========================================================================
  // UTILITIES & UNDO TOAST
  // ==========================================================================
  const esc = (str) => String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
  // MODAL ENGINE
  // ==========================================================================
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

    // Show floating bar ONLY when minimized or viewing another tab during an active workout
    if (!AppState.activeWorkout.running || inFullLive) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const daySets = await global.DB.db.sets.where('date').equals(AppState.activeWorkout.date).toArray();
    const done = daySets.filter((s) => s.completed).length;
    const clockStr = document.getElementById('workout-timer-display')?.textContent || '00:00';

    bar.innerHTML = `
      <div class="active-workout-meta" style="cursor:pointer;" data-action="maximize-live-workout">
        <span class="active-pulse" style="${AppState.activeWorkout.paused ? 'background:var(--amber);animation:none;' : ''}"></span>
        <div style="min-width:0;">
          <div class="active-workout-title">${esc(AppState.activeWorkout.name)}</div>
          <div class="text-xs mono muted"><span id="aw-clock-mirror">${clockStr}</span> · ${done}/${daySets.length} sets</div>
        </div>
      </div>
      <div class="active-workout-actions">
        <button class="btn btn-sm btn-primary" data-action="maximize-live-workout">Resume View</button>
        <button class="btn btn-sm btn-secondary" data-action="open-finish-workout-modal">Finish</button>
      </div>
    `;
    refreshIcons();
  }

  async function startActiveWorkout(name = 'Freestyle Workout', existingSession = null) {
    AppState.activeWorkout = {
      running: true,
      minimized: false,
      paused: false,
      sessionId: existingSession?.id || global.DB.uid('sess'),
      name: existingSession?.name || name,
      date: existingSession?.date || AppState.currentDate,
      startedAt: existingSession?.startedAt || Date.now()
    };
    AppState.currentDate = AppState.activeWorkout.date;
    global.TimerEngine.resetWorkoutClock();
    global.TimerEngine.startWorkoutClock();
    if (AppState.view !== 'log') await switchView('log');
    else await renderDailyLog();
    toast(`Started: ${AppState.activeWorkout.name}`);
  }

  async function openFinishWorkoutModal() {
    if (!AppState.activeWorkout.running) return;
    const date = AppState.activeWorkout.date;
    const endedAt = Date.now();
    const elapsedSec = Math.max(60, global.TimerEngine.getWorkoutElapsedSec());
    const [sets, bands] = await Promise.all([
      global.DB.db.sets.where('date').equals(date).toArray(),
      global.DB.db.bands.toArray()
    ]);
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
    const completedSets = sets.filter((s) => s.completed);
    let volume = 0;
    for (const s of completedSets) {
      if (s.setType !== 'W') volume += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
    }

    openModal('Finish & Save Workout', `
      <form id="finish-session-form">
        <div class="form-group">
          <label class="form-label">Session Name</label>
          <input type="text" name="name" class="input" value="${esc(AppState.activeWorkout.name)}" />
        </div>
        <div class="session-stats-grid" style="margin-bottom:14px;">
          <div class="session-stat-pill"><strong class="mono">${Math.round(elapsedSec / 60)}m</strong><span class="text-xs muted">Duration</span></div>
          <div class="session-stat-pill"><strong class="mono">${completedSets.length}/${sets.length}</strong><span class="text-xs muted">Sets Done</span></div>
          <div class="session-stat-pill"><strong class="mono">${Math.round(volume)} kg</strong><span class="text-xs muted">Volume</span></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Start Time</label><input type="time" name="startTime" class="input mono" value="${tsToTimeInput(AppState.activeWorkout.startedAt)}" /></div>
          <div class="form-group"><label class="form-label">End Time</label><input type="time" name="endTime" class="input mono" value="${tsToTimeInput(endedAt)}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Session RPE (1–10)</label><input type="number" min="1" max="10" step="0.5" name="rpe" class="input mono" placeholder="e.g. 8" /></div>
          <div class="form-group"><label class="form-label">Duration (min)</label><input type="number" name="durationMin" class="input mono" value="${Math.max(1, Math.round(elapsedSec / 60))}" /></div>
        </div>
        <div class="form-group">
          <label class="form-label">Session Note</label>
          <textarea name="note" class="textarea" style="min-height:60px;" placeholder="How did joints, energy, and alignment feel?"></textarea>
        </div>
      </form>
    `, `
      <button class="btn btn-ghost" data-action="close-modal">Keep Training</button>
      <button class="btn btn-primary" data-action="confirm-finish-workout">Save Completed Session</button>
    `);
  }

  async function confirmFinishWorkout() {
    const form = document.getElementById('finish-session-form');
    if (!form) return;
    const fd = new FormData(form);
    const date = AppState.activeWorkout.date;
    const startedAt = timeInputToTs(date, fd.get('startTime'));
    const endedAt = timeInputToTs(date, fd.get('endTime'));
    const durMin = Number(fd.get('durationMin')) || Math.max(1, Math.round((endedAt - startedAt) / 60000));

    await global.DB.db.sessions.put({
      id: AppState.activeWorkout.sessionId || global.DB.uid('sess'),
      date,
      name: (fd.get('name') || 'Workout Session').trim(),
      startedAt,
      endedAt,
      durationSec: Math.max(60, durMin * 60),
      rpe: fd.get('rpe') !== '' ? Number(fd.get('rpe')) : null,
      note: (fd.get('note') || '').trim()
    });
    await global.DB.touchModified();

    global.TimerEngine.resetWorkoutClock();
    AppState.activeWorkout.running = false;
    AppState.activeWorkout.minimized = false;
    closeModal();
    await renderDailyLog();
    toast('Workout session saved!');
  }

  setInterval(() => {
    if (AppState.activeWorkout.running) {
      const src = document.getElementById('workout-timer-display');
      if (!src) return;
      const m1 = document.getElementById('aw-clock-mirror');
      const m2 = document.getElementById('live-clock-display');
      if (m1) m1.textContent = src.textContent;
      if (m2) m2.textContent = src.textContent;
    }
  }, 1000);

  // ==========================================================================
  // LIVE UI CONFIG & NAVIGATION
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

  async function switchView(viewId) {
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
  // VIEW 1: DAILY LOG — SWITCHES BETWEEN LIVE FOCUS MODE & STANDARD/COMPLETED VIEW
  // ==========================================================================
  async function getOrCreateWorkoutMeta(date) {
    let w = await global.DB.db.workouts.get(date);
    if (!w) w = { date, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, exerciseOrder: [], supersets: {} };
    return w;
  }

  async function renderLiveFocusView(workout, sets, exMap, catMap, bandMap) {
    const container = document.getElementById('live-focus-container');
    const std = document.getElementById('standard-log-container');
    container.classList.remove('hidden');
    std.classList.add('hidden');

    const cfg = AppState.uiConfig;
    const done = sets.filter((s) => s.completed).length;
    const total = sets.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const clockStr = document.getElementById('workout-timer-display')?.textContent || '00:00';

    // Group sets by exercise
    const groupedMap = new Map();
    for (const exId of (workout.exerciseOrder || [])) {
      if (exMap[exId]) groupedMap.set(exId, []);
    }
    for (const s of sets) {
      if (!groupedMap.has(s.exerciseId)) groupedMap.set(s.exerciseId, []);
      groupedMap.get(s.exerciseId).push(s);
    }

    // Fetch previous session's sets per exercise for "Prev Ghost" & overload delta
    const prevByEx = {};
    for (const exId of groupedMap.keys()) {
      const hist = await global.DB.db.sets.where('exerciseId').equals(exId).toArray();
      const prevDates = [...new Set(hist.filter((s) => s.date < AppState.currentDate).map((s) => s.date))].sort();
      const lastDate = prevDates[prevDates.length - 1];
      prevByEx[exId] = lastDate ? hist.filter((s) => s.date === lastDate).sort((a, b) => a.sortOrder - b.sortOrder) : [];
    }

    const cards = [];
    for (const [exId, exSets] of groupedMap.entries()) {
      const ex = exMap[exId] || { id: exId, name: exId, tracking: { weight: true, reps: true }, weightIncrement: 2.5 };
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
            <span class="stepper-unit">${unit}</span>
            <button type="button" class="stepper-btn" data-action="inline-step" data-set-id="${s.id}" data-field="${field}" data-delta="${step}">+</button>
          </div>
        `;

        return `
          <div class="live-set-row ${s.completed ? 'completed' : ''}">
            <div class="live-set-top">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="set-num mono type-${s.setType || 'N'}">${(s.setType && s.setType !== 'N') ? s.setType : (idx + 1)}</span>
                ${ex.unilateralMode === 'split_lr' ? `
                  <button class="badge badge-info" style="border:none;cursor:pointer;" data-action="inline-toggle-side" data-set-id="${s.id}">${s.side || 'R'}</button>
                ` : ''}
                ${prev ? `<button type="button" class="prev-ghost-pill mono" data-action="copy-ghost-set" data-set-id="${s.id}" data-prev-w="${prev.weight ?? ''}" data-prev-r="${prev.reps ?? ''}" data-prev-h="${prev.holdSec ?? ''}" data-prev-b="${prev.bandId ?? ''}" data-prev-d="${prev.distance ?? ''}" title="Tap to copy previous set">Prev: ${esc(formatSetBrief(prev, bandMap))}</button>` : ''}
                ${deltaHTML}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <button class="icon-btn xs" data-action="edit-set" data-set-id="${s.id}" data-ex-id="${exId}" title="Tags, Type & Comment"><i data-lucide="more-horizontal"></i></button>
                <button class="set-check ${s.completed ? 'checked' : ''}" data-action="toggle-set-complete" data-set-id="${s.id}" data-ex-id="${exId}">
                  <i data-lucide="check" style="width:14px;height:14px;"></i>
                </button>
              </div>
            </div>
            <div class="live-set-inputs">
              ${t.weight ? stepField('weight', s.weight, inc, cfg.weightUnit) : ''}
              ${t.band ? `
                <select class="select-sm" data-inline-field="bandId" data-set-id="${s.id}">
                  <option value="">Band</option>
                  ${Object.values(bandMap).map((b) => `<option value="${b.id}" ${s.bandId === b.id ? 'selected' : ''}>${esc(b.name.split(' ')[0])} (${b.kgEstimate}kg)</option>`).join('')}
                </select>
              ` : ''}
              ${t.reps ? stepField('reps', s.reps, 1, 'rep') : ''}
              ${t.hold ? stepField('holdSec', s.holdSec, 5, 's') : ''}
              ${t.breaths ? stepField('breaths', s.breaths, 1, 'br') : ''}
              ${t.distance ? stepField('distance', s.distance, 5, cfg.distanceUnit) : ''}
              ${t.time ? stepField('timeSec', s.timeSec, 15, 's') : ''}
              ${t.rir ? stepField('rir', s.rir, 0.5, 'RIR') : ''}
            </div>
          </div>
        `;
      }).join('');

      cards.push(`
        <article class="exercise-card" id="ex-card-${exId}">
          <div class="ex-card-header">
            <div class="ex-title-block" data-action="open-dossier-card" data-ex-id="${exId}">
              <span class="cat-dot" style="background:${cat ? cat.color : '#14B8A6'}"></span>
              <span class="ex-name">${esc(ex.name)}</span>
            </div>
            <div class="ex-card-actions">
              ${ex.timerPreset ? `<button class="icon-btn sm" data-action="run-ex-timer" data-ex-id="${exId}" title="Active Drill Timer"><i data-lucide="timer"></i></button>` : ''}
              <button class="icon-btn sm" data-action="start-rest-for-ex" data-ex-id="${exId}" title="Rest ${ex.defaultRestSec || 60}s"><i data-lucide="coffee"></i></button>
              <button class="icon-btn sm" data-action="open-dossier-card" data-ex-id="${exId}" title="Dossier & Demo"><i data-lucide="info"></i></button>
              <button class="icon-btn sm" data-action="open-ex-card-menu" data-ex-id="${exId}"><i data-lucide="more-horizontal"></i></button>
            </div>
          </div>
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
              Started ${fmtClockTime(AppState.activeWorkout.startedAt)} · <strong style="color:var(--accent);" id="live-clock-display">${clockStr}</strong> · ${done}/${total} sets
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button class="icon-btn sm" data-action="minimize-live-workout" title="Minimize to browse Atlas/Graphs"><i data-lucide="minimize-2"></i></button>
            <button class="icon-btn sm" data-action="toggle-active-workout-pause" title="Pause/Resume"><i data-lucide="${AppState.activeWorkout.paused ? 'play' : 'pause'}"></i></button>
            <button class="btn btn-sm btn-primary" data-action="open-finish-workout-modal">Finish</button>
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

    const [workout, sets, sessions, exercises, categories, bands, phases, protocols] = await Promise.all([
      getOrCreateWorkoutMeta(date),
      global.DB.db.sets.where('date').equals(date).sortBy('sortOrder'),
      global.DB.db.sessions.where('date').equals(date).toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.phases.orderBy('sortOrder').toArray(),
      global.DB.db.matchProtocols.toArray()
    ]);

    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));

    // If Live Focus Mode is active & not minimized, render the dedicated Live Interface!
    if (AppState.activeWorkout.running && !AppState.activeWorkout.minimized && AppState.activeWorkout.date === date) {
      await renderLiveFocusView(workout, sets, exMap, catMap, bandMap);
      return;
    }

    document.getElementById('live-focus-container').classList.add('hidden');
    document.getElementById('standard-log-container').classList.remove('hidden');

    const widgets = [];

    // Completed Session Cards (Stored Proof of Workout!)
    if (sessions.length) {
      let dayVol = 0;
      for (const s of sets) {
        if (s.setType !== 'W') dayVol += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
      }
      for (const sess of sessions) {
        widgets.push(`
          <div class="completed-session-card">
            <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
              <div>
                <span class="badge badge-success">✓ COMPLETED SESSION</span>
                <div style="font-weight:700;font-size:15px;margin-top:4px;">${esc(sess.name)}</div>
                <div class="text-xs mono muted">${fmtClockTime(sess.startedAt)} – ${fmtClockTime(sess.endedAt)}</div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="icon-btn xs" data-action="reopen-session" data-sess-id="${sess.id}" title="Reopen in Live Mode"><i data-lucide="play"></i></button>
                <button class="icon-btn xs" data-action="save-day-as-routine" title="Save Day as Routine"><i data-lucide="bookmark-plus"></i></button>
                <button class="icon-btn xs danger" data-action="delete-session" data-sess-id="${sess.id}" title="Delete Session Card"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            <div class="session-stats-grid">
              <div class="session-stat-pill"><strong class="mono">${Math.round((sess.durationSec || 0) / 60)} min</strong><span class="text-xs muted">Time</span></div>
              <div class="session-stat-pill"><strong class="mono">${sets.length}</strong><span class="text-xs muted">Sets</span></div>
              <div class="session-stat-pill"><strong class="mono">${Math.round(dayVol)} kg</strong><span class="text-xs muted">Volume</span></div>
              ${sess.rpe ? `<div class="session-stat-pill"><strong class="mono">${sess.rpe}/10</strong><span class="text-xs muted">RPE</span></div>` : ''}
            </div>
            ${sess.note ? `<div class="text-xs" style="margin-top:8px;color:var(--text-secondary);">“${esc(sess.note)}”</div>` : ''}
          </div>
        `);
      }
    }

    // Start Workout Launch Card
    if (!AppState.activeWorkout.running) {
      widgets.push(`
        <div class="card" style="padding:10px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(20,184,166,0.08);border-color:rgba(20,184,166,0.28);">
          <div>
            <strong style="font-size:13.5px;">Start Live Workout</strong>
            <div class="text-xs muted">Opens focused logger with inline steppers & start/end clock.</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm btn-secondary" data-action="open-load-routine">Routine</button>
            <button class="btn btn-sm btn-primary" data-action="start-freestyle-workout"><i data-lucide="play"></i> Start</button>
          </div>
        </div>
      `);
    }

    const activePhase = phases.find((p) => p.active);
    if (cfg.showPhaseWidget && activePhase) {
      const doneMs = (activePhase.milestones || []).filter((m) => m.done).length;
      widgets.push(`
        <div class="card" style="padding:10px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;"><span class="badge badge-teal">${esc(activePhase.months)}</span><strong style="font-size:13px;">${esc(activePhase.name)}</strong></div>
            <div class="text-xs muted" style="margin-top:3px;">${esc(activePhase.loadingNote || activePhase.objective)}</div>
          </div>
          <span class="badge mono">${doneMs}/${(activePhase.milestones || []).length}</span>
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
          <div style="margin-top:8px;">
            <div class="text-xs muted" style="font-weight:600;margin-bottom:4px;">${title}</div>
            <div class="anchor-drills-row">
              ${anchorDrills.map((d) => {
                const isDone = Boolean(doneMap[d.id]);
                const exObj = exMap[d.id];
                return `
                  <div class="anchor-pill ${isDone ? 'done' : ''}" data-action="toggle-anchor-pill" data-slot="${slotKey}" data-ex-id="${d.id}">
                    <span class="text-xs" style="font-weight:600;">${isDone ? '✓ ' : ''}${esc(d.short)}</span>
                    ${exObj?.timerPreset ? `<button class="icon-btn xs" data-action="run-ex-timer" data-ex-id="${d.id}" title="Active Drill Timer"><i data-lucide="play"></i></button>` : ''}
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
            <strong style="font-size:13.5px;display:flex;align-items:center;gap:6px;"><i data-lucide="compass" style="width:16px;height:16px;color:var(--accent);"></i>Daily 8-Min Anchor</strong>
            <button class="pill-btn sm" data-action="log-anchor-as-sets">+ Log Sets</button>
          </div>
          ${renderToggleRow('anchorMorning', 'Morning Reset')}
          ${renderToggleRow('anchorPre', 'Pre-Workout Reset')}
        </div>
      `);
    }

    if (cfg.showMatchBanner && protocols.length) {
      const mp = protocols[0];
      const checkedCount = Object.values(workout.matchChecks || {}).filter(Boolean).length;
      widgets.push(`
        <div class="card" style="padding:9px 12px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;" data-action="open-match-mode">
          <div style="display:flex;align-items:center;gap:8px;">
            <i data-lucide="shield-check" style="width:17px;height:17px;color:var(--amber);"></i>
            <div><strong style="font-size:13px;">${esc(mp.name)}</strong><div class="text-xs muted">Primers: ${checkedCount}/${(mp.preMatchSteps || []).length} · Post-Match Timer</div></div>
          </div>
          <i data-lucide="chevron-right" style="width:16px;height:16px;color:var(--text-muted);"></i>
        </div>
      `);
    }

    document.getElementById('log-widgets-slot').innerHTML = widgets.join('');

    const commentBar = document.getElementById('workout-comment-bar');
    if (workout.comment) {
      document.getElementById('workout-comment-text').textContent = workout.comment;
      commentBar.classList.remove('hidden');
    } else commentBar.classList.add('hidden');

    const groupedMap = new Map();
    for (const exId of (workout.exerciseOrder || [])) {
      if (exMap[exId]) groupedMap.set(exId, []);
    }
    for (const s of sets) {
      if (!groupedMap.has(s.exerciseId)) groupedMap.set(s.exerciseId, []);
      groupedMap.get(s.exerciseId).push(s);
    }

    const listEl = document.getElementById('workout-exercises-list');
    const emptyEl = document.getElementById('workout-empty-state');
    const quickNavEl = document.getElementById('quick-nav-list');

    if (groupedMap.size === 0) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      if (quickNavEl) quickNavEl.innerHTML = '<p class="text-sm muted" style="padding:12px;">No exercises logged today.</p>';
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
      const ex = exMap[exId] || { id: exId, name: exId, tracking: { weight: true, reps: true }, dossier: {} };
      const cat = catMap[ex.categoryId];
      const ssGroup = workout.supersets?.[exId] || null;
      const doneCount = exSets.filter((s) => s.completed).length;

      navItemsHTML.push(`
        <button class="nav-item" style="width:100%;" data-action="scroll-to-ex" data-ex-id="${exId}">
          <span class="cat-dot" style="background:${cat ? cat.color : '#14B8A6'}"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ex.name)}</span>
          <span class="badge mono">${doneCount}/${exSets.length}</span>
        </button>
      `);

      const rowsHTML = exSets.map((s, idx) => {
        const parts = [];
        if (s.side) parts.push(`<span class="badge badge-info">${esc(s.side)}</span>`);
        if (s.weight != null && s.weight !== '') parts.push(`${s.weight} ${cfg.weightUnit}`);
        if (s.bandId && bandMap[s.bandId]) parts.push(`<span class="badge" style="border-left:3px solid ${bandMap[s.bandId].color}">${esc(bandMap[s.bandId].name.split(' ')[0])}</span>`);
        if (s.reps != null && s.reps !== '') parts.push(`× ${s.reps}`);
        if (s.distance) parts.push(`${s.distance} ${cfg.distanceUnit}`);
        if (s.timeSec) parts.push(`${global.TimerEngine.formatSec(s.timeSec)}`);
        if (s.holdSec) parts.push(`${s.holdSec}s hold`);
        if (s.breaths) parts.push(`${s.breaths} breaths`);

        const metaChips = [];
        if (cfg.setFields.rir && s.rir != null && s.rir !== '') metaChips.push(`<span class="badge badge-teal">${s.rir} RIR</span>`);
        if (cfg.setFields.qualityTags && Array.isArray(s.qualityTags)) s.qualityTags.forEach((tag) => metaChips.push(`<span class="badge">${esc(tag)}</span>`));
        if (cfg.setFields.commentIcon && s.comment) metaChips.push(`<span class="badge" title="${esc(s.comment)}">💬</span>`);

        const setType = s.setType || 'N';
        return `
          <div class="set-row ${s.completed ? 'completed' : ''}" data-action="edit-set" data-set-id="${s.id}" data-ex-id="${exId}">
            <div class="set-num mono type-${setType}">${setType === 'N' ? (idx + 1) : setType}</div>
            <div class="set-main">
              <div class="set-metrics mono">${parts.join(' ') || 'Tap to log'}</div>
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
              <span class="cat-dot" style="background:${cat ? cat.color : '#14B8A6'}"></span>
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
      ${recentDates.length ? recentDates.map((d) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);"><div class="text-xs mono muted">${d}</div><div class="text-sm mono">${sets.filter((s) => s.date === d).map((s) => formatSetBrief(s, bandMap)).join(' · ')}</div></div>`).join('') : '<p class="text-xs muted">No history yet.</p>'}
    `;
    refreshIcons();
  }

  function formatSetBrief(s, bandMap = {}) {
    const bits = [];
    if (s.side) bits.push(s.side);
    if (s.weight != null && s.weight !== '') bits.push(`${s.weight}kg`);
    if (s.bandId && bandMap[s.bandId]) bits.push(bandMap[s.bandId].name.split(' ')[0]);
    if (s.reps != null && s.reps !== '') bits.push(`×${s.reps}`);
    if (s.holdSec) bits.push(`${s.holdSec}s`);
    if (s.breaths) bits.push(`${s.breaths}br`);
    if (s.distance) bits.push(`${s.distance}m`);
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
      return /\.(mp4|webm|mov)(\?|$)/i.test(ex.media.value)
        ? `<video src="${esc(ex.media.value)}" controls playsinline style="width:100%;max-height:240px;border-radius:10px;margin-bottom:12px;background:#000;"></video>`
        : `<img src="${esc(ex.media.value)}" alt="${esc(ex.name)}" style="width:100%;max-height:240px;object-fit:contain;border-radius:10px;margin-bottom:12px;background:#0B1220;" />`;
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
  // SET EDITOR MODAL, DOSSIER & EXERCISE EDITOR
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
          ${t.hold ? `<div class="form-group"><label class="form-label">Hold (sec)</label><input type="number" step="1" name="holdSec" class="input mono" value="${existing?.holdSec ?? prevSet.holdSec ?? ''}" /></div>` : ''}
          ${t.breaths ? `<div class="form-group"><label class="form-label">Breaths</label><input type="number" step="1" name="breaths" class="input mono" value="${existing?.breaths ?? prevSet.breaths ?? 5}" /></div>` : ''}
          ${t.distance ? `<div class="form-group"><label class="form-label">Distance (${AppState.uiConfig.distanceUnit})</label><input type="number" step="1" name="distance" class="input mono" value="${existing?.distance ?? prevSet.distance ?? ''}" /></div>` : ''}
          ${t.time ? `<div class="form-group"><label class="form-label">Time (sec)</label><input type="number" step="1" name="timeSec" class="input mono" value="${existing?.timeSec ?? prevSet.timeSec ?? ''}" /></div>` : ''}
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
      date: AppState.currentDate, exerciseId: exId,
      sortOrder: existing ? existing.sortOrder : (todaySets.length + 1),
      setType: fd.get('setType') || 'N', side: fd.get('side') || null,
      weight: numOrNull('weight'), reps: numOrNull('reps'), bandId: fd.get('bandId') || null,
      distance: numOrNull('distance'), timeSec: numOrNull('timeSec'),
      holdSec: numOrNull('holdSec'), breaths: numOrNull('breaths'), rir: numOrNull('rir'),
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
    const ex = await global.DB.db.exercises.get(exId);
    if (!ex) return;
    const mediaHTML = await buildMediaBlockHTML(ex);
    const d = ex.dossier || {};
    const muscles = [
      ...(ex.primaryMuscles || []).map((m) => `<span class="badge badge-teal">${esc(global.AnatomyAtlas.STRUCT_MAP[m]?.name || m)}</span>`),
      ...(ex.secondaryMuscles || []).map((m) => `<span class="badge">${esc(global.AnatomyAtlas.STRUCT_MAP[m]?.name || m)}</span>`)
    ].join(' ');
    openModal(ex.name, `
      ${mediaHTML}
      ${d.target ? `<div class="badge badge-teal" style="margin-bottom:10px;">${esc(d.target)}</div>` : ''}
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
    const [ex, categories] = await Promise.all([
      exId ? global.DB.db.exercises.get(exId) : Promise.resolve(null),
      global.DB.db.categories.orderBy('sortOrder').toArray()
    ]);
    const e = ex || {
      id: '', name: '', categoryId: categories[0]?.id || '', isFavorite: false,
      weightIncrement: 2.5, defaultRestSec: 60, unilateralMode: 'bilateral',
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      timerPreset: null, primaryMuscles: [], secondaryMuscles: [],
      dossier: { target: '', setup: '', execution: '', why: '', whyNot: '', mistake: '' }, media: null
    };
    const t = e.tracking || {}, d = e.dossier || {}, tp = e.timerPreset || { mode: '', label: '', cycles: 1, phases: [] };

    openModal(exId ? 'Edit Exercise' : 'New Exercise', `
      ${!exId ? `<div class="card" style="padding:10px;margin-bottom:14px;background:var(--bg-input);"><div class="form-label">ONLINE EXERCISE FETCHER</div><div style="display:flex;gap:6px;"><input type="text" id="online-ex-query" class="input" placeholder="Search Wger (e.g. Squat)..." /><button type="button" class="btn btn-secondary" data-action="search-online-exercise">Fetch</button></div><div id="online-ex-results" style="margin-top:8px;"></div></div>` : ''}
      <form id="exercise-editor-form" data-ex-id="${e.id || ''}">
        <div class="form-group"><label class="form-label">Exercise Name</label><input type="text" name="name" id="ex-ed-name" class="input" value="${esc(e.name)}" required /></div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Category</label><select name="categoryId" class="select">${categories.map((c) => `<option value="${c.id}" ${e.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Side Mode</label><select name="unilateralMode" class="select"><option value="bilateral" ${e.unilateralMode === 'bilateral' ? 'selected' : ''}>Bilateral</option><option value="split_lr" ${e.unilateralMode === 'split_lr' ? 'selected' : ''}>Single-Card L/R Split</option><option value="linked" ${e.unilateralMode === 'linked' ? 'selected' : ''}>Linked Separate Side</option></select></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Default Rest (sec)</label><input type="number" name="defaultRestSec" class="input mono" value="${e.defaultRestSec ?? 60}" /></div>
          <div class="form-group"><label class="form-label">Weight Increment</label><input type="number" step="0.25" name="weightIncrement" class="input mono" value="${e.weightIncrement ?? 2.5}" /></div>
        </div>
        <div class="form-group"><label class="form-label">Tracking Fields</label><div style="display:flex;flex-wrap:wrap;gap:6px;">${['weight', 'reps', 'band', 'distance', 'time', 'hold', 'breaths', 'rir'].map((k) => `<label class="chip ${t[k] ? 'active' : ''}" style="cursor:pointer;"><input type="checkbox" name="track_${k}" ${t[k] ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${k.toUpperCase()}</label>`).join('')}</div></div>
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
    for (const k of ['weight', 'reps', 'band', 'distance', 'time', 'hold', 'breaths', 'rir']) tracking[k] = fd.get(`track_${k}`) === 'on';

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
    await global.DB.db.exercises.put({
      ...(existing || {}), id: exId, name, categoryId: fd.get('categoryId'),
      unilateralMode: fd.get('unilateralMode') || 'bilateral',
      defaultRestSec: Number(fd.get('defaultRestSec')) || 60,
      weightIncrement: Number(fd.get('weightIncrement')) || 2.5,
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
  // VIEW 2: TRUE FITNOTES 2-LEVEL ROUTINES (Program -> Days -> Categorized Picker + 3 Modes)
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
            ${programs.map((p) => `
              <button class="chip ${activeProg?.id === p.id ? 'active' : ''}" data-action="select-program" data-prog-id="${p.id}">
                ${esc(p.name)} (${(p.days || []).length})
              </button>
            `).join('')}
          </div>
          <button class="btn btn-sm btn-primary" data-action="open-program-editor"><i data-lucide="plus"></i> New Routine</button>
        </div>

        ${activeProg ? `
          <div class="card" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:rgba(20,184,166,0.06);">
            <div>
              <strong style="font-size:15px;">${esc(activeProg.name)}</strong>
              <div class="text-xs muted">${(activeProg.days || []).length} workout days in this routine</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-primary" data-action="open-day-editor" data-prog-id="${activeProg.id}"><i data-lucide="plus"></i> Add Day</button>
              <button class="icon-btn sm" data-action="open-program-editor" data-prog-id="${activeProg.id}" title="Rename / Delete Routine"><i data-lucide="pencil"></i></button>
            </div>
          </div>

          ${(activeProg.days || []).map((day, dIdx) => `
            <div class="card">
              <div class="card-header" style="flex-wrap:wrap;">
                <div>
                  ${day.dayHint ? `<span class="badge badge-teal">${esc(day.dayHint)}</span>` : ''}
                  <strong style="margin-left:${day.dayHint ? '6px' : '0'};">${esc(day.name)}</strong>
                </div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                  <button class="btn btn-sm btn-primary" data-action="start-routine-day" data-prog-id="${activeProg.id}" data-day-id="${day.id}"><i data-lucide="play"></i> Start</button>
                  <button class="btn btn-sm btn-secondary" data-action="open-add-ex-to-day" data-prog-id="${activeProg.id}" data-day-id="${day.id}">+ Exercise</button>
                  <button class="icon-btn xs" data-action="move-routine-day" data-prog-id="${activeProg.id}" data-day-idx="${dIdx}" data-dir="-1" title="Move Up"><i data-lucide="arrow-up"></i></button>
                  <button class="icon-btn xs" data-action="move-routine-day" data-prog-id="${activeProg.id}" data-day-idx="${dIdx}" data-dir="1" title="Move Down"><i data-lucide="arrow-down"></i></button>
                  <button class="icon-btn xs" data-action="open-day-editor" data-prog-id="${activeProg.id}" data-day-id="${day.id}" title="Rename/Delete Day"><i data-lucide="pencil"></i></button>
                </div>
              </div>

              ${(day.items || []).length ? (day.items || []).map((it, iIdx) => {
                const ex = exMap[it.exerciseId];
                const modeBadge = it.mode === 'predefined'
                  ? `Predefined (${(it.presetSets || []).length} sets)`
                  : (it.mode === 'on_the_fly' ? 'On the Fly' : 'Copy Previous');
                const previewStr = it.mode === 'predefined' && (it.presetSets || []).length
                  ? ' · ' + it.presetSets.slice(0, 3).map((ps) => formatSetBrief(ps, bandMap)).join(', ')
                  : '';
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.08);">
                    <div style="min-width:0;flex:1;cursor:pointer;" data-action="open-day-item-config" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}">
                      <div class="text-sm"><strong>${esc(ex ? ex.name : it.exerciseId)}</strong></div>
                      <div class="text-xs muted mono">${modeBadge}${esc(previewStr)}</div>
                    </div>
                    <div style="display:flex;gap:2px;flex-shrink:0;">
                      <button class="icon-btn xs" data-action="move-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}" data-dir="-1"><i data-lucide="chevron-up"></i></button>
                      <button class="icon-btn xs" data-action="move-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}" data-dir="1"><i data-lucide="chevron-down"></i></button>
                      <button class="icon-btn xs" data-action="open-day-item-config" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}" title="Configure Mode & Sets"><i data-lucide="sliders-horizontal"></i></button>
                      <button class="icon-btn xs danger" data-action="remove-day-item" data-prog-id="${activeProg.id}" data-day-id="${day.id}" data-item-idx="${iIdx}"><i data-lucide="x"></i></button>
                    </div>
                  </div>
                `;
              }).join('') : '<p class="text-xs muted" style="margin:4px 0 0;">No exercises in this day yet. Tap + Exercise.</p>'}
            </div>
          `).join('')}
        ` : '<div class="empty-state"><p>Create your first Routine above.</p></div>'}
      `;
    } else if (sub === 'exercises-db') {
      const [exercises, categories] = await Promise.all([global.DB.db.exercises.orderBy('name').toArray(), global.DB.db.categories.toArray()]);
      const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
      vp.innerHTML = `
        <div style="display:flex;gap:8px;margin-bottom:12px;">
          <div class="search-box"><i data-lucide="search"></i><input type="text" id="ex-db-search" placeholder="Search exercises..." /></div>
          <button class="btn btn-primary" data-action="open-exercise-editor"><i data-lucide="plus"></i> New</button>
        </div>
        <div>
          ${exercises.map((ex) => {
            const cat = catMap[ex.categoryId];
            return `
              <div class="card ex-db-item" data-search="${esc(ex.name.toLowerCase())}" style="padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="min-width:0;flex:1;cursor:pointer;" data-action="open-dossier-card" data-ex-id="${ex.id}">
                  <div style="display:flex;align-items:center;gap:6px;"><span class="cat-dot" style="background:${cat ? cat.color : '#14B8A6'}"></span><strong>${esc(ex.name)}</strong>${ex.isFavorite ? '<span style="color:var(--amber);">★</span>' : ''}</div>
                  <div class="text-xs muted">${esc(cat ? cat.name : '')} ${ex.lastUsed ? `· Last: ${ex.lastUsed}` : ''}</div>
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
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;">Categories</h3>
          <button class="btn btn-sm btn-primary" data-action="open-category-editor"><i data-lucide="plus"></i> New Category</button>
        </div>
        ${categories.map((c) => `
          <div class="card" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:10px;"><span class="cat-dot" style="width:14px;height:14px;background:${c.color}"></span><strong>${esc(c.name)}</strong></div>
            <div style="display:flex;gap:4px;">
              <button class="icon-btn sm" data-action="open-category-editor" data-cat-id="${c.id}"><i data-lucide="pencil"></i></button>
              <button class="icon-btn sm danger" data-action="delete-category" data-cat-id="${c.id}"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
        `).join('')}
      `;
    } else if (sub === 'phases-db') {
      const [phases, protocols] = await Promise.all([global.DB.db.phases.orderBy('sortOrder').toArray(), global.DB.db.matchProtocols.toArray()]);
      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;">Training Phases & Milestones</h3>
          <button class="btn btn-sm btn-primary" data-action="open-phase-editor"><i data-lucide="plus"></i> Add Phase</button>
        </div>
        ${phases.map((p) => `
          <div class="card" style="${p.active ? 'border-color:var(--accent);' : ''}">
            <div class="card-header">
              <div><span class="badge ${p.active ? 'badge-teal' : ''}">${esc(p.months)}</span><strong style="margin-left:6px;">${esc(p.name)}</strong></div>
              <div style="display:flex;gap:4px;">
                ${!p.active ? `<button class="btn btn-sm btn-secondary" data-action="set-active-phase" data-ph-id="${p.id}">Set Active</button>` : '<span class="badge badge-success">Active</span>'}
                <button class="icon-btn sm" data-action="open-phase-editor" data-ph-id="${p.id}"><i data-lucide="pencil"></i></button>
                <button class="icon-btn sm danger" data-action="delete-phase" data-ph-id="${p.id}"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            <p class="text-sm muted" style="margin:4px 0 8px;">${esc(p.objective)}</p>
            <div class="text-xs" style="color:var(--amber);margin-bottom:10px;"><strong>Note:</strong> ${esc(p.loadingNote)}</div>
            ${(p.milestones || []).map((m) => `<label style="display:flex;align-items:center;gap:8px;padding:5px 0;cursor:pointer;"><input type="checkbox" ${m.done ? 'checked' : ''} data-action="toggle-milestone" data-ph-id="${p.id}" data-ms-id="${m.id}" /><span class="text-sm ${m.done ? 'muted' : ''}" style="${m.done ? 'text-decoration:line-through;' : ''}">${esc(m.label)}</span></label>`).join('')}
          </div>
        `).join('')}
        <div style="display:flex;justify-content:space-between;align-items:center;margin:18px 0 10px;">
          <h3 style="margin:0;">Match / Court Protocols</h3>
          <button class="btn btn-sm btn-secondary" data-action="open-match-editor">Edit Protocol</button>
        </div>
        ${protocols.map((mp) => `<div class="card"><strong>${esc(mp.name)}</strong><p class="text-xs muted">${esc(mp.ruleNote)}</p></div>`).join('')}
      `;
    }
    refreshIcons();
  }

  // FitNotes-Style Categorized Exercise Picker for a Routine Day
  async function openCategorizedPickerForDay(progId, dayId) {
    const [categories, exercises] = await Promise.all([
      global.DB.db.categories.orderBy('sortOrder').toArray(),
      global.DB.db.exercises.orderBy('name').toArray()
    ]);

    const groupsHTML = categories.map((cat) => {
      const catEx = exercises.filter((e) => e.categoryId === cat.id);
      if (!catEx.length) return '';
      return `
        <div style="margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
            <span class="cat-dot" style="background:${cat.color}"></span>
            <span class="form-label" style="margin:0;">${esc(cat.name)}</span>
          </div>
          ${catEx.map((ex) => `
            <div class="picker-row" data-search="${esc((ex.name + ' ' + cat.name).toLowerCase())}" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;margin-bottom:5px;cursor:pointer;" data-action="pick-ex-for-day" data-prog-id="${progId}" data-day-id="${dayId}" data-ex-id="${ex.id}">
              <strong class="text-sm">${esc(ex.name)}</strong>
              <span class="badge">Select →</span>
            </div>
          `).join('')}
        </div>
      `;
    }).join('');

    openModal('Add Exercise to Day (By Category)', `
      <div class="search-box" style="margin-bottom:12px;"><i data-lucide="search"></i><input type="text" id="picker-ex-search" placeholder="Search exercise or category..." /></div>
      <div style="max-height:58dvh;overflow-y:auto;">${groupsHTML}</div>
    `);
  }

  // FitNotes 3-Mode Set Population Configurator (Dynamic to Exercise Tracking Fields!)
  async function openDayItemConfigModal(progId, dayId, exId, itemIdx = null) {
    const [prog, ex, bands] = await Promise.all([
      global.DB.db.routines.get(progId),
      global.DB.db.exercises.get(exId),
      global.DB.db.bands.orderBy('sortOrder').toArray()
    ]);
    if (!prog || !ex) return;
    const day = (prog.days || []).find((d) => d.id === dayId);
    const existingItem = itemIdx !== null ? day?.items?.[itemIdx] : null;
    const mode = existingItem?.mode || 'predefined';
    const presetSets = existingItem?.presetSets?.length ? existingItem.presetSets : [{ weight: null, reps: null, holdSec: null, breaths: null, distance: null, timeSec: null, bandId: null, rir: null, side: null }];
    const t = ex.tracking || { weight: true, reps: true };

    const renderPresetRow = (ps, idx) => `
      <div class="preset-set-row" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:var(--bg-input);border-radius:8px;margin-bottom:6px;">
        <span class="badge mono">#${idx + 1}</span>
        ${ex.unilateralMode === 'split_lr' ? `<select class="select-sm ps-side"><option value="R" ${(ps.side || 'R') === 'R' ? 'selected' : ''}>R</option><option value="L" ${ps.side === 'L' ? 'selected' : ''}>L</option></select>` : ''}
        ${t.weight ? `<input type="number" step="0.5" class="input mono text-xs ps-weight" style="width:74px;padding:6px;" value="${ps.weight ?? ''}" placeholder="kg" />` : ''}
        ${t.band ? `<select class="select-sm ps-band"><option value="">Band</option>${bands.map((b) => `<option value="${b.id}" ${ps.bandId === b.id ? 'selected' : ''}>${esc(b.name.split(' ')[0])}</option>`).join('')}</select>` : ''}
        ${t.reps ? `<input type="number" class="input mono text-xs ps-reps" style="width:68px;padding:6px;" value="${ps.reps ?? ''}" placeholder="reps" />` : ''}
        ${t.hold ? `<input type="number" class="input mono text-xs ps-hold" style="width:74px;padding:6px;" value="${ps.holdSec ?? ''}" placeholder="sec hold" />` : ''}
        ${t.breaths ? `<input type="number" class="input mono text-xs ps-breaths" style="width:74px;padding:6px;" value="${ps.breaths ?? ''}" placeholder="breaths" />` : ''}
        ${t.distance ? `<input type="number" class="input mono text-xs ps-dist" style="width:74px;padding:6px;" value="${ps.distance ?? ''}" placeholder="m" />` : ''}
        ${t.time ? `<input type="number" class="input mono text-xs ps-time" style="width:74px;padding:6px;" value="${ps.timeSec ?? ''}" placeholder="sec" />` : ''}
        ${t.rir ? `<input type="number" step="0.5" class="input mono text-xs ps-rir" style="width:64px;padding:6px;" value="${ps.rir ?? ''}" placeholder="RIR" />` : ''}
        <button type="button" class="icon-btn xs danger" onclick="this.closest('.preset-set-row').remove()" title="Remove Set">×</button>
      </div>
    `;

    openModal(`Configure · ${ex.name}`, `
      <form id="day-item-config-form" data-prog-id="${progId}" data-day-id="${dayId}" data-ex-id="${exId}" data-item-idx="${itemIdx ?? ''}">
        <div class="form-group">
          <label class="form-label">How should sets populate when starting this workout?</label>
          <select name="mode" id="dic-mode-select" class="select" onchange="document.getElementById('dic-predefined-box').classList.toggle('hidden', this.value !== 'predefined')">
            <option value="copy_prev" ${mode === 'copy_prev' ? 'selected' : ''}>1. Copy Previous Sets (Auto-loads your last session)</option>
            <option value="predefined" ${mode === 'predefined' ? 'selected' : ''}>2. Use Predefined Sets (Custom sets for this exercise)</option>
            <option value="on_the_fly" ${mode === 'on_the_fly' ? 'selected' : ''}>3. On the Fly (Blank — record sets during workout)</option>
          </select>
        </div>

        <div id="dic-predefined-box" class="${mode === 'predefined' ? '' : 'hidden'}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="form-label" style="margin:0;">PREDEFINED SETS (${Object.keys(t).filter((k) => t[k]).join(', ').toUpperCase()})</span>
            <button type="button" class="btn btn-sm btn-secondary" data-action="add-preset-row" data-ex-id="${exId}">+ Add Set</button>
          </div>
          <div id="dic-preset-rows">
            ${presetSets.map((ps, i) => renderPresetRow(ps, i)).join('')}
          </div>
        </div>
      </form>
    `, `
      <button class="btn btn-ghost" data-action="close-modal">Cancel</button>
      <button class="btn btn-primary" data-action="save-day-item-config">Save to Day</button>
    `);
  }

  async function startRoutineDay(progId, dayId) {
    const prog = await global.DB.db.routines.get(progId);
    const day = prog?.days?.find((d) => d.id === dayId);
    if (!day) return;

    const w = await getOrCreateWorkoutMeta(AppState.currentDate);
    const existingDaySets = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();
    let orderCounter = existingDaySets.length;

    for (const item of (day.items || [])) {
      if (!w.exerciseOrder.includes(item.exerciseId)) w.exerciseOrder.push(item.exerciseId);
      if (item.supersetGroup) { w.supersets = w.supersets || {}; w.supersets[item.exerciseId] = item.supersetGroup; }

      if (existingDaySets.some((s) => s.exerciseId === item.exerciseId)) continue;

      if (item.mode === 'on_the_fly') {
        continue; // Leave blank for on-the-fly logging
      } else if (item.mode === 'copy_prev') {
        const hist = await global.DB.db.sets.where('exerciseId').equals(item.exerciseId).toArray();
        const prevDates = [...new Set(hist.filter((s) => s.date < AppState.currentDate).map((s) => s.date))].sort();
        const lastDate = prevDates[prevDates.length - 1];
        if (lastDate) {
          const prevSets = hist.filter((s) => s.date === lastDate).sort((a, b) => a.sortOrder - b.sortOrder);
          for (const ps of prevSets) {
            orderCounter++;
            await global.DB.db.sets.put({ ...ps, id: global.DB.uid('set'), date: AppState.currentDate, sortOrder: orderCounter, completed: false });
          }
        } else {
          // No history yet — seed 1 empty starter row
          orderCounter++;
          await global.DB.db.sets.put({ id: global.DB.uid('set'), date: AppState.currentDate, exerciseId: item.exerciseId, sortOrder: orderCounter, setType: 'N', qualityTags: [], comment: '', completed: false });
        }
      } else if (item.mode === 'predefined') {
        const list = Array.isArray(item.presetSets) && item.presetSets.length ? item.presetSets : [{}];
        for (const ps of list) {
          orderCounter++;
          await global.DB.db.sets.put({
            id: global.DB.uid('set'), date: AppState.currentDate, exerciseId: item.exerciseId, sortOrder: orderCounter,
            setType: ps.setType || 'N', side: ps.side || null,
            weight: ps.weight ?? null, reps: ps.reps ?? null, bandId: ps.bandId || null,
            distance: ps.distance ?? null, timeSec: ps.timeSec ?? null,
            holdSec: ps.holdSec ?? null, breaths: ps.breaths ?? null, rir: ps.rir ?? null,
            qualityTags: [], comment: '', completed: false
          });
        }
      }
    }

    await global.DB.db.workouts.put(w);
    await global.DB.touchModified();
    closeModal();
    await startActiveWorkout(day.name);
  }

  // ==========================================================================
  // VIEW 4: ANALYTICS (Calendar + 13 Graphs + PRs + Breakdown + L/R SYMMETRY)
  // ==========================================================================
  async function renderAnalyticsView() {
    const sub = AppState.subtabs.analytics;
    document.querySelectorAll('#view-analytics .subtab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-subtab') === sub));
    const vp = document.getElementById('analytics-viewport');
    const [exercises, categories, sets, sessions, bands, goals, bodyMetrics, bodyLogs] = await Promise.all([
      global.DB.db.exercises.orderBy('name').toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.sets.toArray(),
      global.DB.db.sessions.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.goals.toArray(),
      global.DB.db.bodyMetrics.toArray(),
      global.DB.db.bodyLogs.orderBy('date').toArray()
    ]);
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

      let cells = '';
      for (let i = 0; i < firstDay; i++) cells += `<div class="cal-cell dim"></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${monthPrefix}-${String(d).padStart(2, '0')}`;
        const info = byDate[iso];
        const cnt = info ? info.sets.length : 0;
        cells += `
          <div class="cal-cell ${iso === today ? 'today' : ''} ${cnt ? 'has-workout' : ''} ${AppState.calSelectedDate === iso ? 'selected-cal' : ''}" data-action="select-cal-date" data-date="${iso}">
            <div style="display:flex;justify-content:space-between;align-items:center;"><span class="mono text-xs">${d}</span>${cnt ? `<span class="cal-set-count mono">${cnt}</span>` : ''}</div>
            <div class="cal-dots">${(info ? [...info.colors] : []).slice(0, 5).map((col) => `<span class="cal-dot" style="background:${col}"></span>`).join('')}</div>
          </div>
        `;
      }

      const selInfo = byDate[AppState.calSelectedDate];
      const daySess = sessions.filter((s) => s.date === AppState.calSelectedDate);
      let previewHTML = `<p class="text-xs muted" style="margin:6px 0 0;">No workouts logged on ${AppState.calSelectedDate}.</p>`;
      if (selInfo?.sets.length) {
        const grouped = {};
        for (const s of selInfo.sets) (grouped[s.exerciseId] ||= []).push(s);
        previewHTML = (daySess.length ? daySess.map((ds) => `<div class="badge badge-success" style="margin-bottom:8px;">✓ ${esc(ds.name)} · ${fmtClockTime(ds.startedAt)}–${fmtClockTime(ds.endedAt)} (${Math.round((ds.durationSec || 0) / 60)}m)</div>`).join(' ') : '') +
          Object.entries(grouped).map(([exId, list]) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);"><strong class="text-sm">${esc(exMap[exId]?.name || exId)}</strong><div class="text-xs mono muted">${list.map((s) => formatSetBrief(s, bandMap)).join(' · ')}</div></div>`).join('');
      }

      vp.innerHTML = `
        <div class="cal-summary-strip">
          <div class="cal-stat-box"><div class="cal-stat-val mono">${monthDays.size}</div><div class="text-xs muted">Workouts</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${monthSets}</div><div class="text-xs muted">Total Sets</div></div>
          <div class="cal-stat-box"><div class="cal-stat-val mono">${Math.round(monthVol)} kg</div><div class="text-xs muted">Volume</div></div>
        </div>
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <button class="icon-btn sm" data-action="cal-prev"><i data-lucide="chevron-left"></i></button>
            <strong>${monthLabel}</strong>
            <button class="icon-btn sm" data-action="cal-next"><i data-lucide="chevron-right"></i></button>
          </div>
          <div class="form-grid-2" style="margin-bottom:10px;">
            <select id="cal-cat-filter" class="select"><option value="">All Categories</option>${categories.map((c) => `<option value="${c.id}" ${AppState.calFilterCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
            <select id="cal-ex-filter" class="select"><option value="">All Exercises</option>${exercises.map((e) => `<option value="${e.id}" ${AppState.calFilterExercise === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
          </div>
          <div class="calendar-grid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => `<div class="cal-day-head">${w}</div>`).join('')}${cells}</div>
        </div>
        <div class="card">
          <div class="card-header" style="margin-bottom:6px;">
            <strong>${formatDateHuman(AppState.calSelectedDate)} (${AppState.calSelectedDate})</strong>
            <button class="btn btn-sm btn-primary" data-action="jump-to-date" data-date="${AppState.calSelectedDate}">Open Full Log</button>
          </div>
          ${previewHTML}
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
          ${exGoals.length ? exGoals.map((g) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
              <div><strong>${esc(g.metricType)}: ${g.targetValue}</strong><div class="text-xs muted">${g.startDate || 'Any'} → ${g.endDate || 'Open'}</div></div>
              <div style="display:flex;gap:4px;">
                <button class="icon-btn sm" data-action="open-goal-editor" data-ex-id="${AppState.prExerciseId}" data-goal-id="${g.id}"><i data-lucide="pencil"></i></button>
                <button class="icon-btn sm danger" data-action="delete-goal" data-goal-id="${g.id}"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
          `).join('') : '<p class="text-xs muted">No goals set.</p>'}
        </div>
      `;
    } else if (sub === 'breakdown-view') {
      const catCounts = {};
      for (const s of sets) { if (s.setType !== 'W') { const cId = exMap[s.exerciseId]?.categoryId || 'other'; catCounts[cId] = (catCounts[cId] || 0) + 1; } }
      const total = Object.values(catCounts).reduce((a, b) => a + b, 0) || 1;
      vp.innerHTML = `<div class="card"><h3 class="card-title" style="margin-bottom:12px;">Working Sets Breakdown by Category</h3>${categories.map((c) => { const cnt = catCounts[c.id] || 0; const pct = Math.round((cnt / total) * 100); return `<div style="margin-bottom:10px;"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><span>${esc(c.name)}</span><span class="mono">${cnt} sets (${pct}%)</span></div><div style="height:8px;background:var(--bg-input);border-radius:99px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:${c.color};"></div></div></div>`; }).join('')}</div>`;
    } else if (sub === 'symmetry-view') {
      // L/R Balance across split_lr exercises + L/R Body Measurements
      const splitEx = exercises.filter((e) => e.unilateralMode === 'split_lr');
      const splitRows = splitEx.map((ex) => {
        const exS = sets.filter((s) => s.exerciseId === ex.id && s.setType !== 'W');
        const lCnt = exS.filter((s) => s.side === 'L').length;
        const rCnt = exS.filter((s) => s.side === 'R').length;
        const tot = lCnt + rCnt;
        if (!tot) return '';
        const lPct = Math.round((lCnt / tot) * 100);
        const rPct = 100 - lPct;
        const sym = Math.round((Math.min(lCnt, rCnt) / Math.max(lCnt, rCnt)) * 100);
        return `
          <div style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;font-size:13px;"><strong>${esc(ex.name)}</strong><span class="badge badge-teal mono">${sym}% sym</span></div>
            <div class="sym-bar-track"><div class="sym-bar-left" style="width:${lPct}%"></div><div class="sym-bar-right" style="width:${rPct}%"></div></div>
            <div style="display:flex;justify-content:space-between;" class="text-xs mono muted"><span>Left: ${lCnt} sets (${lPct}%)</span><span>Right: ${rCnt} sets (${rPct}%)</span></div>
          </div>
        `;
      }).filter(Boolean).join('');

      // Paired Body Measurements (auto-detect Right X / Left X)
      const pairs = [['Biceps', 'bm_biceps_l', 'bm_biceps_r'], ['Thigh', 'bm_thigh_l', 'bm_thigh_r'], ['Calf', 'bm_calf_l', 'bm_calf_r']];
      const latestVal = (mId) => { const arr = bodyLogs.filter((l) => l.metricId === mId); return arr.length ? arr[arr.length - 1].value : null; };
      const bodyPairHTML = pairs.map(([lbl, lId, rId]) => {
        const lv = latestVal(lId), rv = latestVal(rId);
        if (lv == null && rv == null) return '';
        const diff = lv != null && rv != null ? Number((rv - lv).toFixed(2)) : null;
        return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-subtle);"><strong>${lbl}</strong><span class="mono text-sm">L: ${lv ?? '—'} · R: ${rv ?? '—'} ${diff !== null ? `<span class="badge">${diff > 0 ? '+' : ''}${diff} cm</span>` : ''}</span></div>`;
      }).filter(Boolean).join('');

      vp.innerHTML = `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Unilateral L/R Volume Symmetry</h3>
          ${splitRows || '<p class="text-xs muted">Log L/R split exercises (like External Rotation, Calf Hold, or Adductor Shift) to compare Left vs. Right balance.</p>'}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Left vs. Right Body Measurements</h3>
          ${bodyPairHTML || '<p class="text-xs muted">Log Left & Right Biceps, Thigh, or Calf in the Body tab to compare cm symmetry.</p>'}
        </div>
      `;
    }
    refreshIcons();
  }

  // ==========================================================================
  // VIEW 5: BODY TRACKER (With Full Entry History Table: Edit & Delete + Upsert)
  // ==========================================================================
  async function renderBodyView() {
    const vp = document.getElementById('body-viewport');
    const [metrics, logs] = await Promise.all([
      global.DB.db.bodyMetrics.orderBy('sortOrder').toArray(),
      global.DB.db.bodyLogs.orderBy('date').toArray()
    ]);
    if (!AppState.bodySelectedMetricId && metrics.length) AppState.bodySelectedMetricId = metrics[0].id;
    const selMetric = metrics.find((m) => m.id === AppState.bodySelectedMetricId) || metrics[0];
    const selLogs = selMetric ? logs.filter((l) => l.metricId === selMetric.id) : [];

    vp.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <h3 style="margin:0;">Body & Athletic Measurements</h3>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-secondary" data-action="reset-practical-body">Practical Defaults</button>
          <button class="btn btn-sm btn-primary" data-action="open-body-metric-editor"><i data-lucide="plus"></i> New Metric</button>
        </div>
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
                  <button class="icon-btn xs" data-action="open-body-log-modal" data-bm-id="${m.id}" title="Log Entry"><i data-lucide="plus"></i></button>
                  <button class="icon-btn xs" data-action="open-body-metric-editor" data-bm-id="${m.id}" title="Edit Metric"><i data-lucide="pencil"></i></button>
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
          <div class="card-header">
            <strong>${esc(selMetric.name)} Trend (${esc(selMetric.unit)})</strong>
            <button class="btn btn-sm btn-primary" data-action="open-body-log-modal" data-bm-id="${selMetric.id}">+ Log Value</button>
          </div>
          <div style="height:230px;position:relative;margin-bottom:14px;">
            ${selLogs.length ? `<canvas id="body-chart-canvas"></canvas>` : `<div class="empty-state"><p>Log your first measurement to plot trend.</p></div>`}
          </div>
          <h4 class="form-label">RECORDED ENTRIES (EDIT OR DELETE ANY ENTRY)</h4>
          ${selLogs.length ? [...selLogs].reverse().map((l) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border-subtle);">
              <span class="mono text-sm"><strong>${l.value} ${esc(selMetric.unit)}</strong> <span class="text-xs muted">· ${l.date}</span></span>
              <div style="display:flex;gap:4px;">
                <button class="icon-btn xs" data-action="open-body-log-modal" data-bm-id="${selMetric.id}" data-bl-id="${l.id}" title="Edit"><i data-lucide="pencil"></i></button>
                <button class="icon-btn xs danger" data-action="delete-body-log" data-bl-id="${l.id}" title="Delete"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
          `).join('') : '<p class="text-xs muted">No entries recorded yet.</p>'}
        </div>
      ` : ''}
    `;

    if (selMetric && selLogs.length) {
      global.AnalyticsEngine.renderChart('body-chart-canvas', { labels: selLogs.map((l) => l.date), values: selLogs.map((l) => l.value), unit: selMetric.unit, chartType: 'line' }, selMetric.name, selMetric.goalValue);
    }
    refreshIcons();
  }

  // ==========================================================================
  // VIEW 6: AI HUB (DATA EXTRACTION MATRIX + APP_PATCH v3 + SNAPSHOT MANAGER)
  // ==========================================================================
  async function renderAIView() {
    const vp = document.getElementById('ai-viewport');
    const snaps = await global.DB.db.snapshots.orderBy('createdAt').reverse().toArray();
    if (!AppState.extractTo) AppState.extractTo = global.DB.todayISO();
    if (!AppState.extractFrom) AppState.extractFrom = shiftDate(AppState.extractTo, -30);

    vp.innerHTML = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;"><i data-lucide="table-2"></i> Data Extraction Matrix (For AI Analysis)</h3>
        <div class="form-grid-2" style="margin-bottom:8px;">
          <div class="form-group" style="margin:0;"><label class="form-label">From Date</label><input type="date" id="ext-from" class="input mono" value="${AppState.extractFrom}" /></div>
          <div class="form-group" style="margin:0;"><label class="form-label">To Date</label><input type="date" id="ext-to" class="input mono" value="${AppState.extractTo}" /></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          <button class="pill-btn sm" data-action="ext-preset" data-days="7">Last 7d</button>
          <button class="pill-btn sm" data-action="ext-preset" data-days="30">Last 30d</button>
          <button class="pill-btn sm" data-action="ext-preset" data-days="90">Last 90d</button>
          <button class="btn btn-sm btn-primary" data-action="run-data-extract">Generate Table</button>
          <button class="btn btn-sm btn-secondary" data-action="ai-export-builder">Copy Full DB Prompt</button>
        </div>
        <div id="ext-output-slot">
          ${AppState.lastExtract ? renderExtractOutputHTML(AppState.lastExtract) : '<p class="text-xs muted">Select a date range and tap Generate Table to preview, copy as Markdown/AI JSON, or download CSV.</p>'}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><i data-lucide="terminal"></i> Inbound: AI Command Console (APP_PATCH v3)</h3>
          <button class="btn btn-sm btn-ghost" data-action="ai-load-sample">Load Sample Test</button>
        </div>
        <textarea id="ai-patch-input" class="textarea mono text-xs" style="min-height:140px;" placeholder='Paste {"schema": "kineticos-patch-v3", "ops": [...]} here...'></textarea>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn btn-secondary" data-action="ai-preview-patch">Validate & Preview Diff</button>
          <button class="btn btn-primary hidden" id="btn-ai-apply-patch" data-action="ai-apply-patch">Apply Patch</button>
        </div>
        <div id="ai-patch-preview-box" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><i data-lucide="history"></i> Safety Snapshots (${snaps.length})</h3>
          ${snaps.length ? `<button class="btn btn-sm btn-danger" data-action="clear-all-snapshots">Clear All</button>` : ''}
        </div>
        ${snaps.length ? snaps.map((s) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
            <div style="min-width:0;flex:1;">
              <strong class="text-sm">${esc(s.label)}</strong>
              <div class="text-xs muted mono">${new Date(s.createdAt).toLocaleString()}</div>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button class="btn btn-sm btn-secondary" data-action="restore-snapshot" data-snap-id="${s.id}">Restore</button>
              <button class="icon-btn xs" data-action="download-snapshot" data-snap-id="${s.id}" title="Download JSON"><i data-lucide="download"></i></button>
              <button class="icon-btn xs" data-action="rename-snapshot" data-snap-id="${s.id}" title="Rename"><i data-lucide="pencil"></i></button>
              <button class="icon-btn xs danger" data-action="delete-snapshot" data-snap-id="${s.id}" title="Delete"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
        `).join('') : '<p class="text-xs muted">Safety snapshots auto-save before every AI patch or JSON import.</p>'}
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
      </div>
      <div class="extract-table-wrap">
        <table class="extract-table mono">
          <thead><tr><th>Date</th><th>Time</th><th>Dur</th><th>Exercise</th><th>Sets</th><th>Detail</th><th>Top</th><th>RIR</th></tr></thead>
          <tbody>
            ${ext.tableRows.length ? ext.tableRows.map((r) => `<tr><td>${r.date}</td><td>${esc(r.sessionTime)}</td><td>${r.duration}</td><td>${esc(r.exercise)}</td><td>${r.setsCount}</td><td>${esc(r.setsDetail)}</td><td>${r.topLoad}</td><td>${r.avgRir}</td></tr>`).join('') : '<tr><td colspan="8" class="muted">No sets in this date range.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 7: SETTINGS (Sync, Import/Export, UI Customizer, Bands, Tags, Barbell & Plates)
  // ==========================================================================
  async function renderSettingsView() {
    const vp = document.getElementById('settings-viewport');
    const [cfg, bands, qTags] = await Promise.all([
      global.DB.getUIConfig(),
      global.DB.db.bands.orderBy('sortOrder').toArray(),
      global.DB.db.qualityTags.orderBy('sortOrder').toArray()
    ]);
    const syncCfg = global.SyncEngine.getConfig();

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
        <div class="text-xs mono" style="padding:8px 10px;border-radius:8px;background:var(--bg-input);color:${syncCfg.lastError ? 'var(--danger)' : 'var(--text-secondary)'};">
          ${syncCfg.lastError ? `Error: ${esc(syncCfg.lastError)}` : (syncCfg.lastSyncedAt ? `Synced: ${new Date(syncCfg.lastSyncedAt).toLocaleString()} · Gist: ${esc(syncCfg.gistId || 'None')}` : 'Not synced yet.')}
        </div>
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
        <div class="form-group"><label class="form-label">Widgets & Timers</label><div style="display:flex;flex-wrap:wrap;gap:6px;">${[['showPhaseWidget', 'Phase Banner'], ['showMatchBanner', 'Match Banner'], ['showSetCheckboxes', 'Set Checkboxes'], ['autoStartRestTimer', 'Auto Rest on ✓'], ['prPrecedence', 'PR Precedence']].map(([k, lbl]) => `<label class="chip ${cfg[k] ? 'active' : ''}"><input type="checkbox" data-ui-bool="${k}" ${cfg[k] ? 'checked' : ''} style="display:none;" onchange="this.parentElement.classList.toggle('active', this.checked)" />${lbl}</label>`).join('')}</div></div>
        <div class="form-group"><label class="form-label">Navigation Tabs</label>${(cfg.navTabs || []).map((t, idx) => `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;"><input type="checkbox" data-tab-vis="${idx}" ${t.visible !== false ? 'checked' : ''} ${t.id === 'settings' ? 'disabled' : ''} /><input type="text" class="input" data-tab-lbl="${idx}" value="${esc(t.label)}" style="padding:6px 9px;" /><span class="badge mono">${t.id}</span></div>`).join('')}</div>
        <button class="btn btn-primary" data-action="save-ui-customizer">Apply UI Changes</button>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Barbell & Plate Inventory</h3><button class="btn btn-sm btn-secondary" data-action="open-barbell-editor">Edit Plates</button></div>
        <div class="text-xs mono muted">Barbell: ${cfg.barbellWeight} ${cfg.weightUnit} · Plates: ${(cfg.plates || []).map((p) => `${p.count}×${p.weight}`).join(', ')}</div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Resistance Bands (Tap to Edit)</h3><button class="btn btn-sm btn-secondary" data-action="open-band-editor">+ Add Band</button></div>
        ${bands.map((b) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border-subtle);">
            <span style="display:flex;align-items:center;gap:8px;cursor:pointer;" data-action="open-band-editor" data-band-id="${b.id}"><span class="cat-dot" style="background:${b.color}"></span><strong>${esc(b.name)}</strong> <span class="mono text-xs muted">(~${b.kgEstimate} kg)</span></span>
            <div style="display:flex;gap:4px;">
              <button class="icon-btn xs" data-action="open-band-editor" data-band-id="${b.id}"><i data-lucide="pencil"></i></button>
              <button class="icon-btn xs danger" data-action="delete-band" data-band-id="${b.id}"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Movement Quality Tags (Tap to Edit)</h3><button class="btn btn-sm btn-secondary" data-action="open-qtag-editor">+ Add Tag</button></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${qTags.map((qt) => `<span class="chip active"><span style="cursor:pointer;" data-action="open-qtag-editor" data-qt-id="${qt.id}">${esc(qt.label)}</span><button class="icon-btn xs" style="width:18px;height:18px;" data-action="delete-qtag" data-qt-id="${qt.id}">×</button></span>`).join('')}
        </div>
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

      // Live Focus Workout Actions
      case 'start-freestyle-workout': await startActiveWorkout('Freestyle Workout'); break;
      case 'minimize-live-workout': AppState.activeWorkout.minimized = true; await renderDailyLog(); break;
      case 'maximize-live-workout': AppState.activeWorkout.minimized = false; AppState.currentDate = AppState.activeWorkout.date; await switchView('log'); break;
      case 'toggle-active-workout-pause':
        AppState.activeWorkout.paused = !AppState.activeWorkout.paused;
        if (AppState.activeWorkout.paused) global.TimerEngine.pauseWorkoutClock();
        else global.TimerEngine.startWorkoutClock();
        await renderDailyLog();
        break;
      case 'open-finish-workout-modal': await openFinishWorkoutModal(); break;
      case 'confirm-finish-workout': await confirmFinishWorkout(); break;
      case 'discard-active-workout':
        if (!confirm('Exit live session without saving a session summary? (Logged sets stay saved)')) return;
        global.TimerEngine.resetWorkoutClock();
        AppState.activeWorkout.running = false;
        AppState.activeWorkout.minimized = false;
        await renderDailyLog();
        break;
      case 'reopen-session': {
        const sess = await global.DB.db.sessions.get(el.getAttribute('data-sess-id'));
        if (sess) await startActiveWorkout(sess.name, sess);
        break;
      }
      case 'delete-session': {
        const id = el.getAttribute('data-sess-id');
        const backup = await global.DB.db.sessions.get(id);
        await global.DB.db.sessions.delete(id);
        await global.DB.touchModified();
        await renderDailyLog();
        if (backup) toast('Session removed', 5500, async () => { await global.DB.db.sessions.put(backup); await global.DB.touchModified(); await renderDailyLog(); });
        break;
      }
      case 'save-day-as-routine': {
        const name = prompt('Name for this new Routine Day (e.g. Custom Upper):', `Workout ${AppState.currentDate}`);
        if (!name) return;
        const [w, daySets, progs] = await Promise.all([
          getOrCreateWorkoutMeta(AppState.currentDate),
          global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'),
          global.DB.db.routines.orderBy('sortOrder').toArray()
        ]);
        const exIds = [...new Set([...(w.exerciseOrder || []), ...daySets.map((s) => s.exerciseId)])];
        const items = exIds.map((exId) => ({
          exerciseId: exId,
          mode: 'predefined',
          supersetGroup: w.supersets?.[exId] || null,
          presetSets: daySets.filter((s) => s.exerciseId === exId).map((s) => ({
            weight: s.weight, reps: s.reps, bandId: s.bandId, holdSec: s.holdSec, breaths: s.breaths, distance: s.distance, timeSec: s.timeSec, rir: s.rir, side: s.side
          }))
        }));
        const targetProg = progs[0] || { id: global.DB.uid('prog'), name: 'Saved Workouts', sortOrder: 1, days: [] };
        targetProg.days = [...(targetProg.days || []), { id: global.DB.uid('day'), name: name.trim(), dayHint: 'Custom', sortOrder: (targetProg.days?.length || 0) + 1, items }];
        await global.DB.db.routines.put(targetProg);
        await global.DB.touchModified();
        toast(`Saved "${name}" to ${targetProg.name}`);
        break;
      }

      // Live Mode Inline Steppers, Ghost Copy & Quick Add Set
      case 'inline-step': {
        const sId = el.getAttribute('data-set-id');
        const field = el.getAttribute('data-field');
        const delta = Number(el.getAttribute('data-delta')) || 0;
        const s = await global.DB.db.sets.get(sId);
        if (s) {
          s[field] = Math.max(0, Number(((Number(s[field]) || 0) + delta).toFixed(2)));
          await global.DB.db.sets.put(s);
          await global.DB.touchModified();
          await renderDailyLog();
        }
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
          const n = (k) => { const v = el.getAttribute(k); return v === '' || v == null ? s[k] : Number(v); };
          if (el.getAttribute('data-prev-w') !== '') s.weight = Number(el.getAttribute('data-prev-w'));
          if (el.getAttribute('data-prev-r') !== '') s.reps = Number(el.getAttribute('data-prev-r'));
          if (el.getAttribute('data-prev-h') !== '') s.holdSec = Number(el.getAttribute('data-prev-h'));
          if (el.getAttribute('data-prev-d') !== '') s.distance = Number(el.getAttribute('data-prev-d'));
          if (el.getAttribute('data-prev-b')) s.bandId = el.getAttribute('data-prev-b');
          await global.DB.db.sets.put(s);
          await global.DB.touchModified();
          await renderDailyLog();
        }
        break;
      }
      case 'quick-add-blank-set': {
        const exId = el.getAttribute('data-ex-id');
        const daySets = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();
        const sameEx = daySets.filter((x) => x.exerciseId === exId);
        const last = sameEx[sameEx.length - 1] || {};
        await global.DB.db.sets.put({
          id: global.DB.uid('set'), date: AppState.currentDate, exerciseId: exId, sortOrder: daySets.length + 1,
          setType: 'N', side: last.side || null, weight: last.weight ?? null, reps: last.reps ?? null,
          bandId: last.bandId || null, distance: last.distance ?? null, timeSec: last.timeSec ?? null,
          holdSec: last.holdSec ?? null, breaths: last.breaths ?? null, rir: last.rir ?? null,
          qualityTags: [], comment: '', completed: false
        });
        await global.DB.touchModified();
        await renderDailyLog();
        break;
      }

      // 2-Level FitNotes Routines Actions
      case 'select-program': AppState.selectedProgramId = el.getAttribute('data-prog-id'); await renderRoutinesView(); break;
      case 'open-program-editor': {
        const pId = el.getAttribute('data-prog-id');
        const prog = pId ? await global.DB.db.routines.get(pId) : null;
        openModal(prog ? 'Edit Routine' : 'New Routine', `
          <form id="prog-ed-form" data-prog-id="${prog?.id || ''}">
            <div class="form-group"><label class="form-label">Routine Name (e.g. Upper/Lower, Clinical Rebuild)</label><input name="name" class="input" value="${esc(prog?.name || '')}" required /></div>
          </form>
        `, `${prog ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-program" data-prog-id="${prog.id}">Delete</button>` : ''}<button class="btn btn-primary" data-action="save-program-form">Save</button>`);
        break;
      }
      case 'save-program-form': {
        const form = document.getElementById('prog-ed-form');
        const name = (new FormData(form).get('name') || '').trim();
        if (!name) return;
        const id = form.getAttribute('data-prog-id') || global.DB.uid('prog');
        const existing = await global.DB.db.routines.get(id);
        await global.DB.db.routines.put({ id, name, sortOrder: existing ? existing.sortOrder : 99, days: existing ? existing.days : [] });
        AppState.selectedProgramId = id;
        await global.DB.touchModified();
        closeModal();
        await renderRoutinesView();
        break;
      }
      case 'delete-program':
        if (!confirm('Delete this entire Routine and all its days?')) return;
        await global.DB.db.routines.delete(el.getAttribute('data-prog-id'));
        AppState.selectedProgramId = null;
        await global.DB.touchModified();
        closeModal();
        await renderRoutinesView();
        break;

      case 'open-day-editor': {
        const progId = el.getAttribute('data-prog-id');
        const dayId = el.getAttribute('data-day-id');
        const prog = await global.DB.db.routines.get(progId);
        const day = dayId ? prog?.days?.find((d) => d.id === dayId) : null;
        openModal(day ? 'Edit Workout Day' : 'Add Day to Routine', `
          <form id="day-ed-form" data-prog-id="${progId}" data-day-id="${dayId || ''}">
            <div class="form-group"><label class="form-label">Day / Workout Name</label><input name="name" class="input" value="${esc(day?.name || '')}" placeholder="e.g. Monday — Upper Body" required /></div>
            <div class="form-group"><label class="form-label">Tag / Hint (Optional)</label><input name="dayHint" class="input" value="${esc(day?.dayHint || '')}" placeholder="Mon / Push / Day 1" /></div>
          </form>
        `, `${day ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-routine-day" data-prog-id="${progId}" data-day-id="${dayId}">Delete Day</button>` : ''}<button class="btn btn-primary" data-action="save-day-form">Save</button>`);
        break;
      }
      case 'save-day-form': {
        const form = document.getElementById('day-ed-form');
        const fd = new FormData(form);
        const prog = await global.DB.db.routines.get(form.getAttribute('data-prog-id'));
        const dayId = form.getAttribute('data-day-id');
        const name = (fd.get('name') || '').trim();
        if (!prog || !name) return;
        prog.days = prog.days || [];
        if (dayId) {
          prog.days = prog.days.map((d) => d.id === dayId ? { ...d, name, dayHint: (fd.get('dayHint') || '').trim() } : d);
        } else {
          prog.days.push({ id: global.DB.uid('day'), name, dayHint: (fd.get('dayHint') || '').trim(), sortOrder: prog.days.length + 1, items: [] });
        }
        await global.DB.db.routines.put(prog);
        await global.DB.touchModified();
        closeModal();
        await renderRoutinesView();
        break;
      }
      case 'delete-routine-day': {
        const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id'));
        if (prog) {
          prog.days = (prog.days || []).filter((d) => d.id !== el.getAttribute('data-day-id'));
          await global.DB.db.routines.put(prog);
          await global.DB.touchModified();
          closeModal();
          await renderRoutinesView();
        }
        break;
      }
      case 'move-routine-day': {
        const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id'));
        const idx = Number(el.getAttribute('data-day-idx'));
        const dir = Number(el.getAttribute('data-dir'));
        if (prog && prog.days && idx + dir >= 0 && idx + dir < prog.days.length) {
          const [moved] = prog.days.splice(idx, 1);
          prog.days.splice(idx + dir, 0, moved);
          await global.DB.db.routines.put(prog);
          await global.DB.touchModified();
          await renderRoutinesView();
        }
        break;
      }
      case 'open-add-ex-to-day': await openCategorizedPickerForDay(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id')); break;
      case 'pick-ex-for-day': await openDayItemConfigModal(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id'), el.getAttribute('data-ex-id'), null); break;
      case 'open-day-item-config': {
        const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id'));
        const day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id'));
        const idx = Number(el.getAttribute('data-item-idx'));
        const item = day?.items?.[idx];
        if (item) await openDayItemConfigModal(prog.id, day.id, item.exerciseId, idx);
        break;
      }
      case 'add-preset-row': {
        const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id'));
        const bands = await global.DB.db.bands.orderBy('sortOrder').toArray();
        const wrap = document.getElementById('dic-preset-rows');
        if (!ex || !wrap) return;
        const t = ex.tracking || { weight: true, reps: true };
        const idx = wrap.querySelectorAll('.preset-set-row').length;
        const div = document.createElement('div');
        div.className = 'preset-set-row';
        div.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:var(--bg-input);border-radius:8px;margin-bottom:6px;';
        div.innerHTML = `
          <span class="badge mono">#${idx + 1}</span>
          ${ex.unilateralMode === 'split_lr' ? `<select class="select-sm ps-side"><option value="R">R</option><option value="L">L</option></select>` : ''}
          ${t.weight ? `<input type="number" step="0.5" class="input mono text-xs ps-weight" style="width:74px;padding:6px;" placeholder="kg" />` : ''}
          ${t.band ? `<select class="select-sm ps-band"><option value="">Band</option>${bands.map((b) => `<option value="${b.id}">${esc(b.name.split(' ')[0])}</option>`).join('')}</select>` : ''}
          ${t.reps ? `<input type="number" class="input mono text-xs ps-reps" style="width:68px;padding:6px;" placeholder="reps" />` : ''}
          ${t.hold ? `<input type="number" class="input mono text-xs ps-hold" style="width:74px;padding:6px;" placeholder="sec hold" />` : ''}
          ${t.breaths ? `<input type="number" class="input mono text-xs ps-breaths" style="width:74px;padding:6px;" placeholder="breaths" />` : ''}
          ${t.distance ? `<input type="number" class="input mono text-xs ps-dist" style="width:74px;padding:6px;" placeholder="m" />` : ''}
          ${t.time ? `<input type="number" class="input mono text-xs ps-time" style="width:74px;padding:6px;" placeholder="sec" />` : ''}
          ${t.rir ? `<input type="number" step="0.5" class="input mono text-xs ps-rir" style="width:64px;padding:6px;" placeholder="RIR" />` : ''}
          <button type="button" class="icon-btn xs danger" onclick="this.closest('.preset-set-row').remove()">×</button>
        `;
        wrap.appendChild(div);
        break;
      }
      case 'save-day-item-config': {
        const form = document.getElementById('day-item-config-form');
        const progId = form.getAttribute('data-prog-id'), dayId = form.getAttribute('data-day-id'), exId = form.getAttribute('data-ex-id');
        const itemIdxRaw = form.getAttribute('data-item-idx');
        const mode = document.getElementById('dic-mode-select').value;
        const rows = [...document.querySelectorAll('#dic-preset-rows .preset-set-row')];
        const nv = (r, cls) => { const v = r.querySelector(cls)?.value; return v === '' || v == null ? null : Number(v); };
        const presetSets = mode === 'predefined' ? rows.map((r) => ({
          side: r.querySelector('.ps-side')?.value || null,
          weight: nv(r, '.ps-weight'), bandId: r.querySelector('.ps-band')?.value || null,
          reps: nv(r, '.ps-reps'), holdSec: nv(r, '.ps-hold'), breaths: nv(r, '.ps-breaths'),
          distance: nv(r, '.ps-dist'), timeSec: nv(r, '.ps-time'), rir: nv(r, '.ps-rir')
        })) : [];

        const prog = await global.DB.db.routines.get(progId);
        const day = prog?.days?.find((d) => d.id === dayId);
        if (day) {
          day.items = day.items || [];
          const newItem = { exerciseId: exId, mode, supersetGroup: null, presetSets };
          if (itemIdxRaw !== '') day.items[Number(itemIdxRaw)] = newItem;
          else day.items.push(newItem);
          await global.DB.db.routines.put(prog);
          await global.DB.touchModified();
          closeModal();
          await renderRoutinesView();
          toast('Exercise configured in routine');
        }
        break;
      }
      case 'move-day-item': {
        const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id'));
        const day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id'));
        const idx = Number(el.getAttribute('data-item-idx')), dir = Number(el.getAttribute('data-dir'));
        if (day && idx + dir >= 0 && idx + dir < day.items.length) {
          const [m] = day.items.splice(idx, 1);
          day.items.splice(idx + dir, 0, m);
          await global.DB.db.routines.put(prog);
          await global.DB.touchModified();
          await renderRoutinesView();
        }
        break;
      }
      case 'remove-day-item': {
        const prog = await global.DB.db.routines.get(el.getAttribute('data-prog-id'));
        const day = prog?.days?.find((d) => d.id === el.getAttribute('data-day-id'));
        const idx = Number(el.getAttribute('data-item-idx'));
        if (day) {
          day.items.splice(idx, 1);
          await global.DB.db.routines.put(prog);
          await global.DB.touchModified();
          await renderRoutinesView();
        }
        break;
      }
      case 'start-routine-day': await startRoutineDay(el.getAttribute('data-prog-id'), el.getAttribute('data-day-id')); break;
      case 'open-load-routine': {
        const progs = await global.DB.db.routines.orderBy('sortOrder').toArray();
        openModal('Start Workout from Routine', progs.map((p) => `
          <div style="margin-bottom:12px;">
            <div class="form-label">${esc(p.name)}</div>
            ${(p.days || []).map((d) => `
              <div class="card" style="padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div><strong>${esc(d.name)}</strong><div class="text-xs muted">${(d.items || []).length} exercises</div></div>
                <button class="btn btn-sm btn-primary" data-action="start-routine-day" data-prog-id="${p.id}" data-day-id="${d.id}"><i data-lucide="play"></i> Start</button>
              </div>
            `).join('')}
          </div>
        `).join(''));
        break;
      }

      // Date Navigation
      case 'date-prev': AppState.currentDate = shiftDate(AppState.currentDate, -1); await renderDailyLog(); break;
      case 'date-next': AppState.currentDate = shiftDate(AppState.currentDate, 1); await renderDailyLog(); break;
      case 'date-today': AppState.currentDate = global.DB.todayISO(); await renderDailyLog(); break;
      case 'jump-to-date': AppState.currentDate = el.getAttribute('data-date'); await switchView('log'); break;
      case 'select-cal-date': AppState.calSelectedDate = el.getAttribute('data-date'); await renderAnalyticsView(); break;
      case 'open-date-picker': openModal('Jump to Date', `<input type="date" id="jump-date-input" class="input mono" value="${AppState.currentDate}" />`, `<button class="btn btn-primary" data-action="confirm-date-picker">Go</button>`); break;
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
      case 'toggle-anchor-pill': { if (e.target.closest('button')) return; const w = await getOrCreateWorkoutMeta(AppState.currentDate); const slot = el.getAttribute('data-slot'), exId = el.getAttribute('data-ex-id'); w[slot] = w[slot] || {}; w[slot][exId] = !w[slot][exId]; await global.DB.db.workouts.put(w); await global.DB.touchModified(); await renderDailyLog(); break; }
      case 'log-anchor-as-sets': {
        const progs = await global.DB.db.routines.toArray();
        for (const p of progs) { const d = (p.days || []).find((x) => x.id === 'rt_anchor'); if (d) { await startRoutineDay(p.id, d.id); return; } }
        toast('Anchor day not found in routines');
        break;
      }
      case 'open-match-mode': await openMatchModeModal(); break;
      case 'toggle-match-step': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); w.matchChecks = w.matchChecks || {}; w.matchChecks[el.getAttribute('data-step-id')] = el.checked; await global.DB.db.workouts.put(w); await global.DB.touchModified(); await renderDailyLog(); break; }

      // Add Exercise & Sets
      case 'open-add-exercise': {
        const [exercises, categories] = await Promise.all([global.DB.db.exercises.orderBy('name').toArray(), global.DB.db.categories.toArray()]);
        const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
        openModal('Add Exercise to Workout', `
          <div class="search-box" style="margin-bottom:10px;"><i data-lucide="search"></i><input type="text" id="picker-ex-search" placeholder="Search exercises..." /></div>
          <div style="max-height:55dvh;overflow-y:auto;">${exercises.map((ex) => `<div class="picker-row" data-search="${esc(ex.name.toLowerCase())}" style="display:flex;justify-content:space-between;align-items:center;padding:9px 8px;border-bottom:1px solid var(--border-subtle);cursor:pointer;" data-action="quick-add-to-log" data-ex-id="${ex.id}"><span style="display:flex;align-items:center;gap:8px;"><span class="cat-dot" style="background:${catMap[ex.categoryId]?.color || '#14B8A6'}"></span><strong>${esc(ex.name)}</strong></span><span class="text-xs muted">${esc(catMap[ex.categoryId]?.name || '')}</span></div>`).join('')}</div>
        `, `<button class="btn btn-secondary" data-action="open-exercise-editor">+ Create New Exercise</button>`);
        break;
      }
      case 'quick-add-to-log': {
        const exId = el.getAttribute('data-ex-id');
        const w = await getOrCreateWorkoutMeta(AppState.currentDate);
        if (!w.exerciseOrder.includes(exId)) { w.exerciseOrder.push(exId); await global.DB.db.workouts.put(w); await global.DB.touchModified(); }
        closeModal();
        if (AppState.view !== 'log') await switchView('log');
        if (AppState.activeWorkout.running && !AppState.activeWorkout.minimized) {
          await handleAction('quick-add-blank-set', { getAttribute: () => exId }, e);
        } else {
          await renderDailyLog();
          await openSetModal(exId);
        }
        break;
      }
      case 'open-add-set': await openSetModal(el.getAttribute('data-ex-id'), null); break;
      case 'edit-set': if (e.target.closest('[data-action="toggle-set-complete"]')) return; await openSetModal(el.getAttribute('data-ex-id'), el.getAttribute('data-set-id')); break;
      case 'toggle-set-complete': {
        e.stopPropagation();
        const s = await global.DB.db.sets.get(el.getAttribute('data-set-id'));
        if (s) {
          s.completed = !s.completed;
          await global.DB.db.sets.put(s);
          await global.DB.touchModified();
          if (s.completed && AppState.activeWorkout.running && AppState.uiConfig.autoStartRestTimer) {
            const ex = await global.DB.db.exercises.get(s.exerciseId);
            if (ex && ex.defaultRestSec > 0) global.TimerEngine.startPreset({ mode: 'rest', title: 'Rest', cycles: 1, phases: [{ name: `Rest (${ex.name.slice(0, 14)})`, sec: ex.defaultRestSec, tone: 'amber' }] });
          }
          await renderDailyLog();
        }
        break;
      }
      case 'toggle-modal-chip': el.classList.toggle('active'); break;
      case 'save-set-form': await saveSetFromModal(); break;
      case 'delete-set': {
        const id = el.getAttribute('data-set-id'), backup = await global.DB.db.sets.get(id);
        await global.DB.db.sets.delete(id);
        await global.DB.touchModified();
        closeModal();
        await renderDailyLog();
        if (backup) toast('Set deleted', 5500, async () => { await global.DB.db.sets.put(backup); await global.DB.touchModified(); await renderDailyLog(); });
        break;
      }

      // Exercise Card & Day Actions (Including Reorder Up/Down)
      case 'inspect-exercise': await renderSideInspector(el.getAttribute('data-ex-id')); if (window.innerWidth < 900) await openDossierModal(el.getAttribute('data-ex-id')); break;
      case 'open-dossier-card': await openDossierModal(el.getAttribute('data-ex-id')); break;
      case 'open-ex-card-menu': {
        const exId = el.getAttribute('data-ex-id');
        openModal('Exercise Options', `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="form-grid-2">
              <button class="btn btn-secondary" data-action="move-log-ex" data-ex-id="${exId}" data-dir="-1">↑ Move Up</button>
              <button class="btn btn-secondary" data-action="move-log-ex" data-ex-id="${exId}" data-dir="1">↓ Move Down</button>
            </div>
            <button class="btn btn-secondary" data-action="open-exercise-editor" data-ex-id="${exId}">Edit Exercise / Media / Timer</button>
            <button class="btn btn-secondary" data-action="toggle-superset" data-ex-id="${exId}">Toggle Superset Grouping</button>
            <button class="btn btn-danger" data-action="remove-ex-from-day" data-ex-id="${exId}">Remove From Today's Log</button>
          </div>
        `);
        break;
      }
      case 'move-log-ex': {
        const exId = el.getAttribute('data-ex-id'), dir = Number(el.getAttribute('data-dir'));
        const w = await getOrCreateWorkoutMeta(AppState.currentDate);
        const idx = (w.exerciseOrder || []).indexOf(exId);
        if (idx >= 0 && idx + dir >= 0 && idx + dir < w.exerciseOrder.length) {
          const [m] = w.exerciseOrder.splice(idx, 1);
          w.exerciseOrder.splice(idx + dir, 0, m);
          await global.DB.db.workouts.put(w);
          await global.DB.touchModified();
          closeModal();
          await renderDailyLog();
        }
        break;
      }
      case 'toggle-superset': { const exId = el.getAttribute('data-ex-id'), w = await getOrCreateWorkoutMeta(AppState.currentDate); w.supersets = w.supersets || {}; w.supersets[exId] = w.supersets[exId] ? null : 'A'; await global.DB.db.workouts.put(w); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }
      case 'remove-ex-from-day': { const exId = el.getAttribute('data-ex-id'), w = await getOrCreateWorkoutMeta(AppState.currentDate); w.exerciseOrder = (w.exerciseOrder || []).filter((id) => id !== exId); await global.DB.db.workouts.put(w); const ds = await global.DB.db.sets.where({ date: AppState.currentDate, exerciseId: exId }).toArray(); await global.DB.db.sets.bulkDelete(ds.map((s) => s.id)); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }

      case 'open-day-actions':
        openModal(`Workout Actions · ${AppState.currentDate}`, `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn-secondary" data-action="edit-workout-comment">Add / Edit Workout Comment</button>
            <button class="btn btn-secondary" data-action="save-day-as-routine">Save Today as Routine</button>
            <button class="btn btn-secondary" data-action="share-workout-text">Copy Formatted Workout Text</button>
            <button class="btn btn-primary" data-action="share-workout-png">Download Summary PNG Card</button>
            <button class="btn btn-secondary" data-action="copy-workout-to-today">Copy This Day to Today</button>
            <button class="btn btn-danger" data-action="clear-day-workout">Clear Entire Day</button>
          </div>
        `);
        break;
      case 'edit-workout-comment': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); openModal('Workout Comment', `<textarea id="day-comment-input" class="textarea">${esc(w.comment || '')}</textarea>`, `<button class="btn btn-primary" data-action="save-workout-comment">Save</button>`); break; }
      case 'save-workout-comment': { const w = await getOrCreateWorkoutMeta(AppState.currentDate); w.comment = (document.getElementById('day-comment-input')?.value || '').trim(); await global.DB.db.workouts.put(w); await global.DB.touchModified(); closeModal(); await renderDailyLog(); break; }
      case 'share-workout-text': {
        const [sets, exercises, bands] = await Promise.all([global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'), global.DB.db.exercises.toArray(), global.DB.db.bands.toArray()]);
        const exMap = Object.fromEntries(exercises.map((x) => [x.id, x.name])), bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
        const lines = [`KineticOS Workout · ${AppState.currentDate}`, ''];
        const byEx = {};
        for (const s of sets) (byEx[s.exerciseId] ||= []).push(s);
        for (const [id, list] of Object.entries(byEx)) { lines.push(`# ${exMap[id] || id}`); list.forEach((s, i) => lines.push(`  ${i + 1}. ${formatSetBrief(s, bandMap)}`)); }
        await copyText(lines.join('\n')); closeModal(); break;
      }
      case 'share-workout-png': { const a = document.createElement('a'); a.href = await global.AnalyticsEngine.generateWorkoutCardPNG(AppState.currentDate); a.download = `KineticOS_${AppState.currentDate}.png`; a.click(); toast('PNG downloaded'); closeModal(); break; }
      case 'copy-workout-to-today': {
        const today = global.DB.todayISO(), srcSets = await global.DB.db.sets.where('date').equals(AppState.currentDate).sortBy('sortOrder'), targetW = await getOrCreateWorkoutMeta(today);
        const cloned = srcSets.map((s) => { if (!targetW.exerciseOrder.includes(s.exerciseId)) targetW.exerciseOrder.push(s.exerciseId); return { ...s, id: global.DB.uid('set'), date: today, completed: false }; });
        if (cloned.length) await global.DB.db.sets.bulkPut(cloned);
        await global.DB.db.workouts.put(targetW); await global.DB.touchModified(); AppState.currentDate = today; closeModal(); await renderDailyLog(); toast('Copied to Today'); break;
      }
      case 'clear-day-workout': {
        if (!confirm(`Clear all sets and sessions on ${AppState.currentDate}?`)) return;
        const ds = await global.DB.db.sets.where('date').equals(AppState.currentDate).toArray();
        const ss = await global.DB.db.sessions.where('date').equals(AppState.currentDate).toArray();
        await global.DB.db.sets.bulkDelete(ds.map((s) => s.id));
        await global.DB.db.sessions.bulkDelete(ss.map((s) => s.id));
        await global.DB.db.workouts.delete(AppState.currentDate);
        await global.DB.touchModified(); closeModal(); await renderDailyLog(); toast('Day cleared'); break;
      }

      // Exercise / Category / Phase / Match CRUD
      case 'open-exercise-editor': await openExerciseEditorModal(el.getAttribute('data-ex-id') || null); break;
      case 'save-exercise-form': await saveExerciseFromModal(); break;
      case 'delete-exercise': if (!confirm('Delete exercise?')) return; await global.DB.db.exercises.delete(el.getAttribute('data-ex-id')); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break;
      case 'toggle-ex-fav': { const ex = await global.DB.db.exercises.get(el.getAttribute('data-ex-id')); if (ex) { ex.isFavorite = !ex.isFavorite; await global.DB.db.exercises.put(ex); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'search-online-exercise': {
        const q = (document.getElementById('online-ex-query')?.value || '').trim(), out = document.getElementById('online-ex-results');
        if (!q || !out) return;
        if (!navigator.onLine) { out.innerHTML = '<span class="text-xs muted">Offline.</span>'; return; }
        out.innerHTML = '<span class="text-xs muted">Searching...</span>';
        try {
          const data = await (await fetch(`https://wger.de/api/v2/exercise/search/?term=${encodeURIComponent(q)}&language=english`)).json();
          out.innerHTML = (data.suggestions || []).slice(0, 5).map((item) => `<div style="display:flex;justify-content:space-between;padding:5px;border:1px solid var(--border-subtle);border-radius:6px;margin-bottom:4px;"><span class="text-sm">${esc(item.value)}</span><button type="button" class="btn btn-sm btn-primary" data-action="apply-online-ex" data-name="${esc(item.value)}" data-img="${esc(item.data?.image ? (item.data.image.startsWith('http') ? item.data.image : 'https://wger.de' + item.data.image) : '')}">Use</button></div>`).join('') || '<span class="text-xs muted">No matches.</span>';
        } catch { out.innerHTML = '<span class="text-xs muted">Fetch failed.</span>'; }
        break;
      }
      case 'apply-online-ex': document.getElementById('ex-ed-name').value = el.getAttribute('data-name') || ''; if (el.getAttribute('data-img')) { document.getElementById('ex-ed-media-type').value = 'url'; document.getElementById('ex-ed-media-val').value = el.getAttribute('data-img'); } toast('Filled from online library'); break;

      case 'open-category-editor': { const c = el.getAttribute('data-cat-id') ? await global.DB.db.categories.get(el.getAttribute('data-cat-id')) : null; openModal(c ? 'Edit Category' : 'New Category', `<form id="cat-ed-form" data-cat-id="${c?.id || ''}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(c?.name || '')}" /></div><div class="form-group"><label class="form-label">Colour</label><input type="color" name="color" class="input" style="height:40px;" value="${c?.color || '#14B8A6'}" /></div></form>`, `<button class="btn btn-primary" data-action="save-category-form">Save</button>`); break; }
      case 'save-category-form': { const form = document.getElementById('cat-ed-form'), fd = new FormData(form); if (!fd.get('name')?.trim()) return; await global.DB.db.categories.put({ id: form.getAttribute('data-cat-id') || global.DB.uid('cat'), name: fd.get('name').trim(), color: fd.get('color') || '#14B8A6', sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }
      case 'delete-category': await global.DB.db.categories.delete(el.getAttribute('data-cat-id')); await global.DB.touchModified(); await renderRoutinesView(); break;
      case 'set-active-phase': { const id = el.getAttribute('data-ph-id'); for (const p of await global.DB.db.phases.toArray()) { p.active = p.id === id; await global.DB.db.phases.put(p); } await global.DB.touchModified(); await renderRoutinesView(); break; }
      case 'toggle-milestone': { const p = await global.DB.db.phases.get(el.getAttribute('data-ph-id')), msId = el.getAttribute('data-ms-id'); if (p) { p.milestones = (p.milestones || []).map((m) => m.id === msId ? { ...m, done: el.checked } : m); await global.DB.db.phases.put(p); await global.DB.touchModified(); await renderRoutinesView(); } break; }
      case 'open-phase-editor': { const p = el.getAttribute('data-ph-id') ? await global.DB.db.phases.get(el.getAttribute('data-ph-id')) : null; openModal(p ? 'Edit Phase' : 'New Phase', `<form id="phase-ed-form" data-ph-id="${p?.id || ''}"><div class="form-grid-2"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(p?.name || '')}" /></div><div class="form-group"><label class="form-label">Timeframe</label><input name="months" class="input" value="${esc(p?.months || '')}" /></div></div><div class="form-group"><label class="form-label">Objective</label><textarea name="objective" class="textarea">${esc(p?.objective || '')}</textarea></div><div class="form-group"><label class="form-label">Loading Note</label><input name="loadingNote" class="input" value="${esc(p?.loadingNote || '')}" /></div><div class="form-group"><label class="form-label">Milestones (one per line)</label><textarea name="milestones" class="textarea">${esc((p?.milestones || []).map((m) => m.label).join('\n'))}</textarea></div></form>`, `<button class="btn btn-primary" data-action="save-phase-form">Save</button>`); break; }
      case 'save-phase-form': { const form = document.getElementById('phase-ed-form'), fd = new FormData(form), id = form.getAttribute('data-ph-id') || global.DB.uid('ph'), ex = await global.DB.db.phases.get(id); await global.DB.db.phases.put({ id, name: fd.get('name').trim() || 'Phase', months: fd.get('months').trim(), active: ex ? ex.active : false, sortOrder: ex ? ex.sortOrder : 99, objective: fd.get('objective').trim(), loadingNote: fd.get('loadingNote').trim(), milestones: (fd.get('milestones') || '').split('\n').map((s) => s.trim()).filter(Boolean).map((label, i) => ({ id: ex?.milestones?.[i]?.id || global.DB.uid('ms'), label, done: ex?.milestones?.[i]?.done || false })) }); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }
      case 'delete-phase': await global.DB.db.phases.delete(el.getAttribute('data-ph-id')); await global.DB.touchModified(); await renderRoutinesView(); break;
      case 'open-match-editor': { const mp = (await global.DB.db.matchProtocols.toArray())[0] || { id: 'mp_volleyball', name: 'Match Protocol', ruleNote: '', preMatchSteps: [], courtCues: [], postDecompressionSec: 60, postDecompressionNote: '' }; openModal('Edit Match Protocol', `<form id="mp-ed-form" data-mp-id="${mp.id}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(mp.name)}" /></div><div class="form-group"><label class="form-label">Rule Note</label><input name="ruleNote" class="input" value="${esc(mp.ruleNote)}" /></div><div class="form-group"><label class="form-label">Pre-Match Steps</label><textarea name="steps" class="textarea">${esc((mp.preMatchSteps || []).map((s) => s.label).join('\n'))}</textarea></div><div class="form-group"><label class="form-label">Court Cues</label><textarea name="cues" class="textarea">${esc((mp.courtCues || []).join('\n'))}</textarea></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Timer (s)</label><input type="number" name="sec" class="input mono" value="${mp.postDecompressionSec || 60}" /></div><div class="form-group"><label class="form-label">Note</label><input name="note" class="input" value="${esc(mp.postDecompressionNote || '')}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-match-form">Save</button>`); break; }
      case 'save-match-form': { const form = document.getElementById('mp-ed-form'), fd = new FormData(form); await global.DB.db.matchProtocols.put({ id: form.getAttribute('data-mp-id') || 'mp_volleyball', name: fd.get('name').trim(), ruleNote: fd.get('ruleNote').trim(), preMatchSteps: fd.get('steps').split('\n').map((s) => s.trim()).filter(Boolean).map((label, i) => ({ id: `pm_${i + 1}`, label })), courtCues: fd.get('cues').split('\n').map((s) => s.trim()).filter(Boolean), postDecompressionSec: Number(fd.get('sec')) || 60, postDecompressionNote: fd.get('note').trim() }); await global.DB.touchModified(); closeModal(); await renderRoutinesView(); break; }

      // Atlas Actions
      case 'atlas-zoom-in': global.AnatomyAtlas.adjustZoom(0.25); break;
      case 'atlas-zoom-out': global.AnatomyAtlas.adjustZoom(-0.25); break;
      case 'atlas-zoom-reset': global.AnatomyAtlas.resetZoom(); break;
      case 'atlas-assign-modal': {
        const structId = el.getAttribute('data-struct-id'), st = global.AnatomyAtlas.STRUCT_MAP[structId], exercises = await global.DB.db.exercises.orderBy('name').toArray();
        openModal(`Assign → ${st?.name || structId}`, `<form id="atlas-assign-form" data-struct-id="${structId}"><div class="form-group"><label class="form-label">Exercise</label><select name="exerciseId" class="select">${exercises.map((ex) => `<option value="${ex.id}">${esc(ex.name)}</option>`).join('')}</select></div><div class="form-group"><label class="form-label">Role</label><select name="role" class="select"><option value="primary">Primary</option><option value="secondary">Secondary</option></select></div></form>`, `<button class="btn btn-primary" data-action="save-atlas-assign">Assign</button>`);
        break;
      }
      case 'save-atlas-assign': { const form = document.getElementById('atlas-assign-form'), fd = new FormData(form), sId = form.getAttribute('data-struct-id'), ex = await global.DB.db.exercises.get(fd.get('exerciseId')), key = fd.get('role') === 'primary' ? 'primaryMuscles' : 'secondaryMuscles'; if (ex) { ex[key] = [...new Set([...(ex[key] || []), sId])]; await global.DB.db.exercises.put(ex); await global.DB.touchModified(); closeModal(); await global.AnatomyAtlas.selectStructure(sId); } break; }
      case 'atlas-unassign': {
        const structId = el.getAttribute('data-struct-id'), exId = el.getAttribute('data-ex-id'), key = el.getAttribute('data-role') === 'primary' ? 'primaryMuscles' : 'secondaryMuscles';
        const ex = await global.DB.db.exercises.get(exId);
        if (ex) {
          ex[key] = (ex[key] || []).filter((id) => id !== structId);
          await global.DB.db.exercises.put(ex); await global.DB.touchModified(); await global.AnatomyAtlas.selectStructure(structId);
          toast(`Unlinked ${ex.name}`, 6000, async () => { const c = await global.DB.db.exercises.get(exId); if (c) { c[key] = [...new Set([...(c[key] || []), structId])]; await global.DB.db.exercises.put(c); await global.DB.touchModified(); await global.AnatomyAtlas.selectStructure(structId); } });
        }
        break;
      }

      // Analytics / Goals (With Edit!) / Calculators
      case 'cal-prev': AppState.calMonth--; if (AppState.calMonth < 0) { AppState.calMonth = 11; AppState.calYear--; } await renderAnalyticsView(); break;
      case 'cal-next': AppState.calMonth++; if (AppState.calMonth > 11) { AppState.calMonth = 0; AppState.calYear++; } await renderAnalyticsView(); break;
      case 'set-pr-mode': AppState.prMode = el.getAttribute('data-mode'); await renderAnalyticsView(); break;
      case 'open-goal-editor': {
        const gId = el.getAttribute('data-goal-id');
        const g = gId ? await global.DB.db.goals.get(gId) : null;
        openModal(g ? 'Edit Goal' : 'Add Exercise Goal', `
          <form id="goal-ed-form" data-ex-id="${el.getAttribute('data-ex-id')}" data-goal-id="${g?.id || ''}">
            <div class="form-group"><label class="form-label">Metric</label><select name="metricType" class="select">${['Max Weight', 'Est 1RM', 'Workout Volume', 'Max Reps', 'Max Hold'].map((m) => `<option ${g?.metricType === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
            <div class="form-group"><label class="form-label">Target Value</label><input type="number" step="0.5" name="targetValue" class="input mono" value="${g?.targetValue ?? ''}" required /></div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Start Date</label><input type="date" name="startDate" class="input mono" value="${g?.startDate || global.DB.todayISO()}" /></div>
              <div class="form-group"><label class="form-label">Target Date</label><input type="date" name="endDate" class="input mono" value="${g?.endDate || ''}" /></div>
            </div>
          </form>
        `, `<button class="btn btn-primary" data-action="save-goal-form">Save Goal</button>`);
        break;
      }
      case 'save-goal-form': {
        const form = document.getElementById('goal-ed-form'), fd = new FormData(form);
        await global.DB.db.goals.put({ id: form.getAttribute('data-goal-id') || global.DB.uid('goal'), exerciseId: form.getAttribute('data-ex-id'), metricType: fd.get('metricType'), targetValue: Number(fd.get('targetValue')) || 0, startDate: fd.get('startDate') || null, endDate: fd.get('endDate') || null, achieved: false });
        await global.DB.touchModified(); closeModal(); await renderAnalyticsView(); break;
      }
      case 'delete-goal': await global.DB.db.goals.delete(el.getAttribute('data-goal-id')); await global.DB.touchModified(); await renderAnalyticsView(); break;
      case 'open-tools-modal': openToolsModal(); break;
      case 'run-1rm-calc': { const rows = global.AnalyticsEngine.generateRepMaxTable(Number(document.getElementById('calc-w')?.value) || 0, Number(document.getElementById('calc-r')?.value) || 0); document.getElementById('calc-1rm-out').innerHTML = rows.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">${rows.slice(0, 12).map((x) => `<div class="badge mono" style="justify-content:space-between;padding:5px 8px;"><span>${x.reps}RM</span><strong>${x.weight}kg</strong></div>`).join('')}</div>` : '<span class="text-xs muted">Enter values > 0</span>'; break; }
      case 'run-plate-calc': { const res = global.AnalyticsEngine.calculatePlates(Number(document.getElementById('plate-target')?.value) || 0, AppState.uiConfig.barbellWeight, AppState.uiConfig.plates); document.getElementById('calc-plate-out').innerHTML = res.perSide.length ? `<div class="text-sm"><strong>Per Side:</strong> ${res.perSide.map((p) => `<span class="badge mono" style="border-left:3px solid ${p.color}">${p.count}× ${p.weight}kg</span>`).join(' ')} ${res.remainder > 0 ? `<span class="text-xs muted">(Rem: ${res.remainder}kg)</span>` : ''}</div>` : '<span class="text-xs muted">At or below barbell weight.</span>'; break; }

      // Body Metrics & Entries (Full CRUD + Same-Day Upsert + Undo Delete)
      case 'reset-practical-body': if (!confirm('Switch to practical body measurements?')) return; await global.DB.resetBodyMetricsToPractical(); AppState.bodySelectedMetricId = 'bm_bw'; await renderBodyView(); toast('Updated'); break;
      case 'select-body-metric': if (e.target.closest('button')) return; AppState.bodySelectedMetricId = el.getAttribute('data-bm-id'); await renderBodyView(); break;
      case 'open-body-log-modal': {
        e.stopPropagation();
        const m = await global.DB.db.bodyMetrics.get(el.getAttribute('data-bm-id'));
        const blId = el.getAttribute('data-bl-id');
        const existing = blId ? await global.DB.db.bodyLogs.get(blId) : null;
        if (!m) return;
        openModal(`${existing ? 'Edit' : 'Log'} ${m.name}`, `
          <form id="bm-log-form" data-bm-id="${m.id}" data-bl-id="${existing?.id || ''}">
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Value (${esc(m.unit)})</label><input type="number" step="0.1" name="value" class="input mono" value="${existing?.value ?? ''}" required /></div>
              <div class="form-group"><label class="form-label">Date (updates if date exists)</label><input type="date" name="date" class="input mono" value="${existing?.date || global.DB.todayISO()}" /></div>
            </div>
          </form>
        `, `<button class="btn btn-primary" data-action="save-body-log">Save</button>`);
        break;
      }
      case 'save-body-log': {
        const form = document.getElementById('bm-log-form'), fd = new FormData(form);
        try {
          await global.DB.upsertBodyLog(form.getAttribute('data-bm-id'), fd.get('date') || global.DB.todayISO(), fd.get('value'), form.getAttribute('data-bl-id') || null);
          closeModal(); await renderBodyView(); toast('Measurement saved');
        } catch (err) { toast(err.message); }
        break;
      }
      case 'delete-body-log': {
        const rec = await global.DB.deleteBodyLog(el.getAttribute('data-bl-id'));
        await renderBodyView();
        if (rec) toast('Entry deleted', 5500, async () => { await global.DB.db.bodyLogs.put(rec); await global.DB.touchModified(); await renderBodyView(); });
        break;
      }
      case 'open-body-metric-editor': {
        e.stopPropagation();
        const m = el.getAttribute('data-bm-id') ? await global.DB.db.bodyMetrics.get(el.getAttribute('data-bm-id')) : null;
        openModal(m ? 'Edit Metric' : 'New Metric', `<form id="bm-ed-form" data-bm-id="${m?.id || ''}"><div class="form-group"><label class="form-label">Name</label><input name="name" class="input" value="${esc(m?.name || '')}" /></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Unit</label><input name="unit" class="input" value="${esc(m?.unit || 'cm')}" /></div><div class="form-group"><label class="form-label">Group</label><input name="group" class="input" value="${esc(m?.group || 'Measurements')}" /></div></div><div class="form-grid-2"><div class="form-group"><label class="form-label">Goal Direction</label><select name="goalDirection" class="select"><option value="increase" ${m?.goalDirection === 'increase' ? 'selected' : ''}>Increase</option><option value="decrease" ${m?.goalDirection === 'decrease' ? 'selected' : ''}>Decrease</option><option value="specific" ${m?.goalDirection === 'specific' ? 'selected' : ''}>Specific</option></select></div><div class="form-group"><label class="form-label">Goal Value</label><input type="number" step="0.1" name="goalValue" class="input mono" value="${m?.goalValue ?? ''}" /></div></div></form>`, `${m ? `<button class="btn btn-danger" style="margin-right:auto;" data-action="delete-body-metric" data-bm-id="${m.id}">Delete</button>` : ''}<button class="btn btn-primary" data-action="save-body-metric">Save</button>`);
        break;
      }
      case 'save-body-metric': { const form = document.getElementById('bm-ed-form'), fd = new FormData(form), gv = fd.get('goalValue'); await global.DB.db.bodyMetrics.put({ id: form.getAttribute('data-bm-id') || global.DB.uid('bm'), name: fd.get('name').trim() || 'Metric', unit: fd.get('unit').trim(), group: fd.get('group').trim() || 'Measurements', goalDirection: fd.get('goalDirection') || 'increase', goalValue: gv === '' ? null : Number(gv), sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderBodyView(); break; }
      case 'delete-body-metric': await global.DB.db.bodyMetrics.delete(el.getAttribute('data-bm-id')); await global.DB.touchModified(); closeModal(); await renderBodyView(); break;

      // AI Hub: Extraction Matrix + Patch + Snapshot Management
      case 'ext-preset': {
        const days = Number(el.getAttribute('data-days')) || 30;
        AppState.extractTo = global.DB.todayISO();
        AppState.extractFrom = shiftDate(AppState.extractTo, -days);
        document.getElementById('ext-from').value = AppState.extractFrom;
        document.getElementById('ext-to').value = AppState.extractTo;
        await handleAction('run-data-extract', el, e);
        break;
      }
      case 'run-data-extract': {
        AppState.extractFrom = document.getElementById('ext-from')?.value || '';
        AppState.extractTo = document.getElementById('ext-to')?.value || '';
        AppState.lastExtract = await global.AIBridge.extractData({ fromDate: AppState.extractFrom, toDate: AppState.extractTo, includeSessions: true, includeSets: true, includeBody: true, includeGoals: true });
        const slot = document.getElementById('ext-output-slot');
        if (slot) slot.innerHTML = renderExtractOutputHTML(AppState.lastExtract);
        toast(`Extracted ${AppState.lastExtract.tableRows.length} rows`);
        break;
      }
      case 'copy-ext-ai': if (AppState.lastExtract) await copyText(AppState.lastExtract.aiPrompt); break;
      case 'copy-ext-md': if (AppState.lastExtract) await copyText(AppState.lastExtract.markdown); break;
      case 'dl-ext-csv': if (AppState.lastExtract) downloadFile(`KineticOS_Extract_${AppState.extractFrom}_${AppState.extractTo}.csv`, AppState.lastExtract.csv, 'text/csv'); break;
      case 'ai-export-builder': await copyText(await global.AIBridge.buildProgramBuilderBundle()); break;
      case 'ai-load-sample': { const ta = document.getElementById('ai-patch-input'); if (ta) ta.value = JSON.stringify(global.AIBridge.SAMPLE_TEST_PATCH, null, 2); await handleAction('ai-preview-patch', el, e); break; }
      case 'ai-preview-patch': {
        const box = document.getElementById('ai-patch-preview-box'), applyBtn = document.getElementById('btn-ai-apply-patch');
        try {
          const patch = global.AIBridge.parsePatchInput(document.getElementById('ai-patch-input').value);
          const diff = global.AIBridge.previewPatch(patch);
          AppState.pendingPatch = patch;
          box.innerHTML = `<div class="badge badge-success" style="margin-bottom:8px;">Valid Patch · ${diff.length} ops</div>${patch.summary ? `<div class="text-sm" style="margin-bottom:6px;">${esc(patch.summary)}</div>` : ''}${diff.map((d) => `<div class="text-xs mono" style="padding:3px 0;color:${d.isDelete ? 'var(--danger)' : 'var(--text-primary)'};">${d.isDelete ? '🗑️' : '✨'} ${esc(d.description)}</div>`).join('')}`;
          applyBtn.classList.remove('hidden');
        } catch (err) { AppState.pendingPatch = null; applyBtn.classList.add('hidden'); box.innerHTML = `<div class="badge badge-danger">${esc(err.message)}</div>`; }
        break;
      }
      case 'ai-apply-patch': { if (!AppState.pendingPatch) return; const res = await global.AIBridge.applyPatch(AppState.pendingPatch); AppState.pendingPatch = null; applyUIConfig(await global.DB.getUIConfig()); toast(`Applied ${res.appliedCount} changes`); await renderAIView(); break; }
      case 'restore-snapshot': if (!confirm('Restore this snapshot?')) return; await global.DB.restoreSnapshot(el.getAttribute('data-snap-id')); applyUIConfig(await global.DB.getUIConfig()); toast('Snapshot restored'); await renderAIView(); break;
      case 'delete-snapshot': await global.DB.deleteSnapshot(el.getAttribute('data-snap-id')); await renderAIView(); toast('Snapshot deleted'); break;
      case 'clear-all-snapshots': if (!confirm('Delete all safety snapshots?')) return; await global.DB.clearSnapshots(); await renderAIView(); toast('Snapshots cleared'); break;
      case 'rename-snapshot': { const id = el.getAttribute('data-snap-id'), s = await global.DB.db.snapshots.get(id); const lbl = prompt('New snapshot name:', s?.label || ''); if (lbl) { await global.DB.renameSnapshot(id, lbl.trim()); await renderAIView(); } break; }
      case 'download-snapshot': { const s = await global.DB.db.snapshots.get(el.getAttribute('data-snap-id')); if (s) downloadFile(`Snapshot_${s.id}.json`, JSON.stringify(s.data, null, 2)); break; }

      // Settings, Sync, Import/Export, Bands, Tags, Barbell & Plates
      case 'trigger-sync': { const cfg = global.SyncEngine.getConfig(); if (!cfg.enabled || !cfg.token) { await switchView('settings'); toast('Configure GitHub Token in Settings'); } else { const r = await global.SyncEngine.pullIfNewer(false); updateConnectionSubtitle(); toast(r.error ? r.error : `Synced (${r.direction || 'OK'})`, 4000); if (AppState.view === 'settings') await renderSettingsView(); } break; }
      case 'save-sync-config': { global.SyncEngine.saveConfig({ token: (document.getElementById('sync-token-input')?.value || '').trim(), gistId: (document.getElementById('sync-gist-input')?.value || '').trim(), enabled: Boolean(document.getElementById('sync-enabled-toggle')?.checked), lastError: '' }); const res = await global.SyncEngine.pullIfNewer(false); updateConnectionSubtitle(); await renderSettingsView(); toast(res.error ? `Error: ${res.error}` : `Sync Connected!`, 4500); break; }
      case 'force-pull-sync': { const res = await global.SyncEngine.pullIfNewer(true); await renderSettingsView(); if (res.updated) { applyUIConfig(await global.DB.getUIConfig()); toast('Pulled latest remote database'); } else toast(res.error || 'Already up to date', 4000); break; }
      case 'open-import-modal': openImportModal(); break;
      case 'run-file-import': {
        const file = document.getElementById('modal-import-file')?.files?.[0];
        if (!file) { toast('Choose a file first'); return; }
        try {
          const text = await file.text();
          if (file.name.toLowerCase().endsWith('.csv')) toast(`Imported ${await global.DB.importFitNotesCSV(text)} sets`);
          else { await global.DB.importAllJSON(JSON.parse(text), true); await global.DB.migrateRoutinesToTwoLevel(); applyUIConfig(await global.DB.getUIConfig()); toast('Backup restored'); }
          closeModal(); await switchView('log');
        } catch (err) { toast(`Import failed: ${err.message}`, 4500); }
        break;
      }
      case 'run-paste-import': {
        const text = (document.getElementById('modal-import-paste')?.value || '').trim();
        if (!text) return;
        try { await global.DB.importAllJSON(JSON.parse(text), true); await global.DB.migrateRoutinesToTwoLevel(); applyUIConfig(await global.DB.getUIConfig()); closeModal(); await switchView('log'); toast('Backup restored'); }
        catch (err) { toast(`Invalid JSON: ${err.message}`, 4500); }
        break;
      }
      case 'save-ui-customizer': {
        const cur = await global.DB.getUIConfig();
        const patch = { appName: (document.getElementById('ui-app-name')?.value || 'KineticOS').trim(), accentColor: document.getElementById('ui-accent-color')?.value || '#14B8A6', density: document.getElementById('ui-density')?.value || 'comfortable', anchorMode: document.getElementById('ui-anchor-mode')?.value || 'card' };
        document.querySelectorAll('[data-ui-bool]').forEach((cb) => { patch[cb.getAttribute('data-ui-bool')] = cb.checked; });
        patch.navTabs = (cur.navTabs || []).map((t, idx) => ({ ...t, visible: t.id === 'settings' ? true : Boolean(document.querySelector(`[data-tab-vis="${idx}"]`)?.checked), label: (document.querySelector(`[data-tab-lbl="${idx}"]`)?.value || t.label).trim() }));
        applyUIConfig(await global.DB.saveUIConfig(patch)); toast('UI updated'); break;
      }
      case 'open-barbell-editor': {
        const cfg = await global.DB.getUIConfig();
        openModal('Barbell & Plate Inventory', `
          <form id="barbell-ed-form">
            <div class="form-group"><label class="form-label">Barbell Weight (${cfg.weightUnit})</label><input type="number" step="0.5" name="barbellWeight" class="input mono" value="${cfg.barbellWeight}" /></div>
            <div class="form-group"><label class="form-label">Plates (Format: weight:count, one per line)</label><textarea name="platesText" class="textarea mono text-xs">${(cfg.plates || []).map((p) => `${p.weight}:${p.count}`).join('\n')}</textarea></div>
          </form>
        `, `<button class="btn btn-primary" data-action="save-barbell-form">Save</button>`);
        break;
      }
      case 'save-barbell-form': {
        const fd = new FormData(document.getElementById('barbell-ed-form'));
        const colors = ['#EF4444', '#3B82F6', '#F59E0B', '#22C55E', '#E2E8F0', '#94A3B8', '#64748B'];
        const plates = (fd.get('platesText') || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
          const [w, c] = l.split(':');
          return { weight: Number(w) || 5, count: Number(c) || 2, color: colors[i % colors.length] };
        });
        applyUIConfig(await global.DB.saveUIConfig({ barbellWeight: Number(fd.get('barbellWeight')) || 20, plates }));
        closeModal(); await renderSettingsView(); toast('Barbell & plates saved'); break;
      }
      case 'open-band-editor': {
        const bId = el.getAttribute('data-band-id');
        const b = bId ? await global.DB.db.bands.get(bId) : null;
        openModal(b ? 'Edit Band' : 'Add Resistance Band', `<form id="band-ed-form" data-band-id="${b?.id || ''}"><div class="form-group"><label class="form-label">Band Name</label><input name="name" class="input" value="${esc(b?.name || '')}" placeholder="Green (Heavy)" /></div><div class="form-grid-2"><div class="form-group"><label class="form-label">kg Estimate</label><input type="number" name="kgEstimate" class="input mono" value="${b?.kgEstimate ?? 20}" /></div><div class="form-group"><label class="form-label">Colour</label><input type="color" name="color" class="input" style="height:40px;" value="${b?.color || '#22C55E'}" /></div></div></form>`, `<button class="btn btn-primary" data-action="save-band-form">Save Band</button>`);
        break;
      }
      case 'save-band-form': { const form = document.getElementById('band-ed-form'), fd = new FormData(form); await global.DB.db.bands.put({ id: form.getAttribute('data-band-id') || global.DB.uid('band'), name: (fd.get('name') || 'Band').trim(), kgEstimate: Number(fd.get('kgEstimate')) || 10, color: fd.get('color') || '#14B8A6', sortOrder: 99 }); await global.DB.touchModified(); closeModal(); await renderSettingsView(); break; }
      case 'delete-band': await global.DB.db.bands.delete(el.getAttribute('data-band-id')); await global.DB.touchModified(); await renderSettingsView(); break;
      case 'open-qtag-editor': {
        const qtId = el.getAttribute('data-qt-id');
        const qt = qtId ? await global.DB.db.qualityTags.get(qtId) : null;
        openModal(qt ? 'Edit Quality Tag' : 'Add Quality Tag', `<input id="qtag-label-in" data-qt-id="${qt?.id || ''}" class="input" value="${esc(qt?.label || '')}" placeholder="e.g. Rib Flare" />`, `<button class="btn btn-primary" data-action="save-qtag-form">Save</button>`);
        break;
      }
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

    // Live Focus Mode inline field edits (auto-save to IndexedDB without re-rendering cursor away)
    document.addEventListener('change', async (e) => {
      const inlineField = e.target.getAttribute?.('data-inline-field');
      if (inlineField) {
        const sId = e.target.getAttribute('data-set-id');
        const s = await global.DB.db.sets.get(sId);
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

    window.addEventListener('kineticos:synced', async () => {
      await global.DB.migrateRoutinesToTwoLevel();
      applyUIConfig(await global.DB.getUIConfig());
      await switchView(AppState.view);
      toast('Synced latest data from other device');
    });
  }

  async function boot() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const cfg = await global.DB.init();
    AppState.currentDate = global.DB.todayISO();
    applyUIConfig(cfg);
    bindGlobalListeners();
    global.SyncEngine.initAutoSync();
    await switchView('log');
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
