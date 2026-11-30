/* ==========================================================================
   KineticOS — Zero-API Bi-Directional AI Bridge (APP_PATCH v3 + Data Extractor)
   100% Database Command Parity + Custom Date/Scope Extraction Table & JSON
   ========================================================================== */

(function (global) {
  'use strict';

  const PATCH_SCHEMA_DOC = `Return ONLY a valid JSON block matching KineticOS APP_PATCH v3:
{
  "schema": "kineticos-patch-v3",
  "summary": "Short description of changes",
  "ops": [
    { "action": "upsert_category", "data": { "id": "cat_x", "name": "...", "color": "#14B8A6", "sortOrder": 8 } },
    { "action": "delete_category", "id": "cat_x" },
    { "action": "upsert_exercise", "data": { "id": "ex_new", "name": "...", "categoryId": "cat_upper", "defaultRestSec": 60, "unilateralMode": "bilateral", "tracking": { "weight": true, "reps": true, "band": false, "distance": false, "time": false, "hold": false, "breaths": false, "rir": true }, "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["lower_trap"], "dossier": { "target": "3x10", "setup": "...", "execution": "...", "why": "...", "whyNot": "...", "mistake": "..." } } },
    { "action": "delete_exercise", "id": "ex_old" },
    { "action": "upsert_routine", "data": { "id": "prog_x", "name": "Upper/Lower Split", "sortOrder": 2, "days": [{ "id": "day_1", "name": "Upper A", "dayHint": "Mon", "sortOrder": 1, "items": [{ "exerciseId": "ex_t1", "mode": "predefined", "supersetGroup": null, "presetSets": [{ "weight": 5, "reps": 8, "rir": 2 }] }] }] } },
    { "action": "delete_routine", "id": "prog_old" },
    { "action": "log_sets", "date": "2026-11-30", "sets": [{ "exerciseId": "ex_t1", "weight": 5, "reps": 8, "rir": 2, "setType": "N", "qualityTags": ["Clean"] }] },
    { "action": "update_set", "id": "set_id", "data": { "weight": 7.5, "reps": 8, "rir": 2 } },
    { "action": "delete_set", "id": "set_id" },
    { "action": "upsert_workout_session", "data": { "id": "sess_x", "date": "2026-11-30", "name": "Upper Strength", "startedAt": 1796045400000, "endedAt": 1796049000000, "durationSec": 3600, "rpe": 8, "note": "Strong session" } },
    { "action": "delete_workout_session", "id": "sess_x" },
    { "action": "delete_workout_day", "date": "2026-11-30" },
    { "action": "assign_anatomy", "exerciseId": "ex_t5", "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["deltoid_post"] },
    { "action": "upsert_phase", "data": { "id": "ph_1", "name": "...", "months": "...", "active": true, "objective": "...", "loadingNote": "...", "milestones": [{ "id": "ms_1", "label": "...", "done": false }] } },
    { "action": "delete_phase", "id": "ph_old" },
    { "action": "upsert_band", "data": { "id": "band_x", "name": "...", "kgEstimate": 20, "color": "#38BDF8", "sortOrder": 6 } },
    { "action": "delete_band", "id": "band_x" },
    { "action": "upsert_quality_tag", "data": { "id": "qt_x", "label": "...", "tone": "amber", "sortOrder": 8 } },
    { "action": "delete_quality_tag", "id": "qt_x" },
    { "action": "upsert_body_metric", "data": { "id": "bm_x", "name": "Right Biceps", "unit": "cm", "group": "Measurements", "goalDirection": "increase", "goalValue": 38, "sortOrder": 9 } },
    { "action": "delete_body_metric", "id": "bm_old" },
    { "action": "log_body_entry", "data": { "metricId": "bm_bw", "date": "2026-11-30", "value": 72.5 } },
    { "action": "delete_body_log", "id": "bl_id" },
    { "action": "upsert_goal", "data": { "id": "goal_x", "exerciseId": "ex_t1", "metricType": "Max Reps", "targetValue": 15, "startDate": "2026-11-30", "endDate": "2027-02-01" } },
    { "action": "delete_goal", "id": "goal_x" },
    { "action": "upsert_match_protocol", "data": { "id": "mp_volleyball", "name": "...", "ruleNote": "...", "preMatchSteps": [], "courtCues": [], "postDecompressionSec": 60, "postDecompressionNote": "..." } },
    { "action": "delete_snapshot", "id": "snap_id" },
    { "action": "clear_snapshots" },
    { "action": "update_ui_config", "data": { "anchorMode": "card", "accentColor": "#14B8A6" } }
  ]
}`;

  const SAMPLE_TEST_PATCH = {
    schema: 'kineticos-patch-v3',
    summary: 'Sample Test: Adds a Push/Pull Mini Routine & logs Bodyweight',
    ops: [
      {
        action: 'upsert_routine',
        data: {
          id: 'prog_sample_mini',
          name: 'Quick Express Split (Sample)',
          sortOrder: 5,
          days: [
            {
              id: 'day_sample_upper',
              name: 'Express Upper',
              dayHint: 'Any',
              sortOrder: 1,
              items: [
                { exerciseId: 'ex_t1', mode: 'predefined', supersetGroup: null, presetSets: [{ weight: 5, reps: 8, rir: 2 }, { weight: 5, reps: 8, rir: 2 }] },
                { exerciseId: 'ex_t2', mode: 'copy_prev', supersetGroup: null, presetSets: [] }
              ]
            }
          ]
        }
      },
      {
        action: 'log_body_entry',
        data: { metricId: 'bm_bw', date: new Date().toISOString().slice(0, 10), value: 72.0 }
      }
    ]
  };

  function fmtTime(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  // ==========================================================================
  // CUSTOM DATA EXTRACTION MATRIX (Table Rows + Markdown + CSV + Compact AI JSON)
  // ==========================================================================
  async function extractData({ fromDate, toDate, includeSessions = true, includeSets = true, includeBody = true, includeGoals = false }) {
    const db = global.DB.db;
    const [allSets, allSessions, exercises, bands, bodyMetrics, allBodyLogs, goals, phases] = await Promise.all([
      db.sets.toArray(),
      db.sessions.toArray(),
      db.exercises.toArray(),
      db.bands.toArray(),
      db.bodyMetrics.toArray(),
      db.bodyLogs.toArray(),
      db.goals.toArray(),
      db.phases.toArray()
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

    // Build structured table rows (grouped by Date + Exercise)
    const grouped = new Map();
    for (const s of sets) {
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
        date: g.date,
        sessionTime: timeWindow,
        duration: durMin,
        exercise: exName,
        setsCount: g.sets.length,
        setsDetail: setStrs.join(' | '),
        topLoad: maxLoad > 0 ? `${maxLoad}kg` : '—',
        avgRir,
        tags
      });
    }

    // Markdown Table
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

    // CSV
    const escCsv = (v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      'Date,Session Time,Duration,Exercise,Sets,Detail,Top Load,Avg RIR,Quality Tags',
      ...tableRows.map((r) => [r.date, r.sessionTime, r.duration, r.exercise, r.setsCount, r.setsDetail, r.topLoad, r.avgRir, r.tags].map(escCsv).join(','))
    ];

    // Compact AI JSON Prompt
    const activePhase = phases.find((p) => p.active) || null;
    const jsonPayload = {
      range: { from: fromDate || 'all', to: toDate || 'all' },
      activePhase: activePhase ? { name: activePhase.name, loadingNote: activePhase.loadingNote } : null,
      sessions: sessions.map((s) => ({ date: s.date, name: s.name, start: fmtTime(s.startedAt), end: fmtTime(s.endedAt), min: Math.round((s.durationSec || 0) / 60), rpe: s.rpe, note: s.note })),
      workoutTable: tableRows,
      bodyLogs: bodyLogs.map((l) => ({ date: l.date, metric: bmMap[l.metricId]?.name || l.metricId, value: l.value, unit: bmMap[l.metricId]?.unit || '' })),
      goals: includeGoals ? goals.map((g) => ({ ex: exMap[g.exerciseId]?.name || g.exerciseId, metric: g.metricType, target: g.targetValue, end: g.endDate })) : undefined
    };

    const aiPrompt = `Analyze my KineticOS training extract (${fromDate || 'start'} to ${toDate || 'now'}). Identify progression, volume/recovery balance, unilateral symmetry, form flags, and suggest concrete next steps. If you recommend database changes, output a KineticOS APP_PATCH v3 JSON block.\n\n${PATCH_SCHEMA_DOC}\n\nEXTRACT:\n${JSON.stringify(jsonPayload, null, 2)}`;

    return { tableRows, bodyLogs, markdown: mdLines.join('\n'), csv: csvLines.join('\n'), aiPrompt, jsonPayload };
  }

  async function buildAuditBundle(days = 14) {
    const toDate = global.DB.todayISO();
    const d = new Date();
    d.setDate(d.getDate() - days);
    const fromDate = d.toISOString().slice(0, 10);
    const res = await extractData({ fromDate, toDate, includeSessions: true, includeSets: true, includeBody: true, includeGoals: true });
    return res.aiPrompt;
  }

  async function buildProgramBuilderBundle() {
    const [categories, exercises, routines, bands, phases, bodyMetrics] = await Promise.all([
      global.DB.db.categories.toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.routines.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.phases.toArray(),
      global.DB.db.bodyMetrics.toArray()
    ]);

    const summary = {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      bands: bands.map((b) => ({ id: b.id, name: b.name, kgEstimate: b.kgEstimate })),
      bodyMetrics: bodyMetrics.map((m) => ({ id: m.id, name: m.name, unit: m.unit })),
      exercises: exercises.map((e) => ({ id: e.id, name: e.name, categoryId: e.categoryId, primaryMuscles: e.primaryMuscles })),
      routines,
      phases: phases.map((p) => ({ id: p.id, name: p.name, active: p.active })),
      validAnatomicalIds: global.AnatomyAtlas ? global.AnatomyAtlas.STRUCTURES.map((s) => s.id) : []
    };

    return `I want to update my KineticOS workout database. Below is my current library, 2-level routines, bands, metrics, and valid anatomical atlas IDs. Based on my next instruction, generate a KineticOS APP_PATCH v3 JSON block.\n\n${PATCH_SCHEMA_DOC}\n\nCURRENT DATABASE STATE:\n${JSON.stringify(summary, null, 2)}`;
  }

  function parsePatchInput(rawText) {
    if (!rawText || !rawText.trim()) throw new Error('Paste a JSON patch first.');
    let cleaned = rawText.trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) cleaned = fenceMatch[1].trim();

    const parsed = JSON.parse(cleaned);
    if (!['kineticos-patch-v1', 'kineticos-patch-v2', 'kineticos-patch-v3'].includes(parsed.schema) || !Array.isArray(parsed.ops)) {
      throw new Error('JSON must have "schema": "kineticos-patch-v3" (or v1/v2) and an "ops" array.');
    }
    if (!parsed.ops.length) throw new Error('The "ops" array is empty.');
    return parsed;
  }

  function previewPatch(patch) {
    const labels = {
      upsert_category: (op) => `Category: ${op.data?.name || op.data?.id}`,
      delete_category: (op) => `Delete Category: ${op.id}`,
      upsert_exercise: (op) => `Exercise: ${op.data?.name || op.data?.id}`,
      delete_exercise: (op) => `Delete Exercise: ${op.id}`,
      upsert_routine: (op) => `Routine: ${op.data?.name || op.data?.id} (${op.data?.days ? op.data.days.length + ' days' : (op.data?.items?.length || 0) + ' drills'})`,
      delete_routine: (op) => `Delete Routine: ${op.id}`,
      log_sets: (op) => `Log ${op.sets?.length || 0} Sets on ${op.date || 'Today'}`,
      update_set: (op) => `Update Set: ${op.id}`,
      delete_set: (op) => `Delete Set: ${op.id}`,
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
      upsert_match_protocol: (op) => `Match Protocol: ${op.data?.name || op.data?.id}`,
      delete_snapshot: (op) => `Delete Snapshot: ${op.id}`,
      clear_snapshots: () => `Clear All Safety Snapshots`,
      update_ui_config: (op) => `UI Config Update (${Object.keys(op.data || {}).join(', ')})`
    };

    return patch.ops.map((op, idx) => {
      const fn = labels[op.action];
      const isDelete = op.action.startsWith('delete_') || op.action === 'clear_snapshots';
      return { index: idx, action: op.action, isDelete, valid: Boolean(fn), description: fn ? fn(op) : `Unknown action: ${op.action}` };
    });
  }

  async function applyPatch(patch) {
    const db = global.DB.db;
    const snap = await global.DB.saveSnapshot(`Pre-AI Patch: ${patch.summary || 'Update'}`);

    let appliedCount = 0;
    for (const op of patch.ops) {
      switch (op.action) {
        case 'upsert_category': if (op.data?.id) { await db.categories.put(op.data); appliedCount++; } break;
        case 'delete_category': if (op.id) { await db.categories.delete(op.id); appliedCount++; } break;
        case 'upsert_exercise':
          if (op.data?.id) {
            const existing = await db.exercises.get(op.data.id);
            await db.exercises.put({
              isFavorite: false, weightIncrement: 2.5, defaultRestSec: 60,
              unilateralMode: 'bilateral', primaryMuscles: [], secondaryMuscles: [],
              dossier: {}, media: null, ...(existing || {}), ...op.data
            });
            appliedCount++;
          }
          break;
        case 'delete_exercise': if (op.id) { await db.exercises.delete(op.id); appliedCount++; } break;
        case 'upsert_routine':
          if (op.data?.id) {
            // Normalize legacy flat routine into 2-level if needed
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
        case 'upsert_match_protocol': if (op.data?.id) { await db.matchProtocols.put(op.data); appliedCount++; } break;
        case 'delete_snapshot': if (op.id) { await db.snapshots.delete(op.id); appliedCount++; } break;
        case 'clear_snapshots': await db.snapshots.clear(); appliedCount++; break;
        case 'update_ui_config': if (op.data) { await global.DB.saveUIConfig(op.data); appliedCount++; } break;
      }
    }

    await global.DB.touchModified();
    return { appliedCount, snapshotId: snap.id };
  }


  // Standalone System Manual for ANY brand-new AI chat (zero codebase knowledge needed)
  async function buildSystemManual() {
    const [categories, exercises, routines, bands, bodyMetrics, phases] = await Promise.all([
      global.DB.db.categories.toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.routines.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.bodyMetrics.toArray(),
      global.DB.db.phases.toArray()
    ]);

    const lookup = {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      bands: bands.map((b) => ({ id: b.id, name: b.name, kgEstimate: b.kgEstimate })),
      bodyMetrics: bodyMetrics.map((m) => ({ id: m.id, name: m.name, unit: m.unit })),
      exercises: exercises.map((e) => ({ id: e.id, name: e.name, categoryId: e.categoryId, mode: e.unilateralMode })),
      routines: routines.map((r) => ({ id: r.id, name: r.name, days: (r.days || []).map((d) => ({ id: d.id, name: d.name })) })),
      phases: phases.map((p) => ({ id: p.id, name: p.name, active: p.active })),
      validAnatomicalIds: global.AnatomyAtlas ? global.AnatomyAtlas.STRUCTURES.map((s) => s.id) : []
    };

    return `You are operating my KineticOS offline workout & athletic tracking database via its Inbound AI Command Console.
RULES:
1. Whenever I ask you to add, edit, or delete exercises, routines, workouts, sets, body measurements, goals, or anatomy links, reply with a valid JSON code block matching the schema below.
2. Always reuse existing IDs from the LIVE ID LOOKUP MAP below when modifying existing items; invent clean snake_case IDs for new items.
3. Tracking fields supported on exercises/sets: weight (kg), reps, bandId, distance (m), timeSec (s), durationMin (min), holdSec (s), breaths, rir, rpe (1-10), customVal + customUnit (e.g. cm, km), side ("L"|"R"), setType ("N"|"W"|"D"|"F").

${PATCH_SCHEMA_DOC}

LIVE ID LOOKUP MAP:
${JSON.stringify(lookup, null, 2)}

Confirm you understand the KineticOS protocol and await my instructions.`;
  }

  global.AIBridge = {
    PATCH_SCHEMA_DOC,
    SAMPLE_TEST_PATCH,
    extractData,
    buildAuditBundle,
    buildProgramBuilderBundle,
    buildSystemManual,
    parsePatchInput,
    previewPatch,
    applyPatch
  };
})(window);
