/* ==========================================================================
   KineticOS — FitNotes Analytics Engine
   All 13 Progress Graphs, Actual & Est PRs (with Precedence), Goals,
   1RM / Set / Plate Calculators, Calendar Helpers & Shareable PNG Card.
   ========================================================================== */

(function (global) {
  'use strict';

  let activeChart = null;

  // Accurate 1RM estimation (Brzycki for <=10 reps, Epley blend for >10)
  function estimate1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    if (r <= 10) return Number((w * (36 / (37 - r))).toFixed(2));
    return Number((w * (1 + r / 30)).toFixed(2));
  }

  // Generate FitNotes 1RM–15RM table from any weight & reps
  function generateRepMaxTable(weight, reps) {
    const oneRM = estimate1RM(weight, reps);
    if (!oneRM) return [];
    const rows = [];
    for (let r = 1; r <= 15; r++) {
      const estWeight = r === 1
        ? oneRM
        : (r <= 10 ? oneRM * ((37 - r) / 36) : oneRM / (1 + r / 30));
      rows.push({
        reps: r,
        pct: Math.round((estWeight / oneRM) * 100),
        weight: Number(estWeight.toFixed(1))
      });
    }
    return rows;
  }

  // FitNotes Set Calculator (round to nearest increment)
  function roundToIncrement(val, inc = 2.5) {
    return Math.round(val / inc) * inc;
  }

  // FitNotes Plate Calculator
  function calculatePlates(targetWeight, barbellWeight = 20, inventory = []) {
    const remTotal = Number(targetWeight) - Number(barbellWeight);
    if (remTotal <= 0) return { perSide: [], remainder: Math.max(0, remTotal) };
    let remSide = remTotal / 2;
    const sorted = [...inventory].sort((a, b) => b.weight - a.weight);
    const perSide = [];

    for (const plate of sorted) {
      const maxPerSide = Math.floor((plate.count || 0) / 2);
      let used = 0;
      while (used < maxPerSide && remSide >= plate.weight - 0.001) {
        remSide = Number((remSide - plate.weight).toFixed(3));
        used++;
      }
      if (used > 0) {
        perSide.push({ weight: plate.weight, count: used, color: plate.color });
      }
    }
    return { perSide, remainder: Number((remSide * 2).toFixed(2)) };
  }

  // Resolve effective load for a set (supports plain kg OR resistance band kg estimate)
  function effectiveWeight(set, bandMap = {}) {
    if (set.weight !== null && set.weight !== undefined && set.weight !== '') {
      return Number(set.weight) || 0;
    }
    if (set.bandId && bandMap[set.bandId]) {
      return Number(bandMap[set.bandId].kgEstimate) || 0;
    }
    return 0;
  }

  // ==========================================================================
  // PR ENGINE (Actual & Estimated + FitNotes PR Precedence)
  // ==========================================================================
  function computePRs(sets, bandMap = {}, usePrecedence = true) {
    const working = sets.filter((s) => s.completed !== false && s.setType !== 'W');
    const actualByRep = {}; // { reps: { weight, date, setId, superseded: false } }
    let bestEst1RM = { value: 0, date: null, setId: null };

    for (const s of working) {
      const w = effectiveWeight(s, bandMap);
      const r = Number(s.reps) || 0;
      if (w <= 0 || r <= 0) continue;

      if (!actualByRep[r] || w > actualByRep[r].weight) {
        actualByRep[r] = { reps: r, weight: w, date: s.date, setId: s.id, superseded: false };
      }

      const e1rm = estimate1RM(w, r);
      if (e1rm > bestEst1RM.value) {
        bestEst1RM = { value: e1rm, weight: w, reps: r, date: s.date, setId: s.id };
      }
    }

    // FitNotes PR Precedence: If a higher rep count lifted MORE weight than a lower rep count,
    // supersede the lower rep count (mark superseded: true so UI shows it faded)
    const repList = Object.keys(actualByRep).map(Number).sort((a, b) => b - a);
    if (usePrecedence && repList.length) {
      let highestWeightSeen = 0;
      let highestSource = null;
      for (let r = Math.max(...repList); r >= 1; r--) {
        const cur = actualByRep[r];
        if (cur && cur.weight >= highestWeightSeen) {
          highestWeightSeen = cur.weight;
          highestSource = cur;
        } else if (highestWeightSeen > 0 && highestSource) {
          actualByRep[r] = {
            reps: r,
            weight: highestWeightSeen,
            date: highestSource.date,
            setId: highestSource.setId,
            superseded: true,
            fromReps: highestSource.reps
          };
        }
      }
    }

    const prSetIds = new Set(
      Object.values(actualByRep).filter((p) => !p.superseded).map((p) => p.setId)
    );
    if (bestEst1RM.setId) prSetIds.add(bestEst1RM.setId);

    return {
      actual: Object.values(actualByRep).sort((a, b) => a.reps - b.reps),
      bestEst1RM,
      prSetIds
    };
  }

  // ==========================================================================
  // ALL 13 FITNOTES GRAPH SERIES BUILDER
  // ==========================================================================
  const GRAPH_TYPES = [
    { id: 'est_1rm', label: 'Estimated 1RM', unit: 'kg' },
    { id: 'max_weight', label: 'Max Weight', unit: 'kg' },
    { id: 'workout_volume', label: 'Workout Volume', unit: 'kg' },
    { id: 'total_reps', label: 'Total Reps', unit: 'reps' },
    { id: 'max_reps', label: 'Max Reps', unit: 'reps' },
    { id: 'weight_at_reps', label: 'Weight & Reps (Exact Rep)', unit: 'kg' },
    { id: 'rep_maxes', label: 'Rep Maxes (1RM–10RM)', unit: 'kg' },
    { id: 'max_distance', label: 'Max Distance', unit: 'm' },
    { id: 'max_time', label: 'Max Time / Hold', unit: 's' },
    { id: 'max_speed', label: 'Max Speed', unit: 'm/s' },
    { id: 'max_pace', label: 'Best Pace', unit: 'min/km' },
    { id: 'total_distance', label: 'Total Distance', unit: 'm' },
    { id: 'total_time', label: 'Total Time / Hold', unit: 's' },
    { id: 'total_duration_min', label: 'Total Duration (min)', unit: 'min' },
    { id: 'max_custom', label: 'Max Custom Measure', unit: 'val' }
  ];

  function buildSeries(sets, graphType, bandMap = {}, exactReps = 8) {
    const working = sets.filter((s) => s.completed !== false && s.setType !== 'W').sort((a, b) => a.date.localeCompare(b.date));
    const byDate = {};
    for (const s of working) {
      if (!byDate[s.date]) byDate[s.date] = [];
      byDate[s.date].push(s);
    }

    const dates = Object.keys(byDate).sort();
    if (graphType === 'rep_maxes') {
      const prs = computePRs(working, bandMap, true).actual.filter((p) => p.reps <= 12);
      return {
        labels: prs.map((p) => `${p.reps}RM`),
        values: prs.map((p) => p.weight),
        unit: 'kg',
        chartType: 'bar'
      };
    }

    const labels = [];
    const values = [];

    for (const d of dates) {
      const daySets = byDate[d];
      let val = null;

      switch (graphType) {
        case 'est_1rm':
          val = Math.max(0, ...daySets.map((s) => estimate1RM(effectiveWeight(s, bandMap), s.reps)));
          break;
        case 'max_weight':
          val = Math.max(0, ...daySets.map((s) => effectiveWeight(s, bandMap)));
          break;
        case 'workout_volume':
          val = daySets.reduce((acc, s) => acc + effectiveWeight(s, bandMap) * (Number(s.reps) || 1), 0);
          break;
        case 'total_reps':
          val = daySets.reduce((acc, s) => acc + (Number(s.reps) || 0), 0);
          break;
        case 'max_reps':
          val = Math.max(0, ...daySets.map((s) => Number(s.reps) || 0));
          break;
        case 'weight_at_reps': {
          const matched = daySets.filter((s) => Number(s.reps) === Number(exactReps));
          if (matched.length) val = Math.max(...matched.map((s) => effectiveWeight(s, bandMap)));
          break;
        }
        case 'max_distance':
          val = Math.max(0, ...daySets.map((s) => Number(s.distance) || 0));
          break;
        case 'total_distance':
          val = daySets.reduce((acc, s) => acc + (Number(s.distance) || 0), 0);
          break;
        case 'max_time':
          val = Math.max(0, ...daySets.map((s) => Number(s.timeSec || s.holdSec) || 0));
          break;
        case 'total_time':
          val = daySets.reduce((acc, s) => acc + (Number(s.timeSec || s.holdSec) || 0), 0);
          break;
        case 'total_duration_min':
          val = daySets.reduce((acc, s) => acc + (Number(s.durationMin) || 0), 0);
          break;
        case 'max_custom':
          val = Math.max(0, ...daySets.map((s) => Number(s.customVal) || 0));
          break;
        case 'max_speed': {
          const speeds = daySets
            .filter((s) => Number(s.distance) > 0 && Number(s.timeSec) > 0)
            .map((s) => Number(s.distance) / Number(s.timeSec));
          if (speeds.length) val = Number(Math.max(...speeds).toFixed(2));
          break;
        }
        case 'max_pace': {
          const paces = daySets
            .filter((s) => Number(s.distance) > 0 && Number(s.timeSec) > 0)
            .map((s) => (Number(s.timeSec) / 60) / (Number(s.distance) / 1000));
          if (paces.length) val = Number(Math.min(...paces).toFixed(2));
          break;
        }
      }

      if (val !== null && val > 0) {
        labels.push(d);
        values.push(Number(val.toFixed(2)));
      }
    }

    const meta = GRAPH_TYPES.find((g) => g.id === graphType) || { unit: '' };
    return { labels, values, unit: meta.unit, chartType: 'line' };
  }

  function renderChart(canvasId, series, label = 'Progress', goalValue = null) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !global.Chart) return null;
    if (activeChart) {
      activeChart.destroy();
      activeChart = null;
    }

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#14B8A6';
    const datasets = [{
      label: `${label} (${series.unit})`,
      data: series.values,
      borderColor: accent,
      backgroundColor: series.chartType === 'bar' ? accent + '88' : accent + '26',
      borderWidth: 2.5,
      pointRadius: 4,
      pointHoverRadius: 6,
      tension: 0.25,
      fill: series.chartType === 'line'
    }];

    if (goalValue !== null && goalValue !== '' && !isNaN(Number(goalValue)) && series.labels.length) {
      datasets.push({
        label: `Goal (${goalValue} ${series.unit})`,
        data: series.labels.map(() => Number(goalValue)),
        borderColor: '#F59E0B',
        borderDash: [6, 4],
        borderWidth: 1.8,
        pointRadius: 0,
        fill: false
      });
    }

    activeChart = new global.Chart(canvas.getContext('2d'), {
      type: series.chartType || 'line',
      data: { labels: series.labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: '#94A3B8', font: { size: 11 } } }
        },
        scales: {
          x: { ticks: { color: '#64748B', maxRotation: 45 }, grid: { color: 'rgba(148,163,184,0.08)' } },
          y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(148,163,184,0.1)' } }
        }
      }
    });
    return activeChart;
  }

  // ==========================================================================
  // SHAREABLE AESTHETIC WORKOUT PNG CARD (HTML5 Canvas)
  // ==========================================================================
  async function generateWorkoutCardPNG(dateISO) {
    const [sets, exercises, categories, bands] = await Promise.all([
      global.DB.db.sets.where('date').equals(dateISO).sortBy('sortOrder'),
      global.DB.db.exercises.toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.bands.toArray()
    ]);
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));

    // Group by exercise
    const grouped = [];
    const seen = new Map();
    let totalVolume = 0;
    const doneSets = sets.filter((s) => s.completed !== false);
    for (const s of doneSets) {
      if (s.setType !== 'W') {
        totalVolume += effectiveWeight(s, bandMap) * (Number(s.reps) || 1);
      }
      if (!seen.has(s.exerciseId)) {
        const entry = { ex: exMap[s.exerciseId] || { name: s.exerciseId }, sets: [] };
        seen.set(s.exerciseId, entry);
        grouped.push(entry);
      }
      seen.get(s.exerciseId).sets.push(s);
    }

    const width = 760;
    const height = Math.max(460, 220 + grouped.length * 46);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Background Slate Gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Accent bar
    ctx.fillStyle = '#14B8A6';
    ctx.fillRect(0, 0, width, 8);

    // Header
    ctx.fillStyle = '#14B8A6';
    ctx.font = '700 16px Inter, sans-serif';
    ctx.fillText('KINETICOS · WORKOUT SUMMARY', 36, 54);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px Inter, sans-serif';
    ctx.fillText(dateISO, 36, 94);

    // Stats Row
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 15px JetBrains Mono, monospace';
    ctx.fillText(`EXERCISES: ${grouped.length}   |   SETS: ${doneSets.length}   |   VOLUME: ${Math.round(totalVolume)} kg`, 36, 130);

    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.beginPath();
    ctx.moveTo(36, 152);
    ctx.lineTo(width - 36, 152);
    ctx.stroke();

    // Exercise Rows
    let y = 192;
    for (const g of grouped) {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 17px Inter, sans-serif';
      ctx.fillText(g.ex.name.slice(0, 44), 36, y);

      const best = g.sets.map((s) => {
        if (s.weight) return `${s.weight}kg×${s.reps || 1}`;
        if (s.bandId && bandMap[s.bandId]) return `${bandMap[s.bandId].name.split(' ')[0]}×${s.reps || 1}`;
        if (s.holdSec) return `${s.holdSec}s hold`;
        if (s.breaths) return `${s.breaths} br`;
        if (s.distance) return `${s.distance}m`;
        return `${s.reps || 0} reps`;
      }).slice(0, 3).join(' · ');

      ctx.fillStyle = '#14B8A6';
      ctx.font = '500 14px JetBrains Mono, monospace';
      ctx.fillText(`${g.sets.length} sets  [${best}]`, 36, y + 20);
      y += 46;
    }

    return canvas.toDataURL('image/png');
  }

  global.AnalyticsEngine = {
    GRAPH_TYPES,
    estimate1RM,
    generateRepMaxTable,
    roundToIncrement,
    calculatePlates,
    effectiveWeight,
    computePRs,
    buildSeries,
    renderChart,
    generateWorkoutCardPNG
  };
})(window);
