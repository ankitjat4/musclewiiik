/* ==========================================================================
   KineticOS — Dual Timer Suite (Rest Timer + Active Hold / Breathing / Tempo)
   Uses Web Audio API synth tones (100% offline), Vibration API, & Wake Lock.
   ========================================================================== */

(function (global) {
  'use strict';

  let audioCtx = null;
  let wakeLock = null;
  let intervalId = null;
  let workoutTimerId = null;

  const state = {
    active: false,
    paused: false,
    mode: 'rest', // 'rest' | 'hold' | 'interval' | 'breathing' | 'tempo'
    title: 'Rest',
    phases: [], // [{ name, sec, tone }]
    phaseIndex: 0,
    cycle: 1,
    totalCycles: 1,
    remainingSec: 0,
    phaseTotalSec: 0
  };

  const workoutClock = {
    running: false,
    startTs: null,
    elapsedSec: 0
  };

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function beep(freq = 660, durationMs = 140, type = 'sine', gainVal = 0.18) {
    try {
      ensureAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationMs / 1000);
    } catch {}
  }

  function buzz(pattern = [80]) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  async function requestWakeLock() {
    if ('wakeLock' in navigator && !wakeLock) {
      try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
    }
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  }

  function formatSec(s) {
    const sec = Math.max(0, Math.ceil(s));
    const m = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function renderFloatingBar() {
    const bar = document.getElementById('floating-timer-bar');
    if (!bar) return;
    if (!state.active) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');

    const phase = state.phases[state.phaseIndex] || { name: state.title, sec: state.phaseTotalSec, tone: 'teal' };
    const badge = document.getElementById('ft-badge');
    const phaseEl = document.getElementById('ft-phase');
    const countEl = document.getElementById('ft-countdown');
    const cycleEl = document.getElementById('ft-cycle');
    const fillEl = document.getElementById('ft-progress-fill');
    const playBtn = document.getElementById('ft-play-btn');

    if (badge) {
      badge.textContent = state.mode.toUpperCase();
      badge.className = `badge badge-${phase.tone || 'teal'}`;
    }
    if (phaseEl) phaseEl.textContent = phase.name;
    if (countEl) countEl.textContent = formatSec(state.remainingSec);
    if (cycleEl) {
      cycleEl.textContent = state.totalCycles > 1 ? `Rep ${state.cycle}/${state.totalCycles}` : '';
    }
    if (fillEl) {
      const pct = state.phaseTotalSec > 0 ? Math.max(0, (state.remainingSec / state.phaseTotalSec) * 100) : 0;
      fillEl.style.width = `${pct}%`;
    }
    if (playBtn) {
      playBtn.innerHTML = state.paused ? '<i data-lucide="play"></i>' : '<i data-lucide="pause"></i>';
      if (global.lucide) global.lucide.createIcons({ attrs: {}, nameAttr: 'data-lucide' });
    }
  }

  function tick() {
    if (!state.active || state.paused) return;
    state.remainingSec -= 1;

    // 3-2-1 warning ticks for long holds/rests
    if (state.remainingSec > 0 && state.remainingSec <= 3 && state.phaseTotalSec >= 8) {
      beep(520, 70, 'sine', 0.1);
    }

    if (state.remainingSec <= 0) {
      // Advance to next phase or cycle
      if (state.phaseIndex + 1 < state.phases.length) {
        state.phaseIndex += 1;
        const nextP = state.phases[state.phaseIndex];
        state.remainingSec = nextP.sec;
        state.phaseTotalSec = nextP.sec;
        beep(780, 140, 'triangle', 0.2);
        buzz([60]);
      } else if (state.cycle < state.totalCycles) {
        state.cycle += 1;
        state.phaseIndex = 0;
        const nextP = state.phases[0];
        state.remainingSec = nextP.sec;
        state.phaseTotalSec = nextP.sec;
        beep(880, 160, 'triangle', 0.22);
        buzz([60, 40, 60]);
      } else {
        // Finished entire preset
        beep(980, 220, 'sine', 0.24);
        setTimeout(() => beep(1240, 280, 'sine', 0.24), 220);
        buzz([120, 60, 160]);
        stop();
        window.dispatchEvent(new CustomEvent('kineticos:timer-done', { detail: { mode: state.mode, title: state.title } }));
        return;
      }
    }
    renderFloatingBar();
  }

  function startPreset({ mode = 'rest', title = 'Rest', cycles = 1, phases = [] }) {
    if (!phases.length) return;
    clearInterval(intervalId);
    ensureAudio();
    requestWakeLock();

    state.active = true;
    state.paused = false;
    state.mode = mode;
    state.title = title;
    state.phases = phases;
    state.phaseIndex = 0;
    state.cycle = 1;
    state.totalCycles = Math.max(1, cycles);
    state.remainingSec = phases[0].sec;
    state.phaseTotalSec = phases[0].sec;

    beep(660, 100, 'sine', 0.15);
    renderFloatingBar();
    intervalId = setInterval(tick, 1000);
  }

  function startRest(seconds = 60, label = 'Rest') {
    const sec = Math.max(5, Number(seconds) || 60);
    startPreset({
      mode: 'rest',
      title: label,
      cycles: 1,
      phases: [{ name: label, sec, tone: 'teal' }]
    });
  }

  function adjustSeconds(delta) {
    if (!state.active) return;
    state.remainingSec = Math.max(1, state.remainingSec + delta);
    if (state.remainingSec > state.phaseTotalSec) {
      state.phaseTotalSec = state.remainingSec;
    }
    renderFloatingBar();
  }

  function togglePause() {
    if (!state.active) return;
    state.paused = !state.paused;
    renderFloatingBar();
  }

  function stop() {
    clearInterval(intervalId);
    intervalId = null;
    state.active = false;
    state.paused = false;
    releaseWakeLock();
    renderFloatingBar();
  }

  // --- Workout Session Elapsed Clock (FitNotes Header Timer) ---
  function startWorkoutClock() {
    if (workoutClock.running) return;
    workoutClock.running = true;
    workoutClock.startTs = Date.now() - workoutClock.elapsedSec * 1000;
    const btn = document.getElementById('btn-workout-timer');
    if (btn) btn.classList.remove('hidden');
    updateWorkoutClockUI();
    clearInterval(workoutTimerId);
    workoutTimerId = setInterval(updateWorkoutClockUI, 1000);
  }

  function pauseWorkoutClock() {
    if (!workoutClock.running) return;
    workoutClock.elapsedSec = Math.floor((Date.now() - workoutClock.startTs) / 1000);
    workoutClock.running = false;
    clearInterval(workoutTimerId);
    updateWorkoutClockUI();
  }

  function resetWorkoutClock() {
    clearInterval(workoutTimerId);
    workoutClock.running = false;
    workoutClock.startTs = null;
    workoutClock.elapsedSec = 0;
    const btn = document.getElementById('btn-workout-timer');
    if (btn) btn.classList.add('hidden');
    updateWorkoutClockUI();
  }

  function getWorkoutElapsedSec() {
    if (workoutClock.running && workoutClock.startTs) {
      return Math.floor((Date.now() - workoutClock.startTs) / 1000);
    }
    return workoutClock.elapsedSec;
  }

  function updateWorkoutClockUI() {
    const el = document.getElementById('workout-timer-display');
    if (!el) return;
    const total = getWorkoutElapsedSec();
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    el.textContent = h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  global.TimerEngine = {
    state,
    startPreset,
    startRest,
    adjustSeconds,
    togglePause,
    stop,
    formatSec,
    startWorkoutClock,
    pauseWorkoutClock,
    resetWorkoutClock,
    getWorkoutElapsedSec
  };
})(window);
