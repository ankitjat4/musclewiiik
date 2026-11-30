/* ==========================================================================
   KineticOS — Zero-API Bi-Directional AI Bridge
   Outbound: Token-efficient Telemetry & Program Builder Prompts.
   Inbound: Strict APP_PATCH JSON Validator, Diff Preview, Apply & Auto-Undo.
   ========================================================================== */

(function (global) {
  'use strict';

  const PATCH_SCHEMA_DOC = `Return ONLY a valid JSON block matching this KineticOS APP_PATCH v1 schema:
{
  "schema": "kineticos-patch-v1",
  "summary": "Short description of changes",
  "ops": [
    { "action": "upsert_category", "data": { "id": "cat_x", "name": "...", "color": "#14B8A6", "sortOrder": 8 } },
    { "action": "upsert_exercise", "data": { "id": "ex_new", "name": "...", "categoryId": "cat_upper", "defaultRestSec": 60, "unilateralMode": "bilateral", "tracking": { "weight": true, "reps": true, "band": false, "distance": false, "time": false, "hold": false, "breaths": false, "rir": true }, "primaryMuscles": ["infraspinatus", "teres_minor"], "secondaryMuscles": ["lower_trap"], "dossier": { "target": "3x10", "setup": "...", "execution": "...", "why": "...", "whyNot": "...", "mistake": "..." } } },
    { "action": "delete_exercise", "id": "ex_old" },
    { "action": "upsert_routine", "data": { "id": "rt_new", "name": "...", "dayHint": "Mon", "sortOrder": 7, "items": [{ "exerciseId": "ex_new", "targetSets": 3, "supersetGroup": null }] } },
    { "action": "delete_routine", "id": "rt_old" },
    { "action": "upsert_phase", "data": { "id": "ph_1", "name": "...", "months": "...", "active": true, "objective": "...", "loadingNote": "...", "milestones": [{ "id": "ms_1", "label": "...", "done": false }] } },
    { "action": "upsert_band", "data": { "id": "band_x", "name": "...", "kgEstimate": 20, "color": "#38BDF8", "sortOrder": 6 } },
    { "action": "upsert_quality_tag", "data": { "id": "qt_x", "label": "...", "tone": "amber", "sortOrder": 8 } },
    { "action": "upsert_body_metric", "data": { "id": "bm_x", "name": "...", "unit": "cm", "group": "Athletic", "goalDirection": "increase", "goalValue": 325, "sortOrder": 9 } },
    { "action": "upsert_match_protocol", "data": { "id": "mp_volleyball", "name": "...", "ruleNote": "...", "preMatchSteps": [], "courtCues": [], "postDecompressionSec": 60, "postDecompressionNote": "..." } },
    { "action": "update_ui_config", "data": { "anchorMode": "card", "accentColor": "#14B8A6" } }
  ]
}`;

  // Build Outbound Telemetry Bundle (Last N days)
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
      bodyAndROM: compactBody
    };

    return `Analyze my last ${days} days of KineticOS training telemetry below. Identify volume trends, form-flag patterns, unilateral asymmetries, ROM progression, and recommend exact adjustments. If you propose program changes, also output a KineticOS APP_PATCH JSON block.\n\n${PATCH_SCHEMA_DOC}\n\nTELEMETRY:\n${JSON.stringify(telemetry, null, 2)}`;
  }

  // Build Outbound Program / Library Builder Bundle
  async function buildProgramBuilderBundle() {
    const [categories, exercises, routines, bands, phases] = await Promise.all([
      global.DB.db.categories.toArray(),
      global.DB.db.exercises.toArray(),
      global.DB.db.routines.toArray(),
      global.DB.db.bands.toArray(),
      global.DB.db.phases.toArray()
    ]);

    const summary = {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      bands: bands.map((b) => ({ id: b.id, name: b.name, kgEstimate: b.kgEstimate })),
      exercises: exercises.map((e) => ({ id: e.id, name: e.name, categoryId: e.categoryId, primaryMuscles: e.primaryMuscles })),
      routines: routines.map((r) => ({ id: r.id, name: r.name, dayHint: r.dayHint, items: r.items })),
      phases: phases.map((p) => ({ id: p.id, name: p.name, active: p.active })),
      validAnatomicalIds: global.AnatomyAtlas ? global.AnatomyAtlas.STRUCTURES.map((s) => s.id) : []
    };

    return `I want to update my KineticOS workout database. Below is my current library, routines, bands, and valid anatomical atlas IDs. Based on my next instruction, generate an APP_PATCH JSON block I can paste straight into KineticOS.\n\n${PATCH_SCHEMA_DOC}\n\nCURRENT DATABASE STATE:\n${JSON.stringify(summary, null, 2)}`;
  }

  // Extract JSON safely even if wrapped in ```json ... ``` markdown fences
  function parsePatchInput(rawText) {
    if (!rawText || !rawText.trim()) throw new Error('Paste a JSON patch first.');
    let cleaned = rawText.trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) cleaned = fenceMatch[1].trim();

    const parsed = JSON.parse(cleaned);
    if (parsed.schema !== 'kineticos-patch-v1' || !Array.isArray(parsed.ops)) {
      throw new Error('JSON must have "schema": "kineticos-patch-v1" and an "ops" array.');
    }
    if (!parsed.ops.length) throw new Error('The "ops" array is empty.');
    return parsed;
  }

  // Generate Human-Readable Diff Preview before applying
  function previewPatch(patch) {
    const labels = {
      upsert_category: (op) => `Category: ${op.data?.name || op.data?.id}`,
      upsert_exercise: (op) => `Exercise: ${op.data?.name || op.data?.id}`,
      delete_exercise: (op) => `Delete Exercise: ${op.id}`,
      upsert_routine: (op) => `Routine: ${op.data?.name || op.data?.id} (${op.data?.items?.length || 0} drills)`,
      delete_routine: (op) => `Delete Routine: ${op.id}`,
      upsert_phase: (op) => `Phase: ${op.data?.name || op.data?.id}`,
      upsert_band: (op) => `Band: ${op.data?.name || op.data?.id}`,
      upsert_quality_tag: (op) => `Quality Tag: ${op.data?.label || op.data?.id}`,
      upsert_body_metric: (op) => `Body/ROM Metric: ${op.data?.name || op.data?.id}`,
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

  // Apply validated patch with automatic pre-patch Safety Snapshot
  async function applyPatch(patch) {
    const db = global.DB.db;
    const snap = await global.DB.saveSnapshot(`Pre-AI Patch: ${patch.summary || 'Update'}`);

    let appliedCount = 0;
    for (const op of patch.ops) {
      switch (op.action) {
        case 'upsert_category':
          if (op.data?.id) { await db.categories.put(op.data); appliedCount++; }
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
        case 'upsert_phase':
          if (op.data?.id) { await db.phases.put(op.data); appliedCount++; }
          break;
        case 'upsert_band':
          if (op.data?.id) { await db.bands.put(op.data); appliedCount++; }
          break;
        case 'upsert_quality_tag':
          if (op.data?.id) { await db.qualityTags.put(op.data); appliedCount++; }
          break;
        case 'upsert_body_metric':
          if (op.data?.id) { await db.bodyMetrics.put(op.data); appliedCount++; }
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
    buildAuditBundle,
    buildProgramBuilderBundle,
    parsePatchInput,
    previewPatch,
    applyPatch
  };
})(window);
