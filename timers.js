/* ==========================================================================
   KineticOS — Synchronized Guided Timer & Web Audio Engine v4.3 (timers.js)
   100% Offline Web Audio Synth Beeps + Prep -> Work -> Wait-for-Tick -> Rest
   -> Auto-Chain Next Set -> Exercise Complete Chime
   ========================================================================== */

(function (global) {
  'use strict';

  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function unlockAudio() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {}
  }

  // Auto-unlock Web Audio on first tap anywhere (Android WebAPK requirement)
  ['pointerdown', 'touchstart', 'click'].forEach((ev) => {
    window.addEventListener(ev, unlockAudio, { once: true, passive: true });
  });

  function playTone(freq, durMs = 120, gainVal = 0.22, delaySec = 0, type = 'sine') {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durMs / 1000 + 0.02);
    } catch {}
  }

  function vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch {}
  }

  function playCue(kind) {
    switch (kind) {
      case 'tick':
        playTone(620, 55, 0.14, 0, 'triangle');
        break;
      case 'go':
        playTone(880, 180, 0.28, 0, 'sine');
        vibrate(70);
        break;
      case 'phase':
        playTone(740, 110, 0.2, 0, 'sine');
        vibrate(40);
        break;
      case 'setDone':
        playTone(784, 130, 0.25, 0, 'sine');
        playTone(1046.5, 220, 0.28, 0.14, 'sine');
        vibrate([80, 60, 120]);
        break;
      case 'restDone':
        playTone(880, 110, 0.24, 0, 'sine');
        playTone(880, 140, 0.26, 0.15, 'sine');
        vibrate([70, 50, 90]);
        break;
      case 'exerciseComplete':
        playTone(523.25, 110, 0.22, 0, 'sine');
        playTone(659.25, 110, 0.24, 0.11, 'sine');
        playTone(783.99, 120, 0.26, 0.22, 'sine');
        playTone(1046.5, 320, 0.30, 0.34, 'sine');
        vibrate([100, 50, 100, 50, 180]);
        break;
    }
  }

  function formatSec(totalSec) {
    const s = Math.max(0, Math.round(Number(totalSec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  // ==========================================================================
  // ACTIVE PHASE TIMER (Floating Bar)
  // ==========================================================================
  const state = {
    running: false,
    paused: false,
    mode: 'rest',
    title: '',
    phases: [],
    cycles: 1,
    currentCycle: 1,
    phaseIdx: 0,
    remainingSec: 0,
    phaseTotalSec: 1,
    intervalId: null,
    onComplete: null,
    completeCue: 'setDone'
  };

  function renderFloatingBar() {
    const bar = document.getElementById('floating-timer-bar');
    if (!bar) return;
    if (!state.running) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const curPhase = state.phases[state.phaseIdx] || { name: 'Timer', tone: 'teal' };
    const badge = document.getElementById('ft-badge');
    const phaseEl = document.getElementById('ft-phase');
    const cdEl = document.getElementById('ft-countdown');
    const cycEl = document.getElementById('ft-cycle');
    const fillEl = document.getElementById('ft-progress-fill');
    const playBtn = document.getElementById('ft-play-btn');

    if (badge) {
      badge.textContent = (curPhase.badge || state.mode || 'TIMER').toUpperCase();
      badge.className = `badge badge-${curPhase.tone || 'teal'}`;
    }
    if (phaseEl) phaseEl.textContent = curPhase.name || state.title;
    if (cdEl) cdEl.textContent = formatSec(state.remainingSec);
    if (cycEl) cycEl.textContent = state.cycles > 1 ? `${state.currentCycle}/${state.cycles}` : '';
    if (fillEl) {
      const pct = state.phaseTotalSec > 0 ? Math.max(0, Math.min(100, (state.remainingSec / state.phaseTotalSec) * 100)) : 0;
      fillEl.style.width = `${pct}%`;
    }
    if (playBtn) {
      playBtn.innerHTML = `<i data-lucide="${state.paused ? 'play' : 'pause'}"></i>`;
      if (global.lucide) global.lucide.createIcons();
    }
  }

  function stop(silent = false) {
    if (state.intervalId) {
      clearInterval(state.intervalId);
      state.intervalId = null;
    }
    state.running = false;
    state.paused = false;
    state.onComplete = null;
    if (!silent) renderFloatingBar();
  }

  function tick() {
    if (!state.running || state.paused) return;
    state.remainingSec -= 1;

    if (state.remainingSec > 0 && state.remainingSec <= 3) {
      playCue('tick');
    }

    if (state.remainingSec <= 0) {
      // Advance to next phase
      if (state.phaseIdx + 1 < state.phases.length) {
        state.phaseIdx += 1;
        const nextP = state.phases[state.phaseIdx];
        state.remainingSec = Math.max(1, Number(nextP.sec) || 1);
        state.phaseTotalSec = state.remainingSec;
        playCue(nextP.startCue || 'go');
        renderFloatingBar();
        return;
      }
      // Advance to next cycle
      if (state.currentCycle < state.cycles) {
        state.currentCycle += 1;
        state.phaseIdx = 0;
        const firstP = state.phases[0];
        state.remainingSec = Math.max(1, Number(firstP.sec) || 1);
        state.phaseTotalSec = state.remainingSec;
        playCue('phase');
        renderFloatingBar();
        return;
      }
      // Timer fully completed
      const cb = state.onComplete;
      const cue = state.completeCue;
      stop();
      if (cue) playCue(cue);
      if (typeof cb === 'function') cb();
      return;
    }

    renderFloatingBar();
  }

  function startPreset(preset, onComplete = null, completeCue = 'setDone') {
    unlockAudio();
    stop(true);
    const phases = (preset.phases || []).filter((p) => Number(p.sec) > 0);
    if (!phases.length) return;

    state.running = true;
    state.paused = false;
    state.mode = preset.mode || 'rest';
    state.title = preset.title || preset.label || 'Timer';
    state.phases = phases;
    state.cycles = Math.max(1, Number(preset.cycles) || 1);
    state.currentCycle = 1;
    state.phaseIdx = 0;
    state.remainingSec = Math.max(1, Number(phases[0].sec) || 1);
    state.phaseTotalSec = state.remainingSec;
    state.onComplete = onComplete;
    state.completeCue = completeCue;

    renderFloatingBar();
    state.intervalId = setInterval(tick, 1000);
  }

  function startGuidedSet({ title, workSec = 30, prepSec = 5, timerPreset = null, setIndex = 1, totalSets = 1, onWorkDone = null }) {
    unlockAudio();
    const setTag = totalSets > 1 ? `Set ${setIndex}/${totalSets}` : 'Set 1';

    // Multi-phase drill preset (breathing, tempo, interval): run 5s prep first, then cycles
    if (timerPreset && Array.isArray(timerPreset.phases) && timerPreset.phases.length > 1) {
      const runDrill = () => {
        startPreset(
          {
            mode: timerPreset.mode || 'work',
            title: `${title} (${setTag})`,
            cycles: timerPreset.cycles || 1,
            phases: timerPreset.phases.map((p) => ({ ...p, badge: (timerPreset.mode || 'WORK').toUpperCase() }))
          },
          onWorkDone,
          'setDone'
        );
      };
      if (prepSec > 0) {
        startPreset(
          {
            mode: 'prep',
            title: `Prep · ${title}`,
            cycles: 1,
            phases: [{ name: `Get Ready · ${setTag}`, sec: prepSec, tone: 'info', badge: 'PREP' }]
          },
          () => { playCue('go'); runDrill(); },
          null
        );
      } else {
        playCue('go');
        runDrill();
      }
      return;
    }

    // Standard timed hold / duration set: Prep (5s) -> Work (workSec)
    const phases = [];
    if (prepSec > 0) {
      phases.push({ name: `Get Ready · ${setTag}`, sec: prepSec, tone: 'info', badge: 'PREP' });
    }
    phases.push({
      name: `${title.slice(0, 22)} · ${setTag}`,
      sec: Math.max(1, Number(workSec) || 30),
      tone: 'teal',
      badge: 'WORK',
      startCue: 'go'
    });

    startPreset({ mode: 'work', title, cycles: 1, phases }, onWorkDone, 'setDone');
  }

  function startRestThenChain({ title = 'Rest', restSec = 15, nextLabel = '', onRestDone = null }) {
    unlockAudio();
    const sec = Math.max(5, Number(restSec) || 15);
    startPreset(
      {
        mode: 'rest',
        title,
        cycles: 1,
        phases: [{
          name: nextLabel ? `Rest → ${nextLabel}` : `Rest (${title.slice(0, 18)})`,
          sec,
          tone: 'amber',
          badge: 'REST'
        }]
      },
      onRestDone,
      'restDone'
    );
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    renderFloatingBar();
  }

  function adjustSeconds(delta) {
    if (!state.running) return;
    state.remainingSec = Math.max(1, state.remainingSec + Number(delta));
    state.phaseTotalSec = Math.max(state.phaseTotalSec, state.remainingSec);
    renderFloatingBar();
  }

  // ==========================================================================
  // WORKOUT SESSION ELAPSED CLOCK
  // ==========================================================================
  let wkRunning = false;
  let wkStartMs = 0;
  let wkAccumSec = 0;
  let wkInterval = null;

  function updateWorkoutClockDOM() {
    const el = document.getElementById('workout-timer-display');
    if (el) el.textContent = formatSec(getWorkoutElapsedSec());
  }

  function startWorkoutClock() {
    if (wkRunning) return;
    wkRunning = true;
    wkStartMs = Date.now();
    document.getElementById('btn-workout-timer')?.classList.remove('hidden');
    updateWorkoutClockDOM();
    if (!wkInterval) wkInterval = setInterval(updateWorkoutClockDOM, 1000);
  }

  function pauseWorkoutClock() {
    if (!wkRunning) return;
    wkAccumSec += Math.floor((Date.now() - wkStartMs) / 1000);
    wkRunning = false;
    updateWorkoutClockDOM();
  }

  function resetWorkoutClock() {
    wkRunning = false;
    wkAccumSec = 0;
    wkStartMs = 0;
    if (wkInterval) { clearInterval(wkInterval); wkInterval = null; }
    document.getElementById('btn-workout-timer')?.classList.add('hidden');
    updateWorkoutClockDOM();
  }

  function getWorkoutElapsedSec() {
    return wkAccumSec + (wkRunning ? Math.floor((Date.now() - wkStartMs) / 1000) : 0);
  }

  global.TimerEngine = {
    unlockAudio,
    playCue,
    playExerciseComplete: () => playCue('exerciseComplete'),
    formatSec,
    startPreset,
    startGuidedSet,
    startRestThenChain,
    togglePause,
    adjustSeconds,
    stop,
    startWorkoutClock,
    pauseWorkoutClock,
    resetWorkoutClock,
    getWorkoutElapsedSec
  };
})(window);
