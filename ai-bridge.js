/* ==========================================================================
   KineticOS — Zero-API Bi-Directional AI Bridge (APP_PATCH v4 + Handover Engine)
   Full Database Brain: Coach Rolling Memory, 7d/30d Anatomical Heatmap Export,
   ID-Complete Telemetry, Daily Log Prescription (prescribe_day) & Surgical Ops
   ========================================================================== */

(function (global) {
  'use strict';

  const PATCH_SCHEMA_DOC = `Return ONLY a valid JSON block matching KineticOS APP_PATCH v4:
{
  "schema": "kineticos-patch-v4",
  "summary": "Short human-readable summary of changes",
  "ops": [
    {
      "action": "prescribe_day",
      "date": "YYYY-MM-DD",
      "title": "Coach Plan: Lower Midline & Tendon Prep",
      "directive": "3s eccentrics, dome right arch, 2 RIR cap.",
      "clearExistingUncompleted": true,
      "supersets": { "ex_m3": "A", "ex_m4": "A" },
      "exercises": [
        {
          "exerciseId": "ex_th1",
          "cue": "3s descent, dome right arch",
          "sets": [
            { "weight": 10, "reps": 8, "rir": 3, "setType": "W" },
            { "weight": 12, "reps": 8, "rir": 2, "setType": "N" }
          ]
        }
      ]
    },
    {
      "action": "upsert_coach_memory",
      "data": {
        "summary": "Updated athlete status & progression block",
        "currentFocus": "Building Front Squat to 14kg with zero pelvic shift",
        "nextSessionDirective": "Thursday Lower Strength: 3x8 @ 12kg, then Saturday Match primers",
        "notes": ["Right ankle stiffness resolved", "Keep Friday lat volume zero"]
      }
    },
    { "action": "upsert_routine_day", "programId": "prog_dossier", "day": { "id": "day_new", "name": "Beach Conditioning", "dayHint": "Sat", "sortOrder": 7, "items": [{ "exerciseId": "ex_vb_approach", "mode": "predefined", "supersetGroup": null, "presetSets": [{ "reps": 5, "customVal": 312 }] }] } },
    { "action": "delete_routine_day", "programId": "prog_dossier", "dayId": "day_old" },
    { "action": "update_routine_item", "programId": "prog_dossier", "dayId": "rt_thu", "exerciseId": "ex_th1", "data": { "mode": "predefined", "presetSets": [{ "weight": 12, "reps": 8, "rir": 2 }, { "weight": 12, "reps": 8, "rir": 2 }] } },
    { "action": "upsert_routine", "data": { "id": "prog_x", "name": "Program Name", "sortOrder": 2, "days": [] } },
    { "action": "delete_routine", "id": "prog_old" },
    { "action": "upsert_exercise", "data": { "id": "ex_new", "name": "...", "categoryId": "cat_upper", "defaultRestSec": 60, "unilateralMode": "bilateral", "customUnit": "cm", "tracking": { "weight": true, "reps": true, "band": false, "distance": false, "time": false, "durationMin": false, "hold": false, "breaths": false, "rir": true, "rpe": false, "custom": false }, "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["lower_trap"], "dossier": { "target": "3x10", "setup": "...", "execution": "...", "why": "...", "whyNot": "...", "mistake": "..." } } },
    { "action": "delete_exercise", "id": "ex_old" },
    { "action": "upsert_category", "data": { "id": "cat_x", "name": "...", "color": "#14B8A6", "sortOrder": 8 } },
    { "action": "delete_category", "id": "cat_x" },
    { "action": "log_sets", "date": "YYYY-MM-DD", "sets": [{ "exerciseId": "ex_t1", "weight": 5, "reps": 8, "rir": 2, "setType": "N", "qualityTags": ["Clean"] }] },
    { "action": "update_set", "id": "set_exact_id", "data": { "weight": 7.5, "reps": 8, "rir": 2 } },
    { "action": "delete_set", "id": "set_exact_id" },
    { "action": "delete_sets_by_filter", "date": "YYYY-MM-DD", "exerciseId": "ex_optional" },
    { "action": "upsert_workout_session", "data": { "id": "sess_x", "kind": "workout", "date": "YYYY-MM-DD", "name": "Upper Strength", "startedAt": 1796045400000, "endedAt": 1796049000000, "durationSec": 3600, "rpe": 8, "note": "..." } },
    { "action": "delete_workout_session", "id": "sess_x" },
    { "action": "delete_workout_day", "date": "YYYY-MM-DD" },
    { "action": "assign_anatomy", "exerciseId": "ex_t5", "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["deltoid_post"] },
    { "action": "upsert_phase", "data": { "id": "ph_1", "name": "...", "months": "...", "active": true, "objective": "...", "loadingNote": "...", "milestones": [{ "id": "ms_1", "label": "...", "done": false }] } },
    { "action": "delete_phase", "id": "ph_old" },
    { "action": "upsert_band", "data": { "id": "band_x", "name": "...", "kgEstimate": 20, "color": "#38BDF8", "sortOrder": 6 } },
    { "action": "delete_band", "id": "band_x" },
    { "action": "upsert_quality_tag", "data": { "id": "qt_x", "label": "...", "tone": "amber", "sortOrder": 8 } },
    { "action": "delete_quality_tag", "id": "qt_x" },
    { "action": "upsert_body_metric", "data": { "id": "bm_x", "name": "Right Biceps", "unit": "cm", "group": "Measurements", "goalDirection": "increase", "goalValue": 38, "sortOrder": 9 } },
    { "action": "delete_body_metric", "id": "bm_old" },
    { "action": "log_body_entry", "data": { "metricId": "bm_bw", "date": "YYYY-MM-DD", "value": 72.5 } },
    { "action": "delete_body_log", "id": "bl_exact_id" },
    { "action": "upsert_goal", "data": { "id": "goal_x", "exerciseId": "ex_t1", "metricType": "Max Reps", "targetValue": 15, "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD" } },
    { "action": "delete_goal", "id": "goal_x" },
    { "action": "upsert_equipment", "data": { "id": "eq_x", "name": "Book Backpack", "category": "Load", "weightSpec": "4-18 kg", "status": "Active", "notes": "..." } },
    { "action": "delete_equipment", "id": "eq_old" },
    { "action": "upsert_thread", "data": { "id": "th_rknee", "name": "Right Knee Stiffness", "group": "Recovery/Body", "unit": "1-10", "status": "active", "color": "#F59E0B" } },
    { "action": "delete_thread", "id": "th_old" },
    { "action": "upsert_day_entry", "data": { "id": "de_1", "date": "YYYY-MM-DD", "threadId": "th_rknee", "kind": "thread_log", "value": 4, "text": "...", "pinned": false, "audited": true } },
    { "action": "delete_day_entry", "id": "de_exact_id" },
    { "action": "upsert_coach_prompts", "data": [{ "id": "cp_lower_leg", "label": "Lower Legs", "target": "thread", "threadId": "th_lower_leg", "enabled": true, "options": [{ "label": "Fresh", "value": 1 }, { "label": "Mild", "value": 3 }, { "label": "Sore", "value": 5 }] }] },
    { "action": "upsert_coach_asks", "replaceAll": false, "data": [{ "id": "ask_1", "question": "Quick weigh-in?", "kind": "body", "metricId": "bm_bw", "unit": "kg" }] },
    { "action": "delete_coach_ask", "id": "ask_1" },
    { "action": "upsert_coach_checkpoints", "data": { "nextWeeklyReview": "YYYY-MM-DD", "nextBenchmarkTest": "YYYY-MM-DD", "benchmarkFocus": "...", "nextMonthlyReview": "YYYY-MM-DD", "monthlyFocus": "...", "activeTimers": [] } },
    { "action": "upsert_lifestyle_routine", "data": { "id": "lr_2026_12", "name": "SSC Study + 6 PM Training", "status": "active", "startDate": "2026-12-01", "endDate": "", "trainingWindow": "6:00 PM weekdays + Sat/Sun VB", "blocks": [{ "time": "07:00", "activity": "Wake up & freshen up" }], "notes": "..." } },
    { "action": "delete_lifestyle_routine", "id": "lr_old" },
    { "action": "upsert_match_protocol", "data": { "id": "mp_volleyball", "name": "...", "ruleNote": "...", "preMatchSteps": [], "courtCues": [], "postDecompressionSec": 60, "postDecompressionNote": "..." } },
    { "action": "update_ui_config", "data": { "anchorMode": "card", "accentColor": "#14B8A6" } }
  ]
}`;

  const SAMPLE_TEST_PATCH = {
    schema: 'kineticos-patch-v4',
    summary: 'Sample Test: Prescribes Today\'s Log with 2 exercises & updates Coach Memory',
    ops: [
      {
        action: 'prescribe_day',
        date: new Date().toISOString().slice(0, 10),
        title: 'Coach Plan: Upper Scapular & Cuff Primer',
        directive: 'Keep traps depressed, 3s slow negatives, stop at 2 RIR.',
        clearExistingUncompleted: true,
        exercises: [
          { exerciseId: 'ex_t1', sets: [{ weight: 5, reps: 8, rir: 2 }, { weight: 5, reps: 8, rir: 2 }] },
          { exerciseId: 'ex_f1', sets: [{ bandId: 'band_red', reps: 12 }, { bandId: 'band_red', reps: 12 }] }
        ]
      },
      {
        action: 'upsert_coach_memory',
        data: {
          currentFocus: 'Testing v4 Coach Daily Log Prescription engine',
          nextSessionDirective: 'Complete prescribed Upper Scapular & Cuff Primer today'
        }
      }
    ]
  };

  function fmtTime(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  // Compute 7d & 30d Anatomical Muscle/Tendon Load Map so AI sees full body heatmap telemetry
  function computeAnatomyLoad(allSets, exMap) {
    const d7 = new Date(); d7.setDate(d7.getDate() - 7);
    const d30 = new Date(); d30.setDate(d30.getDate() - 30);
    const iso7 = d7.toISOString().slice(0, 10);
    const iso30 = d30.toISOString().slice(0, 10);

    const load = {};
    for (const s of allSets) {
      if (s.completed === false || s.setType === 'W') continue;
      const ex = exMap[s.exerciseId];
      if (!ex) continue;
      for (const m of (ex.primaryMuscles || [])) {
        load[m] ||= { sets7d: 0, sets30d: 0 };
        if (s.date >= iso7) load[m].sets7d += 1;
        if (s.date >= iso30) load[m].sets30d += 1;
      }
      for (const m of (ex.secondaryMuscles || [])) {
        load[m] ||= { sets7d: 0, sets30d: 0 };
        if (s.date >= iso7) load[m].sets7d += 0.5;
        if (s.date >= iso30) load[m].sets30d += 0.5;
      }
    }
    return load;
  }

  // ==========================================================================
  // CUSTOM DATA EXTRACTION MATRIX (ID-Complete + Heatmap + Coach Memory)
  // ==========================================================================
  async function extractData({ fromDate, toDate, includeSessions = true, includeSets = true, includeBody = true, includeGoals = true }) {
    const db = global.DB.db;
    const [allSets, allSessions, allWorkouts, exercises, categories, routines, bands, bodyMetrics, allBodyLogs, goals, phases, coachMemory, lifestyleRoutines, equipment, threads, allDayEntries] = await Promise.all([
      db.sets.toArray(),
      db.sessions.toArray(),
      db.workouts.toArray(),
      db.exercises.toArray(),
      db.categories.toArray(),
      db.routines.toArray(),
      db.bands.toArray(),
      db.bodyMetrics.toArray(),
      db.bodyLogs.toArray(),
      db.goals.toArray(),
      db.phases.toArray(),
      global.DB.getCoachMemory(),
      global.DB.getLifestyleRoutines ? global.DB.getLifestyleRoutines() : Promise.resolve([]),
      db.equipment.orderBy('sortOrder').toArray(),
      db.threads.orderBy('sortOrder').toArray(),
      db.dayEntries.toArray()
    ]);

    const inRange = (d) => (!fromDate || d >= fromDate) && (!toDate || d <= toDate);
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));
    const bmMap = Object.fromEntries(bodyMetrics.map((m) => [m.id, m]));

    const sets = includeSets ? allSets.filter((s) => inRange(s.date)).sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder) : [];
    const sessions = includeSessions ? allSessions.filter((s) => inRange(s.date)).sort((a, b) => a.date.localeCompare(b.date)) : [];
    const bodyLogs = includeBody ? allBodyLogs.filter((l) => inRange(l.date)).sort((a, b) => a.date.localeCompare(b.date)) : [];

    const sessByDate = {};
    for (const s of sessions) (sessByDate[s.date] ||= []).push(s);

    const grouped = new Map();
    for (const s of sets) {
      if (s.completed === false) continue;
      const key = `${s.date}__${s.exerciseId}`;
      if (!grouped.has(key)) grouped.set(key, { date: s.date, exerciseId: s.exerciseId, sets: [] });
      grouped.get(key).sets.push(s);
    }

    const tableRows = [];
    for (const g of grouped.values()) {
      const exName = exMap[g.exerciseId]?.name || g.exerciseId;
      const daySess = sessByDate[g.date]?.[0];
      const timeWindow = daySess ? `${fmtTime(daySess.startedAt)}–${fmtTime(daySess.endedAt)}` : '—';
      const durMin = daySess?.durationSec ? `${Math.round(daySess.durationSec / 60)}m` : '—';

      const setStrs = g.sets.map((s) => {
        const b = [];
        if (s.side) b.push(s.side);
        if (s.weight != null && s.weight !== '') b.push(`${s.weight}kg`);
        if (s.bandId && bandMap[s.bandId]) b.push(bandMap[s.bandId].name.split(' ')[0]);
        if (s.reps != null && s.reps !== '') b.push(`×${s.reps}`);
        if (s.holdSec) b.push(`${s.holdSec}s`);
        if (s.breaths) b.push(`${s.breaths}br`);
        if (s.distance) b.push(`${s.distance}m`);
        if (s.durationMin) b.push(`${s.durationMin}min`);
        if (s.customVal != null && s.customVal !== '') b.push(`${s.customVal}${exMap[g.exerciseId]?.customUnit || ''}`);
        if (s.rpe != null && s.rpe !== '') b.push(`RPE${s.rpe}`);
        return b.join(' ') || '1';
      });

      const maxLoad = Math.max(0, ...g.sets.map((s) => global.AnalyticsEngine.effectiveWeight(s, bandMap)));
      const rirs = g.sets.map((s) => s.rir).filter((v) => v != null && v !== '');
      const avgRir = rirs.length ? (rirs.reduce((a, b) => a + Number(b), 0) / rirs.length).toFixed(1) : '—';
      const tags = [...new Set(g.sets.flatMap((s) => s.qualityTags || []))].join(', ') || '—';

      tableRows.push({
        date: g.date, sessionTime: timeWindow, duration: durMin,
        exercise: exName, setsCount: g.sets.length, setsDetail: setStrs.join(' | '),
        topLoad: maxLoad > 0 ? `${maxLoad}kg` : '—', avgRir, tags
      });
    }

    const mdLines = [
      `### KineticOS Training Extract (${fromDate || 'Start'} → ${toDate || 'Now'})`,
      '',
      '| Date | Time | Dur | Exercise | Sets | Detail | Top Load | RIR | Tags |',
      '| :--- | :--- | :--- | :--- | :---: | :--- | :--- | :---: | :--- |',
      ...tableRows.map((r) => `| ${r.date} | ${r.sessionTime} | ${r.duration} | ${r.exercise} | ${r.setsCount} | ${r.setsDetail} | ${r.topLoad} | ${r.avgRir} | ${r.tags} |`)
    ];

    if (bodyLogs.length) {
      mdLines.push('', '#### Body & Athletic Measurements', '| Date | Metric | Value |', '| :--- | :--- | :--- |');
      for (const l of bodyLogs) {
        const m = bmMap[l.metricId];
        mdLines.push(`| ${l.date} | ${m ? m.name : l.metricId} | ${l.value} ${m ? m.unit : ''} |`);
      }
    }

    const thMap = Object.fromEntries(threads.map((t) => [t.id, t]));
    const todayISO = global.DB.todayISO();
    const relevantEntries = allDayEntries
      .filter((e) => inRange(e.date) || e.pinned || e.kind === 'raw_dump' || e.date >= todayISO)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (relevantEntries.length) {
      mdLines.push('', '#### Calendar Notes, Events & Linked Threads', '| Date | Thread / Kind | Value | Note |', '| :--- | :--- | :--- | :--- |');
      for (const e of relevantEntries) {
        const th = e.threadId ? thMap[e.threadId] : null;
        const lbl = th ? th.name : (e.kind || 'highlight');
        const valStr = e.value != null && e.value !== '' ? `${e.value}${th?.unit ? ' ' + th.unit : ''}` : '—';
        mdLines.push(`| ${e.date} | ${lbl} | ${valStr} | ${e.text || ''} |`);
      }
    }

    const escCsv = (v) => {
      let s = String(v ?? '');
      if (typeof v === 'string' && /^[=+\-@]/.test(s.trimStart())) s = "'" + s;
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      'Date,Session Time,Duration,Exercise,Sets,Detail,Top Load,Avg RIR,Quality Tags',
      ...tableRows.map((r) => [r.date, r.sessionTime, r.duration, r.exercise, r.setsCount, r.setsDetail, r.topLoad, r.avgRir, r.tags].map(escCsv).join(','))
    ];

    const today = global.DB.todayISO();
    const activePhase = phases.find((p) => p.active) || null;
    const anatomyHeatmap = computeAnatomyLoad(allSets, exMap);

    // Compact full routine snapshot so AI sees every exercise, mode & presetSets inside routines
    const routineSnapshot = routines.map((r) => ({
      id: r.id,
      name: r.name,
      days: (r.days || []).map((d) => ({
        id: d.id,
        name: d.name,
        dayHint: d.dayHint || '',
        items: (d.items || []).map((it) => ({
          exId: it.exerciseId,
          ex: exMap[it.exerciseId]?.name || it.exerciseId,
          mode: it.mode || 'copy_prev',
          ss: it.supersetGroup || undefined,
          presetSets: it.mode === 'predefined' ? (it.presetSets || []) : undefined
        }))
      }))
    }));

    // Upcoming prescribed plans (today & future dates) so AI knows what is already scheduled
    const upcomingPlans = allWorkouts
      .filter((w) => w.date >= today && w.prescription && !w.prescription.completed)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((w) => ({
        date: w.date,
        title: w.prescription.title,
        directive: w.prescription.directive,
        cues: w.exerciseCues || {},
        plannedSets: allSets
          .filter((s) => s.date === w.date && s.completed === false && !s.sessionId)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((s) => ({
            exId: s.exerciseId,
            ex: exMap[s.exerciseId]?.name || s.exerciseId,
            kg: s.weight ?? undefined, reps: s.reps ?? undefined,
            bandId: s.bandId || undefined, hold: s.holdSec ?? undefined,
            rir: s.rir ?? undefined, rpe: s.rpe ?? undefined, custom: s.customVal ?? undefined
          }))
      }));

    const jsonPayload = {
      today,
      range: { from: fromDate || 'all', to: toDate || 'all' },
      coachMemory,
      lifestyleRoutines,
      activePhase: activePhase ? { id: activePhase.id, name: activePhase.name, loadingNote: activePhase.loadingNote } : null,
      upcomingPlans,
      routineSnapshot,
      anatomyHeatmap7d30d: anatomyHeatmap,
      sessions: sessions.map((s) => ({ id: s.id, kind: s.kind || 'workout', date: s.date, name: s.name, start: fmtTime(s.startedAt), end: fmtTime(s.endedAt), min: Math.round((s.durationSec || 0) / 60), rpe: s.rpe, note: s.note })),
      exactSets: sets.map((s) => ({
        id: s.id, date: s.date, exId: s.exerciseId, ex: exMap[s.exerciseId]?.name || s.exerciseId,
        side: s.side || undefined, type: s.setType !== 'N' ? s.setType : undefined,
        kg: s.weight ?? undefined, reps: s.reps ?? undefined, bandId: s.bandId || undefined,
        dist: s.distance ?? undefined, min: s.durationMin ?? undefined, hold: s.holdSec ?? undefined,
        br: s.breaths ?? undefined, custom: s.customVal ?? undefined,
        rir: s.rir ?? undefined, rpe: s.rpe ?? undefined, tags: s.qualityTags?.length ? s.qualityTags : undefined,
        done: s.completed !== false
      })),
      bodyLogs: bodyLogs.map((l) => ({ id: l.id, date: l.date, metricId: l.metricId, metric: bmMap[l.metricId]?.name || l.metricId, value: l.value, unit: bmMap[l.metricId]?.unit || '' })),
      calendarThreads: threads.map((t) => ({ id: t.id, name: t.name, group: t.group, unit: t.unit, status: t.status })),
      dayEntries: relevantEntries.map((e) => ({ id: e.id, date: e.date, threadId: e.threadId || undefined, kind: e.kind, value: e.value ?? undefined, text: e.text, pinned: e.pinned || undefined, audited: e.audited || undefined })),
      goals: includeGoals ? goals : undefined,
      idLookup: {
        categories: categories.map((c) => ({ id: c.id, name: c.name })),
        equipment: equipment.map((q) => ({ id: q.id, name: q.name, cat: q.category, spec: q.weightSpec })),
        bands: bands.map((b) => ({ id: b.id, name: b.name, kg: b.kgEstimate })),
        bodyMetrics: bodyMetrics.map((m) => ({ id: m.id, name: m.name, unit: m.unit })),
        threads: threads.map((t) => ({ id: t.id, name: t.name, unit: t.unit })),
        exercises: exercises.map((e) => ({ id: e.id, name: e.name, cat: e.categoryId, eq: e.equipmentIds || [], mode: e.unilateralMode })),
        routines: routines.map((r) => ({ id: r.id, name: r.name, days: (r.days || []).map((d) => ({ id: d.id, name: d.name })) }))
      }
    };

    const aiPrompt = `KINETICOS COACH HANDOVER & TELEMETRY (${fromDate || 'start'} to ${toDate || 'now'}):\nReview my Coach Rolling Memory, 7d/30d Anatomical Heatmap Load, recent sessions/sets (with exact row IDs), and body/jump progression. Respond with your coaching analysis AND a ready-to-paste \`kineticos-patch-v4\` JSON block (including \`prescribe_day\` for my next workout and \`upsert_coach_memory\` so continuity stays intact).\n\n${PATCH_SCHEMA_DOC}\n\nSTATE & TELEMETRY:\n${JSON.stringify(jsonPayload, null, 2)}`;

    return { tableRows, bodyLogs, dayEntries: relevantEntries, threads, markdown: mdLines.join('\n'), csv: csvLines.join('\n'), aiPrompt, jsonPayload };
  }

  // One-Tap 14-Day Handover Packet for any new chat
  async function buildHandoverPacket(days = 14) {
    const toDate = global.DB.todayISO();
    const d = new Date();
    d.setDate(d.getDate() - days);
    const fromDate = d.toISOString().slice(0, 10);
    const res = await extractData({ fromDate, toDate, includeSessions: true, includeSets: true, includeBody: true, includeGoals: true });
    return res.aiPrompt;
  }

  async function buildAuditBundle(days = 14) {
    return buildHandoverPacket(days);
  }

  async function buildProgramBuilderBundle() {
    return buildHandoverPacket(30);
  }

  async function buildSystemManual() {
    return buildHandoverPacket(14);
  }

  function parsePatchInput(rawText) {
    if (!rawText || !rawText.trim()) throw new Error('Paste a JSON patch first.');
    let cleaned = rawText.trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) cleaned = fenceMatch[1].trim();

    const parsed = JSON.parse(cleaned);
    if (!['kineticos-patch-v1', 'kineticos-patch-v2', 'kineticos-patch-v3', 'kineticos-patch-v4', 'kineticos-patch-v5'].includes(parsed.schema) || !Array.isArray(parsed.ops)) {
      throw new Error('JSON must have "schema": "kineticos-patch-v4" (or v1–v3) and an "ops" array.');
    }
    if (!parsed.ops.length) throw new Error('The "ops" array is empty.');
    return parsed;
  }

  async function previewPatch(patch) {
    const db = global.DB.db;
    const [exList, catList, progList, bmList, bandList, eqList, thList] = await Promise.all([
      db.exercises.toArray(),
      db.categories.toArray(),
      db.routines.toArray(),
      db.bodyMetrics.toArray(),
      db.bands.toArray(),
      db.equipment.toArray(),
      db.threads.toArray()
    ]);

    const knownEx = new Set(exList.map((e) => e.id));
    const knownCat = new Set(catList.map((c) => c.id));
    const knownProg = new Set(progList.map((p) => p.id));
    const knownBm = new Set(bmList.map((m) => m.id));
    const knownBand = new Set(bandList.map((b) => b.id));
    const knownEq = new Set(eqList.map((q) => q.id));
    const knownTh = new Set(thList.map((t) => t.id));

    const labels = {
      prescribe_day: (op) => `Prescribe Daily Log (${op.date || 'Today'}): "${op.title || 'Coach Plan'}" (${(op.exercises || []).length} exercises)`,
      upsert_coach_memory: () => `Update Coach Rolling Memory`,
      upsert_routine_day: (op) => `Upsert Routine Day: "${op.day?.name || op.day?.id}" in ${op.programId}`,
      delete_routine_day: (op) => `Delete Routine Day: ${op.dayId} from ${op.programId}`,
      update_routine_item: (op) => `Update Routine Item: ${op.exerciseId} in ${op.dayId}`,
      upsert_category: (op) => `Category: ${op.data?.name || op.data?.id}`,
      delete_category: (op) => `Delete Category: ${op.id}`,
      upsert_exercise: (op) => `Exercise: ${op.data?.name || op.data?.id}`,
      delete_exercise: (op) => `Delete Exercise: ${op.id}`,
      upsert_routine: (op) => `Routine: ${op.data?.name || op.data?.id}`,
      delete_routine: (op) => `Delete Routine: ${op.id}`,
      log_sets: (op) => `Log ${op.sets?.length || 0} Sets on ${op.date || 'Today'}`,
      update_set: (op) => `Update Set: ${op.id}`,
      delete_set: (op) => `Delete Set: ${op.id}`,
      delete_sets_by_filter: (op) => `Clear Sets on ${op.date} ${op.exerciseId ? `for ${op.exerciseId}` : '(all)'}`,
      upsert_workout_session: (op) => `Session: ${op.data?.name || op.data?.date}`,
      delete_workout_session: (op) => `Delete Session: ${op.id}`,
      delete_workout_day: (op) => `Clear Workout Day: ${op.date}`,
      assign_anatomy: (op) => `Map Anatomy for ${op.exerciseId}`,
      upsert_phase: (op) => `Phase: ${op.data?.name || op.data?.id}`,
      delete_phase: (op) => `Delete Phase: ${op.id}`,
      upsert_band: (op) => `Band: ${op.data?.name || op.data?.id}`,
      delete_band: (op) => `Delete Band: ${op.id}`,
      upsert_quality_tag: (op) => `Quality Tag: ${op.data?.label || op.data?.id}`,
      delete_quality_tag: (op) => `Delete Quality Tag: ${op.id}`,
      upsert_body_metric: (op) => `Body Metric: ${op.data?.name || op.data?.id}`,
      delete_body_metric: (op) => `Delete Body Metric: ${op.id}`,
      log_body_entry: (op) => `Body Entry: ${op.data?.metricId} = ${op.data?.value} (${op.data?.date})`,
      delete_body_log: (op) => `Delete Body Entry: ${op.id}`,
      upsert_goal: (op) => `Goal: ${op.data?.metricType} → ${op.data?.targetValue}`,
      delete_goal: (op) => `Delete Goal: ${op.id}`,
      upsert_equipment: (op) => `Equipment: ${op.data?.name || op.data?.id}`,
      delete_equipment: (op) => `Delete Equipment: ${op.id}`,
      upsert_thread: (op) => `Calendar Thread: ${op.data?.name || op.data?.id}`,
      delete_thread: (op) => `Delete Thread: ${op.id}`,
      upsert_day_entry: (op) => `Calendar Entry (${op.data?.date || 'Today'}): ${(op.data?.text || '').slice(0, 40)}`,
      delete_day_entry: (op) => `Delete Calendar Entry: ${op.id}`,
      upsert_coach_prompts: (op) => `Update Finish-Modal Quick Pulse Prompts (${(op.data || []).length})`,
      upsert_coach_asks: (op) => `Push Coach Asks (${(op.data || []).length})`,
      delete_coach_ask: (op) => `Dismiss Coach Ask: ${op.id}`,
      upsert_coach_checkpoints: () => `Update Coach Checkpoints Schedule`,
      upsert_lifestyle_routine: (op) => `Lifestyle Routine (${op.data?.status || 'active'}): ${op.data?.name || op.data?.id}`,
      delete_lifestyle_routine: (op) => `Delete Lifestyle Routine: ${op.id}`,
      upsert_match_protocol: (op) => `Match Protocol: ${op.data?.name || op.data?.id}`,
      delete_snapshot: (op) => `Delete Snapshot: ${op.id}`,
      clear_snapshots: () => `Clear All Safety Snapshots`,
      update_ui_config: (op) => `UI Config Update (${Object.keys(op.data || {}).join(', ')})`
    };

    const results = [];
    for (let idx = 0; idx < patch.ops.length; idx++) {
      const op = patch.ops[idx];
      const warnings = [];

      // Track newly created IDs earlier in the same patch
      if (op.action === 'upsert_category' && op.data?.id) knownCat.add(op.data.id);
      if (op.action === 'upsert_exercise' && op.data?.id) {
        knownEx.add(op.data.id);
        if (op.data.categoryId && !knownCat.has(op.data.categoryId)) warnings.push(`Unknown categoryId: ${op.data.categoryId}`);
      }
      if (op.action === 'upsert_routine' && op.data?.id) knownProg.add(op.data.id);
      if (op.action === 'upsert_body_metric' && op.data?.id) knownBm.add(op.data.id);
      if (op.action === 'upsert_band' && op.data?.id) knownBand.add(op.data.id);
      if (op.action === 'upsert_equipment' && op.data?.id) knownEq.add(op.data.id);
      if (op.action === 'upsert_thread' && op.data?.id) knownTh.add(op.data.id);
      if (op.action === 'upsert_exercise' && Array.isArray(op.data?.equipmentIds)) {
        for (const eqId of op.data.equipmentIds) {
          if (!knownEq.has(eqId)) warnings.push(`Unknown equipmentId: ${eqId}`);
        }
      }
      if (op.action === 'upsert_day_entry' && op.data?.threadId && !knownTh.has(op.data.threadId)) {
        warnings.push(`Unknown threadId: ${op.data.threadId}`);
      }

      if (op.action === 'prescribe_day') {
        for (const item of (op.exercises || [])) {
          if (item.exerciseId && !knownEx.has(item.exerciseId)) warnings.push(`Unknown exerciseId: ${item.exerciseId}`);
          for (const s of (item.sets || [])) {
            if (s.bandId && !knownBand.has(s.bandId)) warnings.push(`Unknown bandId: ${s.bandId}`);
          }
        }
      } else if (op.action === 'log_sets') {
        for (const s of (op.sets || [])) {
          if (s.exerciseId && !knownEx.has(s.exerciseId)) warnings.push(`Unknown exerciseId: ${s.exerciseId}`);
          if (s.bandId && !knownBand.has(s.bandId)) warnings.push(`Unknown bandId: ${s.bandId}`);
        }
      } else if (op.action === 'log_body_entry' && op.data?.metricId && !knownBm.has(op.data.metricId)) {
        warnings.push(`Unknown metricId: ${op.data.metricId}`);
      } else if (['upsert_routine_day', 'delete_routine_day', 'update_routine_item'].includes(op.action)) {
        if (op.programId && !knownProg.has(op.programId)) warnings.push(`Unknown programId: ${op.programId}`);
        if (op.exerciseId && !knownEx.has(op.exerciseId)) warnings.push(`Unknown exerciseId: ${op.exerciseId}`);
      }

      const fn = labels[op.action];
      const isDelete = op.action.startsWith('delete_') || op.action === 'clear_snapshots';
      results.push({
        index: idx,
        action: op.action,
        isDelete,
        valid: Boolean(fn),
        warnings,
        description: fn ? fn(op) : `Unknown action: ${op.action}`
      });
    }
    return results;
  }

  async function applyPatch(patch) {
    const db = global.DB.db;
    const diff = await previewPatch(patch);
    const invalidOps = diff.filter((d) => !d.valid);
    if (invalidOps.length) {
      throw new Error(`Patch aborted: unknown action(s): ${invalidOps.map((d) => d.action).join(', ')}`);
    }
    for (const op of patch.ops) {
      if (op.action === 'log_body_entry' && (op.data?.value === undefined || op.data?.value === '' || isNaN(Number(op.data.value)))) {
        throw new Error(`Patch aborted: invalid numeric value for log_body_entry (${op.data?.metricId || 'unknown'}).`);
      }
    }

    const snap = await global.DB.saveSnapshot(`Pre-AI Patch: ${patch.summary || 'Update'}`);
    if (global.DB.setBatchMode) global.DB.setBatchMode(true);

    let appliedCount = 0;
    try {
      for (const op of patch.ops) {
      switch (op.action) {
        case 'prescribe_day': {
          const date = op.date || global.DB.todayISO();
          const curW = (await db.workouts.get(date)) || { date, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, exerciseOrder: [], supersets: {} };
          if (op.clearExistingUncompleted !== false) {
            const allDaySets = await db.sets.where('date').equals(date).toArray();
            const oldUncomp = allDaySets.filter((s) => !s.completed && !s.sessionId);
            if (oldUncomp.length) await db.sets.bulkDelete(oldUncomp.map((s) => s.id));
            // Preserve exerciseOrder for already-completed/session-locked sets on this date
            const keptIds = new Set(allDaySets.filter((s) => s.completed || s.sessionId).map((s) => s.exerciseId));
            curW.exerciseOrder = (curW.exerciseOrder || []).filter((id) => keptIds.has(id));
          }
          curW.prescription = {
            title: op.title || 'Coach Prescribed Plan',
            directive: op.directive || '',
            prescribedAt: Date.now(),
            completed: false
          };
          curW.exerciseCues = curW.exerciseCues || {};
          if (op.supersets) curW.supersets = { ...(curW.supersets || {}), ...op.supersets };

          let sortIdx = (await db.sets.where('date').equals(date).toArray()).length;
          for (const item of (op.exercises || [])) {
            if (!item.exerciseId) continue;
            if (item.cue) curW.exerciseCues[item.exerciseId] = item.cue;
            if (!curW.exerciseOrder.includes(item.exerciseId)) curW.exerciseOrder.push(item.exerciseId);
            const setList = Array.isArray(item.sets) && item.sets.length ? item.sets : [{}];
            for (const s of setList) {
              sortIdx++;
              await db.sets.put({
                id: global.DB.uid('set'),
                date,
                exerciseId: item.exerciseId,
                sortOrder: sortIdx,
                setType: s.setType || 'N',
                side: s.side || null,
                weight: s.weight ?? null,
                reps: s.reps ?? null,
                bandId: s.bandId || null,
                distance: s.distance ?? null,
                timeSec: s.timeSec ?? null,
                durationMin: s.durationMin ?? null,
                holdSec: s.holdSec ?? null,
                breaths: s.breaths ?? null,
                rir: s.rir ?? null,
                rpe: s.rpe ?? null,
                customVal: s.customVal ?? null,
                qualityTags: s.qualityTags || [],
                comment: s.comment || '',
                completed: false
              });
            }
          }
          await db.workouts.put(curW);
          appliedCount++;
          break;
        }
        case 'upsert_coach_memory':
          if (op.data) { await global.DB.saveCoachMemory(op.data); appliedCount++; }
          break;
        case 'upsert_routine_day': {
          if (op.programId && op.day?.id) {
            const prog = await db.routines.get(op.programId);
            if (prog) {
              prog.days = prog.days || [];
              const idx = prog.days.findIndex((d) => d.id === op.day.id);
              if (idx >= 0) prog.days[idx] = { ...prog.days[idx], ...op.day };
              else prog.days.push(op.day);
              await db.routines.put(prog);
              appliedCount++;
            }
          }
          break;
        }
        case 'delete_routine_day': {
          if (op.programId && op.dayId) {
            const prog = await db.routines.get(op.programId);
            if (prog && Array.isArray(prog.days)) {
              prog.days = prog.days.filter((d) => d.id !== op.dayId);
              await db.routines.put(prog);
              appliedCount++;
            }
          }
          break;
        }
        case 'update_routine_item': {
          if (op.programId && op.dayId && op.exerciseId && op.data) {
            const prog = await db.routines.get(op.programId);
            const day = prog?.days?.find((d) => d.id === op.dayId);
            if (day) {
              day.items = day.items || [];
              const idx = day.items.findIndex((it) => it.exerciseId === op.exerciseId);
              if (idx >= 0) day.items[idx] = { ...day.items[idx], ...op.data };
              else day.items.push({ exerciseId: op.exerciseId, mode: 'predefined', supersetGroup: null, presetSets: [], ...op.data });
              await db.routines.put(prog);
              appliedCount++;
            }
          }
          break;
        }
        case 'upsert_category': if (op.data?.id) { await db.categories.put(op.data); appliedCount++; } break;
        case 'delete_category': if (op.id) { await db.categories.delete(op.id); appliedCount++; } break;
        case 'upsert_exercise':
          if (op.data?.id) {
            const existing = await db.exercises.get(op.data.id);
            const merged = {
              isFavorite: false, weightIncrement: 2.5, defaultRestSec: 60,
              unilateralMode: 'bilateral', customUnit: 'cm', primaryMuscles: [], secondaryMuscles: [],
              tracking: { weight: true, reps: true }, dossier: {}, media: null,
              ...(existing || {}),
              ...op.data,
              tracking: { ...(existing?.tracking || {}), ...(op.data.tracking || {}) },
              dossier: { ...(existing?.dossier || {}), ...(op.data.dossier || {}) },
              media: op.data.media !== undefined ? op.data.media : (existing?.media ?? null)
            };
            await db.exercises.put(merged);
            appliedCount++;
          }
          break;
        case 'delete_exercise': if (op.id) { await global.DB.deleteExerciseClean(op.id); appliedCount++; } break;
        case 'upsert_routine':
          if (op.data?.id) {
            const rt = Array.isArray(op.data.days) ? op.data : {
              id: op.data.id, name: op.data.name, sortOrder: op.data.sortOrder || 99,
              days: [{ id: global.DB.uid('day'), name: op.data.name, dayHint: op.data.dayHint || '', sortOrder: 1, items: op.data.items || [] }]
            };
            await db.routines.put(rt);
            appliedCount++;
          }
          break;
        case 'delete_routine': if (op.id) { await db.routines.delete(op.id); appliedCount++; } break;
        case 'log_sets': {
          const date = op.date || global.DB.todayISO();
          const curW = (await db.workouts.get(date)) || { date, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, exerciseOrder: [], supersets: {} };
          let count = (await db.sets.where('date').equals(date).toArray()).length;
          for (const s of (op.sets || [])) {
            if (!s.exerciseId) continue;
            count++;
            if (!curW.exerciseOrder.includes(s.exerciseId)) curW.exerciseOrder.push(s.exerciseId);
            await db.sets.put({ id: s.id || global.DB.uid('set'), date, sortOrder: count, setType: s.setType || 'N', completed: s.completed !== false, qualityTags: s.qualityTags || [], ...s });
            appliedCount++;
          }
          await db.workouts.put(curW);
          break;
        }
        case 'update_set': if (op.id && op.data) { await db.sets.update(op.id, op.data); appliedCount++; } break;
        case 'delete_set': if (op.id) { await db.sets.delete(op.id); appliedCount++; } break;
        case 'delete_sets_by_filter': {
          if (op.date) {
            const ds = (await db.sets.where('date').equals(op.date).toArray()).filter((s) => !op.exerciseId || s.exerciseId === op.exerciseId);
            if (ds.length) await db.sets.bulkDelete(ds.map((x) => x.id));
            appliedCount++;
          }
          break;
        }
        case 'upsert_workout_session': if (op.data?.id) { await db.sessions.put(op.data); appliedCount++; } break;
        case 'delete_workout_session': if (op.id) { await db.sessions.delete(op.id); appliedCount++; } break;
        case 'delete_workout_day':
          if (op.date) {
            const ds = await db.sets.where('date').equals(op.date).toArray();
            await db.sets.bulkDelete(ds.map((x) => x.id));
            const ss = await db.sessions.where('date').equals(op.date).toArray();
            await db.sessions.bulkDelete(ss.map((x) => x.id));
            await db.workouts.delete(op.date);
            appliedCount++;
          }
          break;
        case 'assign_anatomy':
          if (op.exerciseId) {
            const ex = await db.exercises.get(op.exerciseId);
            if (ex) {
              if (Array.isArray(op.primaryMuscles)) ex.primaryMuscles = op.primaryMuscles;
              if (Array.isArray(op.secondaryMuscles)) ex.secondaryMuscles = op.secondaryMuscles;
              await db.exercises.put(ex);
              appliedCount++;
            }
          }
          break;
        case 'upsert_phase': if (op.data?.id) { await db.phases.put(op.data); appliedCount++; } break;
        case 'delete_phase': if (op.id) { await db.phases.delete(op.id); appliedCount++; } break;
        case 'upsert_band': if (op.data?.id) { await db.bands.put(op.data); appliedCount++; } break;
        case 'delete_band': if (op.id) { await db.bands.delete(op.id); appliedCount++; } break;
        case 'upsert_quality_tag': if (op.data?.id) { await db.qualityTags.put(op.data); appliedCount++; } break;
        case 'delete_quality_tag': if (op.id) { await db.qualityTags.delete(op.id); appliedCount++; } break;
        case 'upsert_body_metric': if (op.data?.id) { await db.bodyMetrics.put(op.data); appliedCount++; } break;
        case 'delete_body_metric': if (op.id) { await db.bodyMetrics.delete(op.id); appliedCount++; } break;
        case 'log_body_entry':
          if (op.data?.metricId && op.data?.value !== undefined) {
            await global.DB.upsertBodyLog(op.data.metricId, op.data.date || global.DB.todayISO(), op.data.value, op.data.id || null);
            appliedCount++;
          }
          break;
        case 'delete_body_log': if (op.id) { await db.bodyLogs.delete(op.id); appliedCount++; } break;
        case 'upsert_goal': if (op.data?.id) { await db.goals.put(op.data); appliedCount++; } break;
        case 'delete_goal': if (op.id) { await db.goals.delete(op.id); appliedCount++; } break;
        case 'upsert_equipment':
          if (op.data?.id) {
            const exEq = await db.equipment.get(op.data.id);
            await db.equipment.put({ category: 'Gear', weightSpec: '', status: 'Active', notes: '', sortOrder: 99, ...(exEq || {}), ...op.data });
            appliedCount++;
          }
          break;
        case 'delete_equipment': if (op.id) { await global.DB.deleteEquipmentClean(op.id); appliedCount++; } break;
        case 'upsert_thread':
          if (op.data?.id) {
            const exTh = await db.threads.get(op.data.id);
            await db.threads.put({ group: 'Recovery/Body', unit: '', status: 'active', color: '#A855F7', sortOrder: 99, ...(exTh || {}), ...op.data });
            appliedCount++;
          }
          break;
        case 'delete_thread': if (op.id) { await global.DB.deleteThreadClean(op.id); appliedCount++; } break;
        case 'upsert_day_entry':
          if (op.data?.date) {
            const id = op.data.id || global.DB.uid('de');
            const exDe = op.data.id ? await db.dayEntries.get(op.data.id) : null;
            await db.dayEntries.put({
              id, date: op.data.date, threadId: null, kind: 'highlight', value: null,
              text: '', pinned: false, audited: true, createdAt: exDe?.createdAt || Date.now(),
              ...(exDe || {}), ...op.data, id
            });
            appliedCount++;
          }
          break;
        case 'delete_day_entry': if (op.id) { await db.dayEntries.delete(op.id); appliedCount++; } break;
        case 'upsert_coach_prompts':
          if (Array.isArray(op.data)) { await global.DB.saveCoachPrompts(op.data); appliedCount++; }
          break;
        case 'upsert_coach_asks':
          if (Array.isArray(op.data)) {
            const curAsks = op.replaceAll ? [] : (await global.DB.getCoachAsks());
            const map = new Map(curAsks.map((a) => [a.id, a]));
            for (const a of op.data) {
              const id = a.id || global.DB.uid('ask');
              map.set(id, { createdAt: Date.now(), ...a, id });
            }
            await global.DB.saveCoachAsks([...map.values()]);
            appliedCount++;
          }
          break;
        case 'delete_coach_ask':
          if (op.id) {
            const curAsks = await global.DB.getCoachAsks();
            await global.DB.saveCoachAsks(curAsks.filter((a) => a.id !== op.id));
            appliedCount++;
          }
          break;
        case 'upsert_coach_checkpoints':
          if (op.data) { await global.DB.saveCoachCheckpoints(op.data); appliedCount++; }
          break;
        case 'upsert_lifestyle_routine':
          if (op.data?.name) { await global.DB.upsertLifestyleRoutine(op.data); appliedCount++; }
          break;
        case 'delete_lifestyle_routine':
          if (op.id) { await global.DB.deleteLifestyleRoutine(op.id); appliedCount++; }
          break;
        case 'upsert_match_protocol': if (op.data?.id) { await db.matchProtocols.put(op.data); appliedCount++; } break;
        case 'delete_snapshot': if (op.id) { await db.snapshots.delete(op.id); appliedCount++; } break;
        case 'clear_snapshots': await db.snapshots.clear(); appliedCount++; break;
        case 'update_ui_config': if (op.data) { await global.DB.saveUIConfig(op.data); appliedCount++; } break;
      }
      }
    } catch (err) {
      // Atomic rollback to pre-patch safety snapshot so DB is never left half-mutated
      try {
        await global.DB.importAllJSON(snap.data, false);
      } catch (rbErr) {
        console.error('[AIBridge] Rollback failed:', rbErr);
      }
      throw new Error(`Patch failed & rolled back cleanly: ${err.message}`);
    } finally {
      if (global.DB.setBatchMode) global.DB.setBatchMode(false);
    }

    await global.DB.touchModified();
    return { appliedCount, snapshotId: snap.id };
  }


  function openPrintableReport(ext, fromDate, toDate) {
    const escH = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const thMap = Object.fromEntries((ext.threads || []).map((t) => [t.id, t]));
    const win = window.open('', '_blank');
    if (!win) throw new Error('Pop-up blocked. Allow pop-ups to print/save PDF.');

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>KineticOS Report (${escH(fromDate)} to ${escH(toDate)})</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0F172A; padding: 24px; max-width: 960px; margin: 0 auto; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .sub { color: #475569; font-size: 13px; margin-bottom: 18px; }
  h2 { font-size: 15px; margin: 22px 0 8px; border-bottom: 2px solid #14B8A6; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
  th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
  th { background: #F1F5F9; font-weight: 700; }
  .print-btn { background: #14B8A6; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 600; cursor: pointer; margin-bottom: 14px; }
  @media print { .print-btn { display: none; } body { padding: 0; } }
</style></head><body>
  <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  <h1>KineticOS Training & Context Report</h1>
  <div class="sub">Range: ${escH(fromDate || 'Start')} → ${escH(toDate || 'Now')} · Generated ${new Date().toLocaleString()}</div>

  <h2>1. Completed Workouts (${ext.tableRows.length} exercise logs)</h2>
  <table><thead><tr><th>Date</th><th>Time</th><th>Dur</th><th>Exercise</th><th>Sets</th><th>Detail</th><th>Top</th><th>RIR</th><th>Tags</th></tr></thead>
  <tbody>${ext.tableRows.length ? ext.tableRows.map((r) => `<tr><td>${escH(r.date)}</td><td>${escH(r.sessionTime)}</td><td>${escH(r.duration)}</td><td>${escH(r.exercise)}</td><td>${r.setsCount}</td><td>${escH(r.setsDetail)}</td><td>${escH(r.topLoad)}</td><td>${escH(r.avgRir)}</td><td>${escH(r.tags)}</td></tr>`).join('') : '<tr><td colspan="9">No workout sets in range.</td></tr>'}</tbody></table>

  <h2>2. Calendar Highlights, Events & Linked Threads (${(ext.dayEntries || []).length})</h2>
  <table><thead><tr><th>Date</th><th>Thread / Kind</th><th>Value</th><th>Note</th></tr></thead>
  <tbody>${(ext.dayEntries || []).length ? ext.dayEntries.map((e) => {
    const th = e.threadId ? thMap[e.threadId] : null;
    return `<tr><td>${escH(e.date)}</td><td>${escH(th ? th.name : (e.kind || 'highlight'))}</td><td>${e.value != null ? escH(e.value + (th?.unit ? ' ' + th.unit : '')) : '—'}</td><td>${escH(e.text)}</td></tr>`;
  }).join('') : '<tr><td colspan="4">No calendar notes in range.</td></tr>'}</tbody></table>

  <h2>3. Body & Athletic Measurements (${(ext.bodyLogs || []).length})</h2>
  <table><thead><tr><th>Date</th><th>Metric</th><th>Value</th></tr></thead>
  <tbody>${(ext.bodyLogs || []).length ? ext.jsonPayload.bodyLogs.map((l) => `<tr><td>${escH(l.date)}</td><td>${escH(l.metric)}</td><td>${escH(l.value)} ${escH(l.unit)}</td></tr>`).join('') : '<tr><td colspan="3">No body entries in range.</td></tr>'}</tbody></table>
</body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  global.AIBridge = {
    PATCH_SCHEMA_DOC,
    SAMPLE_TEST_PATCH,
    extractData,
    buildHandoverPacket,
    buildAuditBundle,
    buildProgramBuilderBundle,
    buildSystemManual,
    parsePatchInput,
    previewPatch,
    applyPatch,
    openPrintableReport
  };
})(window);
