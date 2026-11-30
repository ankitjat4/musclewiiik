/* ==========================================================================
   KineticOS — Zero-API Bi-Directional AI Bridge (APP_PATCH v2)
   Full control over Exercises, Routines (with Preset Sets), Workouts, Sets,
   Body Metrics & Logs, Goals, Phases, Match Protocols, Anatomy, & UI Config.
   ========================================================================== */

(function (global) {
  'use strict';

  const PATCH_SCHEMA_DOC = `Return ONLY a valid JSON block matching KineticOS APP_PATCH (v1 or v2):
{
  "schema": "kineticos-patch-v2",
  "summary": "Short description of changes",
  "ops": [
    { "action": "upsert_category", "data": { "id": "cat_x", "name": "...", "color": "#14B8A6", "sortOrder": 8 } },
    { "action": "delete_category", "id": "cat_x" },
    { "action": "upsert_exercise", "data": { "id": "ex_new", "name": "...", "categoryId": "cat_upper", "defaultRestSec": 60, "unilateralMode": "bilateral", "tracking": { "weight": true, "reps": true, "band": false, "distance": false, "time": false, "hold": false, "breaths": false, "rir": true }, "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["lower_trap"], "dossier": { "target": "3x10", "setup": "...", "execution": "...", "why": "...", "whyNot": "...", "mistake": "..." } } },
    { "action": "delete_exercise", "id": "ex_old" },
    { "action": "upsert_routine", "data": { "id": "rt_new", "name": "...", "dayHint": "Mon", "sortOrder": 7, "items": [{ "exerciseId": "ex_new", "targetSets": 3, "supersetGroup": null, "presetSets": [{ "weight": 12, "reps": 8, "rir": 2 }] }] } },
    { "action": "delete_routine", "id": "rt_old" },
    { "action": "log_sets", "date": "2026-11-30", "sets": [{ "exerciseId": "ex_t1", "weight": 0, "reps": 8, "rir": 2, "setType": "N", "qualityTags": ["Clean"] }] },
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
    { "action": "upsert_goal", "data": { "id": "goal_x", "exerciseId": "ex_t1", "metricType": "Max Reps", "targetValue": 15, "startDate": "2026-11-30", "endDate": "2027-02-01" } },
    { "action": "delete_goal", "id": "goal_x" },
    { "action": "upsert_match_protocol", "data": { "id": "mp_volleyball", "name": "...", "ruleNote": "...", "preMatchSteps": [], "courtCues": [], "postDecompressionSec": 60, "postDecompressionNote": "..." } },
    { "action": "update_ui_config", "data": { "anchorMode": "card", "accentColor": "#14B8A6" } }
  ]
}`;

  const SAMPLE_TEST_PATCH = {
    schema: 'kineticos-patch-v2',
    summary: 'Sample Test: Adds a custom Chest measurement & a Diamond Push-Up drill',
    ops: [
      {
        action: 'upsert_exercise',
        data: {
          id: 'ex_sample_diamond',
          name: 'Diamond Push-Ups (Test)',
          categoryId: 'cat_upper',
          defaultRestSec: 60,
          unilateralMode: 'bilateral',
          tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
          primaryMuscles: ['triceps_brachii', 'pec_major'],
          secondaryMuscles: ['deltoid_ant', 'serratus_anterior'],
          dossier: { target: '3x12 | 2 RIR', setup: 'Hands close under sternum forming a diamond.', execution: 'Lower 2s, press to lockout.', why: 'High triceps & inner-chest stimulus.', whyNot: '', mistake: 'Flaring elbows out.' }
        }
      },
      {
        action: 'upsert_body_metric',
        data: { id: 'bm_sample_chest', name: 'Chest (Sample)', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: 102, sortOrder: 20 }
      }
    ]
  };

  async function buildAuditBundle(days = 14) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffISO = cutoff.toISOString().slice(0, 10);

    const [sets, exercises, bands, bodyMetrics, bodyLogs, phases] = await Promise.all([
      global.DB.db.sets.where('date').aboveOrEqual(cutoffISO).toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.bodyMetrics.toArray(),
      global.DB.db.bodyLogs.where('date').aboveOrEqual(cutoffISO).toArray(),
      global.DB.db.phases.toArray()
    ]);

    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e.name]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, `${b.name}(${b.kgEstimate}kg)`]));
    const bmMap = Object.fromEntries(bodyMetrics.map((m) => [m.id, `${m.name} (${m.unit})`]));

    const compactSets = sets.map((s) => ({
      date: s.date,
      ex: exMap[s.exerciseId] || s.exerciseId,
      side: s.side || undefined,
      type: s.setType && s.setType !== 'N' ? s.setType : undefined,
      kg: s.weight ?? undefined,
      reps: s.reps ?? undefined,
      band: s.bandId ? bandMap[s.bandId] : undefined,
      dist_m: s.distance ?? undefined,
      time_s: s.timeSec ?? undefined,
      hold_s: s.holdSec ?? undefined,
      br: s.breaths ?? undefined,
      rir: s.rir ?? undefined,
      tags: s.qualityTags?.length ? s.qualityTags : undefined,
      note: s.comment || undefined
    }));

    const compactBody = bodyLogs.map((l) => ({
      date: l.date,
      metric: bmMap[l.metricId] || l.metricId,
      val: l.value
    }));

    const activePhase = phases.find((p) => p.active) || null;
    const telemetry = {
      windowDays: days,
      generatedAt: new Date().toISOString().slice(0, 10),
      activePhase: activePhase ? { name: activePhase.name, loadingNote: activePhase.loadingNote } : null,
      totalSetsLogged: compactSets.length,
      sets: compactSets,
      bodyMeasurements: compactBody
    };

    return `Analyze my last ${days} days of KineticOS training telemetry below. Identify volume trends, form-flag patterns, unilateral asymmetries, body/jump progression, and recommend exact adjustments. If you propose any database changes, output a KineticOS APP_PATCH v2 JSON block.\n\n${PATCH_SCHEMA_DOC}\n\nTELEMETRY:\n${JSON.stringify(telemetry, null, 2)}`;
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
      routines: routines.map((r) => ({ id: r.id, name: r.name, dayHint: r.dayHint, items: r.items })),
      phases: phases.map((p) => ({ id: p.id, name: p.name, active: p.active })),
      validAnatomicalIds: global.AnatomyAtlas ? global.AnatomyAtlas.STRUCTURES.map((s) => s.id) : []
    };

    return `I want to update my KineticOS workout database. Below is my current library, routines, bands, metrics, and valid anatomical atlas IDs. Based on my next instruction, generate a KineticOS APP_PATCH v2 JSON block I can paste straight into KineticOS.\n\n${PATCH_SCHEMA_DOC}\n\nCURRENT DATABASE STATE:\n${JSON.stringify(summary, null, 2)}`;
  }

  function parsePatchInput(rawText) {
    if (!rawText || !rawText.trim()) throw new Error('Paste a JSON patch first.');
    let cleaned = rawText.trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) cleaned = fenceMatch[1].trim();

    const parsed = JSON.parse(cleaned);
    if (!['kineticos-patch-v1', 'kineticos-patch-v2'].includes(parsed.schema) || !Array.isArray(parsed.ops)) {
      throw new Error('JSON must have "schema": "kineticos-patch-v2" (or v1) and an "ops" array.');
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
      upsert_routine: (op) => `Routine: ${op.data?.name || op.data?.id} (${op.data?.items?.length || 0} drills)`,
      delete_routine: (op) => `Delete Routine: ${op.id}`,
      log_sets: (op) => `Log ${op.sets?.length || 0} Sets on ${op.date || 'Today'}`,
      delete_workout_day: (op) => `Clear Workout Day: ${op.date}`,
      assign_anatomy: (op) => `Map Anatomy for ${op.exerciseId} (${(op.primaryMuscles || []).length} primary)`,
      upsert_phase: (op) => `Phase: ${op.data?.name || op.data?.id}`,
      delete_phase: (op) => `Delete Phase: ${op.id}`,
      upsert_band: (op) => `Band: ${op.data?.name || op.data?.id}`,
      delete_band: (op) => `Delete Band: ${op.id}`,
      upsert_quality_tag: (op) => `Quality Tag: ${op.data?.label || op.data?.id}`,
      delete_quality_tag: (op) => `Delete Quality Tag: ${op.id}`,
      upsert_body_metric: (op) => `Body Metric: ${op.data?.name || op.data?.id}`,
      delete_body_metric: (op) => `Delete Body Metric: ${op.id}`,
      log_body_entry: (op) => `Log Body Entry: ${op.data?.metricId} = ${op.data?.value} (${op.data?.date})`,
      upsert_goal: (op) => `Goal: ${op.data?.metricType} → ${op.data?.targetValue}`,
      delete_goal: (op) => `Delete Goal: ${op.id}`,
      upsert_match_protocol: (op) => `Match Protocol: ${op.data?.name || op.data?.id}`,
      update_ui_config: (op) => `UI Config Update (${Object.keys(op.data || {}).join(', ')})`
    };

    return patch.ops.map((op, idx) => {
      const fn = labels[op.action];
      const isDelete = op.action.startsWith('delete_');
      return {
        index: idx,
        action: op.action,
        isDelete,
        valid: Boolean(fn),
        description: fn ? fn(op) : `Unknown action: ${op.action}`
      };
    });
  }

  async function applyPatch(patch) {
    const db = global.DB.db;
    const snap = await global.DB.saveSnapshot(`Pre-AI Patch: ${patch.summary || 'Update'}`);

    let appliedCount = 0;
    for (const op of patch.ops) {
      switch (op.action) {
        case 'upsert_category':
          if (op.data?.id) { await db.categories.put(op.data); appliedCount++; }
          break;
        case 'delete_category':
          if (op.id) { await db.categories.delete(op.id); appliedCount++; }
          break;
        case 'upsert_exercise':
          if (op.data?.id) {
            const existing = await db.exercises.get(op.data.id);
            await db.exercises.put({
              isFavorite: false, weightIncrement: 2.5, defaultRestSec: 60,
              unilateralMode: 'bilateral', primaryMuscles: [], secondaryMuscles: [],
              dossier: {}, media: null,
              ...(existing || {}),
              ...op.data
            });
            appliedCount++;
          }
          break;
        case 'delete_exercise':
          if (op.id) { await db.exercises.delete(op.id); appliedCount++; }
          break;
        case 'upsert_routine':
          if (op.data?.id) { await db.routines.put(op.data); appliedCount++; }
          break;
        case 'delete_routine':
          if (op.id) { await db.routines.delete(op.id); appliedCount++; }
          break;
        case 'log_sets': {
          const date = op.date || global.DB.todayISO();
          const curW = (await db.workouts.get(date)) || { date, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, exerciseOrder: [], supersets: {} };
          let count = (await db.sets.where('date').equals(date).toArray()).length;
          for (const s of (op.sets || [])) {
            if (!s.exerciseId) continue;
            count++;
            if (!curW.exerciseOrder.includes(s.exerciseId)) curW.exerciseOrder.push(s.exerciseId);
            await db.sets.put({
              id: s.id || global.DB.uid('set'),
              date,
              sortOrder: count,
              setType: s.setType || 'N',
              completed: s.completed !== false,
              qualityTags: s.qualityTags || [],
              ...s
            });
            appliedCount++;
          }
          await db.workouts.put(curW);
          break;
        }
        case 'delete_workout_day':
          if (op.date) {
            const ds = await db.sets.where('date').equals(op.date).toArray();
            await db.sets.bulkDelete(ds.map((x) => x.id));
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
        case 'upsert_phase':
          if (op.data?.id) { await db.phases.put(op.data); appliedCount++; }
          break;
        case 'delete_phase':
          if (op.id) { await db.phases.delete(op.id); appliedCount++; }
          break;
        case 'upsert_band':
          if (op.data?.id) { await db.bands.put(op.data); appliedCount++; }
          break;
        case 'delete_band':
          if (op.id) { await db.bands.delete(op.id); appliedCount++; }
          break;
        case 'upsert_quality_tag':
          if (op.data?.id) { await db.qualityTags.put(op.data); appliedCount++; }
          break;
        case 'delete_quality_tag':
          if (op.id) { await db.qualityTags.delete(op.id); appliedCount++; }
          break;
        case 'upsert_body_metric':
          if (op.data?.id) { await db.bodyMetrics.put(op.data); appliedCount++; }
          break;
        case 'delete_body_metric':
          if (op.id) { await db.bodyMetrics.delete(op.id); appliedCount++; }
          break;
        case 'log_body_entry':
          if (op.data?.metricId && op.data?.value !== undefined) {
            await db.bodyLogs.put({
              id: op.data.id || global.DB.uid('bl'),
              metricId: op.data.metricId,
              date: op.data.date || global.DB.todayISO(),
              value: Number(op.data.value)
            });
            appliedCount++;
          }
          break;
        case 'upsert_goal':
          if (op.data?.id) { await db.goals.put(op.data); appliedCount++; }
          break;
        case 'delete_goal':
          if (op.id) { await db.goals.delete(op.id); appliedCount++; }
          break;
        case 'upsert_match_protocol':
          if (op.data?.id) { await db.matchProtocols.put(op.data); appliedCount++; }
          break;
        case 'update_ui_config':
          if (op.data) { await global.DB.saveUIConfig(op.data); appliedCount++; }
          break;
      }
    }

    await global.DB.touchModified();
    return { appliedCount, snapshotId: snap.id };
  }

  global.AIBridge = {
    PATCH_SCHEMA_DOC,
    SAMPLE_TEST_PATCH,
    buildAuditBundle,
    buildProgramBuilderBundle,
    parsePatchInput,
    previewPatch,
    applyPatch
  };
})(window);
