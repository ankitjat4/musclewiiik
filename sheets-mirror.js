/* ==========================================================================
   KineticOS — One-Way Google Sheet Live Mirror (sheets-mirror.js) v5.0
   Pushes complete structured database state to Google Apps Script Web App.
   Strictly one-way (KineticOS -> Sheet). Toggleable & completely isolated.
   ========================================================================== */

(function (global) {
  'use strict';

  const CFG_KEY = 'kineticos_sheets_mirror_v1';
  let pushTimer = null;
  let isPushing = false;
  let queued = false;

  function getConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      return raw ? JSON.parse(raw) : { enabled: false, url: '', secret: '', lastSyncedAt: 0, lastError: '', lastTabsCount: 0 };
    } catch {
      return { enabled: false, url: '', secret: '', lastSyncedAt: 0, lastError: '', lastTabsCount: 0 };
    }
  }

  function saveConfig(patch) {
    const next = { ...getConfig(), ...patch };
    localStorage.setItem(CFG_KEY, JSON.stringify(next));
    return next;
  }

  function fmtTime(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  async function postToBridge(payload) {
    const cfg = getConfig();
    const url = (cfg.url || '').trim();
    const secret = (cfg.secret || '').trim();
    if (!url) throw new Error('Missing Google Apps Script Web App URL.');
    if (!secret) throw new Error('Missing Secret Passcode.');

    // Use text/plain to avoid CORS preflight blocks on Apps Script Web Apps
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret, ...payload })
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Unexpected response from Apps Script (HTTP ${res.status}). Check deployment access = Anyone.`);
    }
    if (!json.ok) {
      throw new Error(json.error || `Mirror failed (HTTP ${res.status}).`);
    }
    return json;
  }

  async function buildAllMirrorTabs() {
    const db = global.DB.db;
    const [
      uiCfg, coachMem, coachPrompts, coachAsks, coachCheckpoints, lifestyleRoutines,
      categories, exercises, routines, workouts, sessions, sets,
      bodyMetrics, bodyLogs, goals, phases, matchProtocols, bands, qualityTags,
      equipment, threads, dayEntries
    ] = await Promise.all([
      global.DB.getUIConfig(),
      global.DB.getCoachMemory(),
      global.DB.getCoachPrompts ? global.DB.getCoachPrompts() : Promise.resolve([]),
      global.DB.getCoachAsks ? global.DB.getCoachAsks() : Promise.resolve([]),
      global.DB.getCoachCheckpoints ? global.DB.getCoachCheckpoints() : Promise.resolve({}),
      global.DB.getLifestyleRoutines ? global.DB.getLifestyleRoutines() : Promise.resolve([]),
      db.categories.orderBy('sortOrder').toArray(),
      db.exercises.orderBy('name').toArray(),
      db.routines.orderBy('sortOrder').toArray(),
      db.workouts.toArray(),
      db.sessions.toArray(),
      db.sets.toArray(),
      db.bodyMetrics.orderBy('sortOrder').toArray(),
      db.bodyLogs.orderBy('date').toArray(),
      db.goals.toArray(),
      db.phases.orderBy('sortOrder').toArray(),
      db.matchProtocols.toArray(),
      db.bands.orderBy('sortOrder').toArray(),
      db.qualityTags.orderBy('sortOrder').toArray(),
      db.equipment.orderBy('sortOrder').toArray(),
      db.threads.orderBy('sortOrder').toArray(),
      db.dayEntries.toArray()
    ]);

    const today = global.DB.todayISO();
    const nowIso = new Date().toISOString();
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
    const bmMap = Object.fromEntries(bodyMetrics.map((m) => [m.id, m]));
    const eqMap = Object.fromEntries(equipment.map((q) => [q.id, q]));
    const thMap = Object.fromEntries(threads.map((t) => [t.id, t]));

    const activePhase = phases.find((p) => p.active) || null;
    const msDone = activePhase ? (activePhase.milestones || []).filter((m) => m.done).length : 0;
    const msTotal = activePhase ? (activePhase.milestones || []).length : 0;

    let activeLiveStr = 'None';
    try {
      const rawWk = localStorage.getItem('kineticos_active_workout_v4');
      if (rawWk) {
        const wk = JSON.parse(rawWk);
        if (wk && wk.running) activeLiveStr = `${wk.name} (${wk.date})`;
      }
    } catch {}

    // Local-timezone date helper (avoids UTC/IST midnight drift between 12:00 AM and 5:30 AM IST)
    const isoAgo = (days) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    // Guard against Google Sheets formula injection on text cells starting with =, +, -, @
    const safeCell = (val) => {
      if (typeof val === 'string' && /^[=+\-@]/.test(val.trimStart())) return "'" + val;
      return val;
    };
    const sanitizeTab = (rows) => rows.map((row, rIdx) => (rIdx === 0 ? row : row.map(safeCell)));
    const iso3 = isoAgo(3), iso7Ago = isoAgo(7), iso14Ago = isoAgo(14), iso21Ago = isoAgo(21), iso30Ago = isoAgo(30), iso90Ago = isoAgo(90);

    const completedSets = sets
      .filter((s) => s.completed !== false)
      .sort((a, b) => b.date.localeCompare(a.date) || (a.sortOrder - b.sortOrder));

    // Sensor 1: Plan Runway
    const futurePlanDates = workouts
      .filter((w) => w.date >= today && w.prescription && !w.prescription.completed)
      .map((w) => w.date)
      .sort();
    const runwayStr = futurePlanDates.length === 0
      ? 'EMPTY (0 planned days left — prescribe next 7d)'
      : (futurePlanDates.length <= 1
        ? `LOW (1 day left: ${futurePlanDates[0]} — time to plan next 7d)`
        : `OK (${futurePlanDates.length} days scheduled through ${futurePlanDates[futurePlanDates.length - 1]})`);

    // Sensor 2: Progression Ready (2+ recent working sessions with Clean tag or >=2 RIR)
    const progReady = [];
    const strengthCats = new Set(['cat_upper', 'cat_lower', 'cat_aesthetics']);
    for (const ex of exercises) {
      if (!strengthCats.has(ex.categoryId)) continue;
      const exWork = completedSets.filter((s) => s.exerciseId === ex.id && s.setType !== 'W' && s.date >= iso21Ago && (s.weight != null || s.reps != null));
      const dates = [...new Set(exWork.map((s) => s.date))].sort().reverse();
      if (dates.length < 2) continue;
      const last2 = dates.slice(0, 2).map((d) => exWork.filter((s) => s.date === d));
      const bothClean = last2.every((dayList) =>
        dayList.length > 0 && dayList.every((s) => {
          const hasClean = (s.qualityTags || []).includes('Clean');
          const goodRir = s.rir != null && Number(s.rir) >= 2;
          return hasClean || goodRir;
        })
      );
      if (bothClean) {
        const topW = Math.max(0, ...last2[0].map((s) => Number(s.weight) || 0));
        progReady.push(topW > 0 ? `${ex.name} (+${topW}kg)` : ex.name);
      }
    }
    const progReadyStr = progReady.length ? progReady.slice(0, 5).join('; ') : 'None flagged yet';

    // Sensor 3: Recovery & Load Flags (72h thread scores >= 5 or recent trend + 7d volume delta)
    const recFlags = [];
    for (const th of threads) {
      if (th.status === 'resolved') continue;
      const tLogs = dayEntries.filter((e) => e.threadId === th.id && e.value != null).sort((a, b) => b.date.localeCompare(a.date));
      if (!tLogs.length) continue;
      const latest = tLogs[0], prev = tLogs[1];
      if (latest.date >= iso3 || Number(latest.value) >= 5) {
        const trend = prev ? ` (${prev.value}->${latest.value})` : '';
        recFlags.push(`${th.name}: ${latest.value}${th.unit ? '/' + th.unit : ''}${trend} [${latest.date}]`);
      }
    }
    const setsLast7 = completedSets.filter((s) => s.setType !== 'W' && s.date >= iso7Ago && exMap[s.exerciseId]?.categoryId !== 'cat_anchor').length;
    const setsPrev7 = completedSets.filter((s) => s.setType !== 'W' && s.date >= iso14Ago && s.date < iso7Ago && exMap[s.exerciseId]?.categoryId !== 'cat_anchor').length;
    if (setsPrev7 >= 15 && setsLast7 > Math.round(setsPrev7 * 1.25)) {
      recFlags.push(`7d working sets jumped ${setsPrev7} -> ${setsLast7}`);
    }
    const recFlagsStr = recFlags.length ? recFlags.join(' | ') : 'All clear';

    // Sensor 4: Unaudited Raw Dumps
    const rawDumps = dayEntries.filter((e) => e.kind === 'raw_dump' && !e.audited).sort((a, b) => b.date.localeCompare(a.date));
    const rawDumpStr = rawDumps.length ? `${rawDumps.length} pending (${rawDumps.map((r) => r.date).slice(0, 4).join(', ')})` : '0 pending';

    // Sensor 5: Due Checkpoints & Stale Data (deliberately excludes bm_spike)
    const dueBits = [];
    const cp = coachCheckpoints || {};
    const daysUntil = (iso) => iso ? Math.round((new Date(iso + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000) : null;
    for (const [lbl, dt] of [['Weekly Review', cp.nextWeeklyReview], ['Benchmark Check', cp.nextBenchmarkTest], ['Monthly Upgrade', cp.nextMonthlyReview]]) {
      const du = daysUntil(dt);
      if (du !== null && du <= 2) dueBits.push(`${lbl} ${du < 0 ? 'OVERDUE' : (du === 0 ? 'TODAY' : `in ${du}d`)} (${dt})`);
    }
    const bwLogs = bodyLogs.filter((l) => l.metricId === 'bm_bw');
    const lastBwDate = bwLogs.length ? bwLogs[bwLogs.length - 1].date : null;
    if (!lastBwDate || lastBwDate < iso14Ago) dueBits.push(`Bodyweight stale (${lastBwDate || 'never'})`);
    const measLogs = bodyLogs.filter((l) => l.metricId !== 'bm_bw' && l.metricId !== 'bm_spike');
    const lastMeasDate = measLogs.length ? measLogs[measLogs.length - 1].date : null;
    if (!lastMeasDate || lastMeasDate < iso30Ago) dueBits.push(`Measurements stale (${lastMeasDate || 'never'})`);
    const dueStr = dueBits.length ? dueBits.join(' | ') : 'None due';

    const activeTimersStr = (cp.activeTimers || []).map((t) => `${t.label} (started ${t.startedDate}, ${t.targetWeeks}w)`).join(' | ') || 'None';
    const activeAsksStr = (coachAsks || []).map((a) => `${a.id}: ${a.question}`).join(' | ') || 'None';
    const activePromptsStr = (coachPrompts || []).filter((p) => p.enabled !== false).map((p) => p.label).join(', ') || 'None';

    // 1. Dashboard_&_State
    const tabDashboard = [
      ['Field', 'Value', 'Updated_At'],
      ['Last_Sync', nowIso, nowIso],
      ['App_Version', 'v5.4.1', nowIso],
      ['Today_Date', today, nowIso],
      ['Logs_Sets_Window', `Rolling 90 days (since ${iso90Ago})`, nowIso],
      ['Alert_Plan_Runway', runwayStr, nowIso],
      ['Alert_Progression_Ready', progReadyStr, nowIso],
      ['Alert_Recovery_Flags', recFlagsStr, nowIso],
      ['Alert_Raw_Dumps', rawDumpStr, nowIso],
      ['Alert_Due_Checkpoints', dueStr, nowIso],
      ['Next_Weekly_Review', cp.nextWeeklyReview || '', cp.updatedAt || ''],
      ['Next_Benchmark_Test', cp.nextBenchmarkTest ? `${cp.nextBenchmarkTest} — ${cp.benchmarkFocus || ''}` : '', cp.updatedAt || ''],
      ['Next_Monthly_Review', cp.nextMonthlyReview ? `${cp.nextMonthlyReview} — ${cp.monthlyFocus || ''}` : '', cp.updatedAt || ''],
      ['Active_Progression_Timers', activeTimersStr, cp.updatedAt || ''],
      ['Active_Coach_Asks', activeAsksStr, nowIso],
      ['Active_Pulse_Prompts', activePromptsStr, nowIso],
      ['Active_Live_Workout', activeLiveStr, nowIso],
      ['Active_Phase', activePhase ? `${activePhase.name} (${activePhase.months})` : 'None', nowIso],
      ['Phase_Loading_Note', activePhase ? (activePhase.loadingNote || '') : '', nowIso],
      ['Phase_Milestones_Done', `${msDone}/${msTotal}`, nowIso],
      ['Anchor_Drills_7d', completedSets.filter((s) => exMap[s.exerciseId]?.categoryId === 'cat_anchor' && s.date >= iso7Ago).length, nowIso],
      ['Anchor_Drills_30d', completedSets.filter((s) => exMap[s.exerciseId]?.categoryId === 'cat_anchor' && s.date >= iso30Ago).length, nowIso],
      ['Coach_Summary', coachMem.summary || '', coachMem.updatedAt || ''],
      ['Coach_Current_Focus', coachMem.currentFocus || '', coachMem.updatedAt || ''],
      ['Coach_Next_Directive', coachMem.nextSessionDirective || '', coachMem.updatedAt || ''],
      ['Coach_Notes', (coachMem.notes || []).join(' | '), coachMem.updatedAt || ''],
      ['Athlete_Context', coachMem.athleteContext || '', coachMem.updatedAt || ''],
      ['Life_Vault_Doc', coachMem.lifeVaultUrl ? `${coachMem.lifeVaultDoc || 'Personal Cognitive Memory'} (${coachMem.lifeVaultUrl})` : (coachMem.lifeVaultDoc || 'Personal Cognitive Memory'), coachMem.updatedAt || ''],
      ['Active_Lifestyle_Routine', (() => { const act = (lifestyleRoutines || []).find((r) => r.status === 'active'); return act ? `${act.name} (since ${act.startDate}) · Training: ${act.trainingWindow || '—'}` : 'None set'; })(), nowIso]
    ];

    // 2. Logs_Sets (Rolling 90-day window so sheet stays fast for lifelong use; full history stays in IndexedDB + Gist)
    const mirroredSets = completedSets.filter((s) => s.date >= iso90Ago);

    const tabSets = [
      ['Set_ID', 'Date', 'Session_ID', 'Exercise_ID', 'Exercise_Name', 'Category', 'Side', 'Set_Type', 'Weight_kg', 'Band', 'Reps', 'Duration_min', 'Hold_sec', 'Breaths', 'Distance_m', 'Time_sec', 'Custom_Val', 'RIR', 'RPE', 'Quality_Tags', 'Comment', 'Completed'],
      ...mirroredSets.map((s) => {
        const ex = exMap[s.exerciseId];
        const cat = ex ? catMap[ex.categoryId] : null;
        const band = s.bandId ? bandMap[s.bandId] : null;
        return [
          s.id, s.date, s.sessionId || '', s.exerciseId, ex ? ex.name : s.exerciseId,
          cat ? cat.name : '', s.side || '', s.setType || 'N',
          s.weight ?? '', band ? band.name : '', s.reps ?? '',
          s.durationMin ?? '', s.holdSec ?? '', s.breaths ?? '',
          s.distance ?? '', s.timeSec ?? '',
          s.customVal != null ? `${s.customVal}${ex?.customUnit || ''}` : '',
          s.rir ?? '', s.rpe ?? '', (s.qualityTags || []).join('; '),
          s.comment || '', 'TRUE'
        ];
      })
    ];

    // 3. Logs_Sessions
    const sortedSessions = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || ((b.startedAt || 0) - (a.startedAt || 0)));
    const tabSessions = [
      ['Session_ID', 'Kind', 'Date', 'Name', 'Start_Time', 'End_Time', 'Duration_min', 'Sets_Count', 'Volume_kg', 'RPE', 'Note'],
      ...sortedSessions.map((sess) => {
        const sSets = completedSets.filter((s) => s.sessionId === sess.id);
        let vol = 0;
        for (const s of sSets) {
          if (s.setType !== 'W') vol += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
        }
        return [
          sess.id, sess.kind || 'workout', sess.date, sess.name || '',
          fmtTime(sess.startedAt), fmtTime(sess.endedAt),
          sess.durationSec ? Math.round(sess.durationSec / 60) : 0,
          sSets.length, Math.round(vol), sess.rpe ?? '', sess.note || ''
        ];
      })
    ];

    // 4. Upcoming_Plans
    const tabPlans = [
      ['Date', 'Plan_Title', 'Directive', 'Exercise_ID', 'Exercise_Name', 'Cue', 'Set_Num', 'Side', 'Set_Type', 'Weight_kg', 'Band', 'Reps', 'Hold_sec', 'Duration_min', 'RIR', 'RPE', 'Custom_Val']
    ];
    const upcomingWorkouts = workouts
      .filter((w) => w.date >= today && w.prescription && !w.prescription.completed)
      .sort((a, b) => a.date.localeCompare(b.date));

    for (const w of upcomingWorkouts) {
      const plannedSets = sets
        .filter((s) => s.date === w.date && s.completed === false && !s.sessionId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      if (!plannedSets.length) {
        tabPlans.push([w.date, w.prescription.title || '', w.prescription.directive || '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
      } else {
        const countByEx = {};
        for (const s of plannedSets) {
          countByEx[s.exerciseId] = (countByEx[s.exerciseId] || 0) + 1;
          const ex = exMap[s.exerciseId];
          tabPlans.push([
            w.date, w.prescription.title || '', w.prescription.directive || '',
            s.exerciseId, ex ? ex.name : s.exerciseId,
            w.exerciseCues?.[s.exerciseId] || '',
            countByEx[s.exerciseId], s.side || '', s.setType || 'N',
            s.weight ?? '', s.bandId && bandMap[s.bandId] ? bandMap[s.bandId].name : '',
            s.reps ?? '', s.holdSec ?? '', s.durationMin ?? '',
            s.rir ?? '', s.rpe ?? '', s.customVal ?? ''
          ]);
        }
      }
    }

    // 5. Calendar_Threads (Threads master list + all Day Entries)
    const tabCalendar = [
      ['Record_Type', 'ID', 'Date', 'Thread_ID', 'Thread_Name', 'Group', 'Kind_or_Status', 'Value', 'Unit', 'Text', 'Pinned', 'Audited', 'Updated_At'],
      ...threads.map((t) => {
        const tEntries = dayEntries.filter((e) => e.threadId === t.id).sort((a, b) => b.date.localeCompare(a.date));
        const latest = tEntries[0];
        return [
          'THREAD', t.id, latest ? latest.date : '', t.id, t.name, t.group || 'General',
          t.status || 'active', latest?.value ?? '', t.unit || '',
          latest ? latest.text : '', '', '', nowIso
        ];
      }),
      ...[...dayEntries]
        .sort((a, b) => b.date.localeCompare(a.date) || ((b.createdAt || 0) - (a.createdAt || 0)))
        .map((e) => {
          const th = e.threadId ? thMap[e.threadId] : null;
          return [
            'ENTRY', e.id, e.date, e.threadId || '', th ? th.name : '',
            th ? (th.group || '') : (e.kind === 'raw_dump' ? 'Raw Queue' : 'Highlight'),
            e.kind || 'highlight', e.value ?? '', th ? (th.unit || '') : '',
            e.text || '', e.pinned ? 'TRUE' : 'FALSE', e.audited ? 'TRUE' : 'FALSE',
            e.createdAt ? new Date(e.createdAt).toISOString() : ''
          ];
        })
    ];

    // 6. Routines
    const tabRoutines = [
      ['Program_ID', 'Program_Name', 'Day_ID', 'Day_Name', 'Day_Hint', 'Sort_Order', 'Exercise_ID', 'Exercise_Name', 'Mode', 'Superset', 'Preset_Sets_Summary']
    ];
    for (const prog of routines) {
      for (const day of (prog.days || [])) {
        if (!(day.items || []).length) {
          tabRoutines.push([prog.id, prog.name, day.id, day.name, day.dayHint || '', day.sortOrder || 0, '', '', '', '', '']);
        } else {
          for (const it of day.items) {
            const ex = exMap[it.exerciseId];
            const summary = (it.presetSets || []).map((ps) => {
              const b = [];
              if (ps.side) b.push(ps.side);
              if (ps.weight != null) b.push(`${ps.weight}kg`);
              if (ps.bandId && bandMap[ps.bandId]) b.push(bandMap[ps.bandId].name.split(' ')[0]);
              if (ps.reps != null) b.push(`x${ps.reps}`);
              if (ps.holdSec) b.push(`${ps.holdSec}s`);
              if (ps.durationMin) b.push(`${ps.durationMin}m`);
              return b.join(' ') || '1';
            }).join(' | ');
            tabRoutines.push([
              prog.id, prog.name, day.id, day.name, day.dayHint || '', day.sortOrder || 0,
              it.exerciseId, ex ? ex.name : it.exerciseId, it.mode || 'copy_prev',
              it.supersetGroup || '', summary
            ]);
          }
        }
      }
    }

    // 7. Exercises_&_Cats
    const tabExCats = [
      ['Record_Type', 'ID', 'Name', 'Category_ID', 'Category_Name', 'Equipment_IDs', 'Default_Rest_sec', 'Side_Mode', 'Tracking_Fields', 'Primary_Muscles', 'Secondary_Muscles', 'Media_URL', 'Last_Used', 'Dossier_Target', 'Dossier_Notes'],
      ...categories.map((c) => ['CATEGORY', c.id, c.name, c.id, c.name, '', '', '', '', '', '', c.color || '', '', '', '']),
      ...exercises.map((ex) => {
        const cat = catMap[ex.categoryId];
        const eqNames = (ex.equipmentIds || []).map((id) => eqMap[id] ? `${id}:${eqMap[id].name}` : id).join(', ');
        const trackKeys = Object.entries(ex.tracking || {}).filter(([, v]) => v).map(([k]) => k).join(', ');
        const dossierStr = [ex.dossier?.execution, ex.dossier?.mistake ? `Avoid: ${ex.dossier.mistake}` : ''].filter(Boolean).join(' | ');
        return [
          'EXERCISE', ex.id, ex.name, ex.categoryId || '', cat ? cat.name : '',
          eqNames, ex.defaultRestSec ?? 60, ex.unilateralMode || 'bilateral',
          trackKeys, (ex.primaryMuscles || []).join(', '), (ex.secondaryMuscles || []).join(', '),
          ex.media?.value || '', ex.lastUsed || '', ex.dossier?.target || '', dossierStr
        ];
      })
    ];

    // 8. Body_&_Goals
    const tabBodyGoals = [
      ['Record_Type', 'ID', 'Date', 'Metric_or_Ex_ID', 'Name', 'Value_or_Target', 'Unit_or_Metric', 'Goal_Direction', 'End_Date'],
      ...bodyMetrics.map((m) => ['BODY_METRIC', m.id, '', m.id, m.name, m.goalValue ?? '', m.unit || '', m.goalDirection || '', '']),
      ...[...bodyLogs].reverse().map((l) => {
        const m = bmMap[l.metricId];
        return ['BODY_LOG', l.id, l.date, l.metricId, m ? m.name : l.metricId, l.value, m ? m.unit : '', '', ''];
      }),
      ...goals.map((g) => {
        const ex = exMap[g.exerciseId];
        return ['GOAL', g.id, g.startDate || '', g.exerciseId, ex ? ex.name : g.exerciseId, g.targetValue, g.metricType, g.achieved ? 'Achieved' : 'Active', g.endDate || ''];
      })
    ];

    // 9. Progress_&_Charts (Category Volume, Anatomical Heatmap 7d/30d, PRs, L/R Symmetry, Weekly Volume)
    const iso7 = isoAgo(7);
    const iso30 = isoAgo(30);

    const catStats = {};
    const anatLoad = {};
    const weekStats = {};

    for (const s of completedSets) {
      if (s.setType === 'W') continue;
      const ex = exMap[s.exerciseId];
      const cId = ex?.categoryId || 'other';
      catStats[cId] ||= { s7: 0, s30: 0, all: 0 };
      catStats[cId].all += 1;
      if (s.date >= iso7) catStats[cId].s7 += 1;
      if (s.date >= iso30) catStats[cId].s30 += 1;

      // Week bucket (YYYY-Wxx approx by Monday date)
      const [yy, mm, dd] = s.date.split('-').map(Number);
      const dt = new Date(yy, mm - 1, dd);
      const dayOfWk = (dt.getDay() + 6) % 7;
      dt.setDate(dt.getDate() - dayOfWk);
      const wkKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      weekStats[wkKey] ||= { sets: 0, vol: 0 };
      weekStats[wkKey].sets += 1;
      weekStats[wkKey].vol += global.AnalyticsEngine.effectiveWeight(s, bandMap) * (Number(s.reps) || 1);

      if (ex) {
        for (const m of (ex.primaryMuscles || [])) {
          anatLoad[m] ||= { s7: 0, s30: 0 };
          if (s.date >= iso7) anatLoad[m].s7 += 1;
          if (s.date >= iso30) anatLoad[m].s30 += 1;
        }
        for (const m of (ex.secondaryMuscles || [])) {
          anatLoad[m] ||= { s7: 0, s30: 0 };
          if (s.date >= iso7) anatLoad[m].s7 += 0.5;
          if (s.date >= iso30) anatLoad[m].s30 += 0.5;
        }
      }
    }

    const tabProgress = [
      ['Table_Section', 'Label', 'Metric_1', 'Metric_2', 'Metric_3', 'Notes']
    ];
    for (const c of categories) {
      const st = catStats[c.id] || { s7: 0, s30: 0, all: 0 };
      tabProgress.push(['CATEGORY_VOLUME', c.name, st.s7, st.s30, st.all, 'Metric_1=7d Sets | Metric_2=30d Sets | Metric_3=All-Time Sets']);
    }
    for (const [mId, val] of Object.entries(anatLoad).sort((a, b) => b[1].s7 - a[1].s7 || b[1].s30 - a[1].s30)) {
      const mName = global.AnatomyAtlas?.STRUCT_MAP?.[mId]?.name || mId;
      tabProgress.push(['ANATOMY_HEATMAP', `${mName} (${mId})`, val.s7, val.s30, '', 'Metric_1=7d Effective Sets | Metric_2=30d Effective Sets']);
    }
    for (const ex of exercises) {
      const exS = completedSets.filter((s) => s.exerciseId === ex.id);
      if (!exS.length) continue;
      const prs = global.AnalyticsEngine.computePRs(exS, bandMap, uiCfg.prPrecedence);
      const topActual = prs.actual.reduce((best, p) => (!best || p.weight > best.weight ? p : best), null);
      if (prs.bestEst1RM.value > 0 || topActual) {
        tabProgress.push(['EXERCISE_PR', ex.name, prs.bestEst1RM.value || 0, topActual ? topActual.weight : 0, topActual ? topActual.reps : 0, `Est 1RM (kg) | Top Weight | Reps (${prs.bestEst1RM.date || ''})`]);
      }
      if (ex.unilateralMode === 'split_lr') {
        const lCnt = exS.filter((s) => s.side === 'L' && s.setType !== 'W').length;
        const rCnt = exS.filter((s) => s.side === 'R' && s.setType !== 'W').length;
        if (lCnt + rCnt > 0) {
          const sym = Math.round((Math.min(lCnt, rCnt) / Math.max(lCnt, rCnt)) * 100);
          tabProgress.push(['LR_SYMMETRY', ex.name, lCnt, rCnt, sym, 'Left Sets | Right Sets | Symmetry %']);
        }
      }
    }
    for (const [wk, st] of Object.entries(weekStats).sort((a, b) => a[0].localeCompare(b[0])).slice(-12)) {
      tabProgress.push(['WEEKLY_TREND', `Week of ${wk}`, st.sets, Math.round(st.vol), '', 'Working Sets | Total Volume (kg)']);
    }

    // 10. Gear_Phases_Match
    const tabGear = [
      ['Section', 'ID', 'Name', 'Category_or_Type', 'Spec_or_Value', 'Status_or_Active', 'Details'],
      ...equipment.map((q) => ['EQUIPMENT', q.id, q.name, q.category || 'Gear', q.weightSpec || '', q.status || 'Active', q.notes || '']),
      ...bands.map((b) => ['BAND', b.id, b.name, 'Resistance Band', `${b.kgEstimate} kg`, 'Active', b.color || '']),
      ['BARBELL_PLATES', 'cfg_plates', 'Barbell & Plates', 'Free Weight Config', `${uiCfg.barbellWeight} ${uiCfg.weightUnit}`, 'Active', (uiCfg.plates || []).map((p) => `${p.count}x${p.weight}`).join(', ')],
      ...qualityTags.map((qt) => ['QUALITY_TAG', qt.id, qt.label, 'Movement Tag', qt.tone || 'teal', 'Active', '']),
      ...phases.map((p) => [
        'PHASE', p.id, p.name, p.months || '', p.loadingNote || '', p.active ? 'ACTIVE' : 'Inactive',
        `${p.objective || ''} | Milestones: ${(p.milestones || []).map((m) => `${m.done ? '[x]' : '[ ]'} ${m.label}`).join('; ')}`
      ]),
      ...matchProtocols.map((mp) => [
        'MATCH_PROTOCOL', mp.id, mp.name, 'Court Protocol', `${mp.postDecompressionSec || 60}s post-release`, 'Active',
        `Rule: ${mp.ruleNote || ''} | Primers: ${(mp.preMatchSteps || []).map((s) => s.label).join('; ')}`
      ])
    ];

    // 11. Lifestyle_Routines (Active first, Archived below for historical reference)
    const sortedLifestyle = [...(lifestyleRoutines || [])].sort((a, b) => {
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return (b.startDate || '').localeCompare(a.startDate || '');
    });
    const tabLifestyle = [
      ['Routine_ID', 'Name', 'Status', 'Start_Date', 'End_Date', 'Training_Window', 'Schedule_Blocks', 'Notes'],
      ...sortedLifestyle.map((r) => [
        r.id, r.name || '', (r.status || 'active').toUpperCase(),
        r.startDate || '', r.endDate || (r.status === 'active' ? 'Present' : ''),
        r.trainingWindow || '',
        (r.blocks || []).map((b) => `${b.time}: ${b.activity}`).join(' | '),
        r.notes || ''
      ])
    ];

    return {
      'Dashboard_&_State': sanitizeTab(tabDashboard),
      'Logs_Sets': sanitizeTab(tabSets),
      'Logs_Sessions': sanitizeTab(tabSessions),
      'Upcoming_Plans': sanitizeTab(tabPlans),
      'Calendar_Threads': sanitizeTab(tabCalendar),
      'Routines': sanitizeTab(tabRoutines),
      'Exercises_&_Cats': sanitizeTab(tabExCats),
      'Body_&_Goals': sanitizeTab(tabBodyGoals),
      'Progress_&_Charts': sanitizeTab(tabProgress),
      'Gear_Phases_Match': sanitizeTab(tabGear),
      'Lifestyle_Routines': sanitizeTab(tabLifestyle)
    };
  }

  async function testConnection() {
    if (!navigator.onLine) return { ok: false, error: 'Offline — connect to internet first.' };
    try {
      const res = await postToBridge({ action: 'ping' });
      saveConfig({ lastError: '' });
      return { ok: true, sheet: res.sheet || 'KineticOS Live Mirror', ts: res.ts };
    } catch (err) {
      saveConfig({ lastError: err.message });
      return { ok: false, error: err.message };
    }
  }

  async function pushNow() {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.url || !cfg.secret) {
      return { ok: false, error: 'Sheets Mirror not enabled or missing URL/Passcode.' };
    }
    if (!navigator.onLine) {
      queued = true;
      return { ok: false, error: 'Offline — mirror queued.' };
    }
    if (isPushing) {
      queued = true;
      return { ok: false, error: 'Mirror push already running.' };
    }

    isPushing = true;
    try {
      const tabs = await buildAllMirrorTabs();
      const res = await postToBridge({ action: 'mirror_all', tabs });
      queued = false;
      saveConfig({ lastSyncedAt: Date.now(), lastError: '', lastTabsCount: (res.updated || []).length });
      return { ok: true, updated: res.updated || [] };
    } catch (err) {
      console.error('[SheetsMirror] Push failed:', err);
      saveConfig({ lastError: err.message });
      return { ok: false, error: err.message };
    } finally {
      isPushing = false;
      if (queued && navigator.onLine) {
        queued = false;
        setTimeout(() => pushNow(), 2000);
      }
    }
  }

  function schedulePush(delayMs = 4000) {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.url || !cfg.secret) return;
    if (!navigator.onLine) { queued = true; return; }
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushNow(); }, delayMs);
  }

  window.addEventListener('online', () => {
    const cfg = getConfig();
    if (queued && cfg.enabled && cfg.url && cfg.secret) pushNow();
  });

  global.SheetsMirror = {
    getConfig,
    saveConfig,
    testConnection,
    pushNow,
    schedulePush,
    buildAllMirrorTabs
  };
})(window);
