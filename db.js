/* ==========================================================================
   KineticOS — IndexedDB Engine (Dexie.js) + 100% Editable Seed & Portability
   Zero hardcoded rules. Every entity is a standard mutable database record.
   ========================================================================== */

(function (global) {
  'use strict';

  const db = new Dexie('KineticOS_DB');

  db.version(1).stores({
    meta: 'key',
    categories: 'id, name, sortOrder',
    exercises: 'id, name, categoryId, isFavorite, linkGroupId, lastUsed',
    routines: 'id, name, sortOrder',
    workouts: 'date',
    sets: 'id, date, exerciseId, sortOrder, [date+exerciseId]',
    bodyMetrics: 'id, name, group, sortOrder',
    bodyLogs: 'id, metricId, date, [metricId+date]',
    goals: 'id, exerciseId, metricType, achieved',
    phases: 'id, sortOrder',
    matchProtocols: 'id, name',
    bands: 'id, name, sortOrder',
    qualityTags: 'id, label, sortOrder',
    mediaBlobs: 'id, exerciseId',
    snapshots: 'id, createdAt'
  });

  db.version(2).stores({
    meta: 'key',
    categories: 'id, name, sortOrder',
    exercises: 'id, name, categoryId, isFavorite, linkGroupId, lastUsed',
    routines: 'id, name, sortOrder',
    workouts: 'date',
    sessions: 'id, date, startedAt, endedAt',
    sets: 'id, date, exerciseId, sortOrder, [date+exerciseId]',
    bodyMetrics: 'id, name, group, sortOrder',
    bodyLogs: 'id, metricId, date, [metricId+date]',
    goals: 'id, exerciseId, metricType, achieved',
    phases: 'id, sortOrder',
    matchProtocols: 'id, name',
    bands: 'id, name, sortOrder',
    qualityTags: 'id, label, sortOrder',
    mediaBlobs: 'id, exerciseId',
    snapshots: 'id, createdAt'
  });

  db.version(3).stores({
    meta: 'key',
    categories: 'id, name, sortOrder',
    exercises: 'id, name, categoryId, isFavorite, linkGroupId, lastUsed',
    routines: 'id, name, sortOrder',
    workouts: 'date',
    sessions: 'id, date, startedAt, endedAt',
    sets: 'id, date, exerciseId, sortOrder, [date+exerciseId]',
    bodyMetrics: 'id, name, group, sortOrder',
    bodyLogs: 'id, metricId, date, [metricId+date]',
    goals: 'id, exerciseId, metricType, achieved',
    phases: 'id, sortOrder',
    matchProtocols: 'id, name',
    bands: 'id, name, sortOrder',
    qualityTags: 'id, label, sortOrder',
    equipment: 'id, name, category, status, sortOrder',
    threads: 'id, name, group, status, sortOrder',
    dayEntries: 'id, date, threadId, kind, pinned, audited, createdAt',
    mediaBlobs: 'id, exerciseId',
    snapshots: 'id, createdAt'
  });

  // Helper: UUID & Date utilities
  const uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const todayISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Default Editable UI & App Configuration
  const DEFAULT_UI_CONFIG = {
    appName: 'KineticOS',
    accentColor: '#14B8A6',
    density: 'comfortable', // comfortable | compact
    borderRadius: 12,
    weightUnit: 'kg',
    distanceUnit: 'm',
    defaultIncrement: 2.5,
    barbellWeight: 20,
    plates: [
      { weight: 25, count: 2, color: '#EF4444' },
      { weight: 20, count: 2, color: '#3B82F6' },
      { weight: 15, count: 2, color: '#F59E0B' },
      { weight: 10, count: 2, color: '#22C55E' },
      { weight: 5, count: 4, color: '#E2E8F0' },
      { weight: 2.5, count: 4, color: '#94A3B8' },
      { weight: 1.25, count: 4, color: '#64748B' }
    ],
    anchorMode: 'card', // 'card' (pinned top card) | 'log' (insert as regular sets) | 'off'
    showPhaseWidget: true,
    showMatchBanner: true,
    showSetCheckboxes: true,
    autoStartRestTimer: true,
    autoSelectNextSet: true,
    workoutTimerAutoStart: false,
    prPrecedence: true,
    showPhasesSubtab: true,
    progressSubtabs: {
      'calendar-view': true,
      'graphs-view': true,
      'prs-view': true,
      'breakdown-view': true,
      'symmetry-view': true
    },
    setFields: {
      setType: true,
      rir: true,
      band: true,
      qualityTags: true,
      previousInline: true,
      commentIcon: true
    },
    navTabs: [
      { id: 'log', label: 'Log', icon: 'clipboard-list', visible: true },
      { id: 'routines', label: 'Routines', icon: 'layers', visible: true },
      { id: 'atlas', label: 'Atlas', icon: 'accessibility', visible: true },
      { id: 'analytics', label: 'Progress', icon: 'trending-up', visible: true },
      { id: 'body', label: 'Body', icon: 'ruler', visible: true },
      { id: 'ai', label: 'AI Hub', icon: 'sparkles', visible: true },
      { id: 'settings', label: 'Settings', icon: 'sliders', visible: true }
    ]
  };

  // ==========================================================================
  // SEED DATA — Clinical Rebuild Dossier + General Athletics (100% Editable)
  // ==========================================================================
  const SEED_CATEGORIES = [
    { id: 'cat_anchor', name: 'Sensory-Motor Anchor', color: '#14B8A6', sortOrder: 1 },
    { id: 'cat_upper', name: 'Upper Strength & Scapula', color: '#38BDF8', sortOrder: 2 },
    { id: 'cat_aesthetics', name: 'Aesthetics & Core', color: '#A855F7', sortOrder: 3 },
    { id: 'cat_lower', name: 'Lower & Midline', color: '#F59E0B', sortOrder: 4 },
    { id: 'cat_tendon', name: 'Tendon & Durability', color: '#22C55E', sortOrder: 5 },
    { id: 'cat_arm', name: 'Arm Swing & Cuff', color: '#EC4899', sortOrder: 6 },
    { id: 'cat_sport', name: 'Volleyball & Conditioning', color: '#F97316', sortOrder: 7 }
  ];

  const SEED_BANDS = [
    { id: 'band_yellow', name: 'Yellow (Light)', kgEstimate: 7, color: '#FACC15', sortOrder: 1 },
    { id: 'band_red', name: 'Red (Medium-Light)', kgEstimate: 15, color: '#EF4444', sortOrder: 2 },
    { id: 'band_black', name: 'Black (Medium)', kgEstimate: 25, color: '#64748B', sortOrder: 3 },
    { id: 'band_purple', name: 'Purple (Heavy)', kgEstimate: 35, color: '#A855F7', sortOrder: 4 },
    { id: 'band_mini', name: 'Mini-Band (Glute)', kgEstimate: 10, color: '#14B8A6', sortOrder: 5 }
  ];

  const SEED_QUALITY_TAGS = [
    { id: 'qt_clean', label: 'Clean', tone: 'success', sortOrder: 1 },
    { id: 'qt_2rir', label: '2 RIR', tone: 'teal', sortOrder: 2 },
    { id: 'qt_pelvic', label: 'Pelvic Shift', tone: 'amber', sortOrder: 3 },
    { id: 'qt_valgus', label: 'R Knee Valgus', tone: 'danger', sortOrder: 4 },
    { id: 'qt_shrug', label: 'Trap Shrug', tone: 'amber', sortOrder: 5 },
    { id: 'qt_arch', label: 'Arch Drop', tone: 'danger', sortOrder: 6 },
    { id: 'qt_toe', label: 'Toe Curl', tone: 'amber', sortOrder: 7 }
  ];

  const makeEx = (obj) => ({
    isFavorite: false,
    weightIncrement: 2.5,
    defaultRestSec: 60,
    unilateralMode: 'bilateral', // 'bilateral' | 'split_lr' | 'linked'
    linkGroupId: null,
    tracking: { weight: true, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: false, rpe: false, custom: false },
    customUnit: 'cm',
    timerPreset: null,
    equipmentIds: [],
    primaryMuscles: [],
    secondaryMuscles: [],
    dossier: { setup: '', execution: '', why: '', whyNot: '', mistake: '', target: '' },
    media: null, // { type: 'youtube'|'url'|'blob', value: string, blobId?: string }
    lastUsed: null,
    ...obj
  });

  const SEED_EXERCISES = [
    // --- DAILY 8-MIN ANCHOR ---
    makeEx({
      id: 'ex_a1', name: '90/90 Wall Breathing with Right Arm Reach', categoryId: 'cat_anchor',
      defaultRestSec: 45,
      tracking: { weight: false, reps: false, band: false, distance: false, time: false, hold: false, breaths: true, rir: false },
      timerPreset: {
        mode: 'breathing', label: '4s In / 7s Out / 2s Hold', cycles: 5,
        phases: [
          { name: 'Inhale (Upper R Chest)', sec: 4, tone: 'info' },
          { name: 'Forceful Exhale (Ribs Down)', sec: 7, tone: 'teal' },
          { name: 'Empty Hold', sec: 2, tone: 'amber' }
        ]
      },
      primaryMuscles: ['hamstrings', 'obliques', 'serratus_anterior'],
      secondaryMuscles: ['transverse_abdominis', 'adductor_magnus'],
      dossier: {
        target: '3x5 breaths | Rest 45s',
        setup: 'Lie on back, feet flat on wall, hips/knees at 90°, block between knees.',
        execution: 'Drag left heel down (tucking tailbone, flattening low back) → gentle squeeze on block → reach right arm to ceiling until shoulder blade protracts → inhale 4s into upper right chest → exhale forcefully 6-8s until ribs depress → hold empty 2s.',
        why: 'Repositions the left pelvis, activates left hamstring/oblique, expands right ribcage.',
        whyNot: 'Static stretching gives only minutes of relief before rebound tone returns.',
        mistake: 'Arching the lower back or shrugging the left shoulder during the reach.'
      }
    }),
    makeEx({
      id: 'ex_a2', name: 'Left-Sidelying Adductor Knee Shift', categoryId: 'cat_anchor',
      defaultRestSec: 30, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'interval', label: '3s Squeeze / 1s Relax', cycles: 8,
        phases: [
          { name: 'Slide & Squeeze Towel', sec: 3, tone: 'teal' },
          { name: 'Relax (Hold Position)', sec: 1, tone: 'info' }
        ]
      },
      primaryMuscles: ['adductor_magnus'],
      secondaryMuscles: ['obliques', 'psoas'],
      dossier: {
        target: '2x8-10 reps/side',
        setup: 'Lie on left side, hips/knees at 90°, towel between knees.',
        execution: 'Keep pelvis perpendicular to floor → press inner left foot down → slide left knee back relative to right → squeeze towel 3s → relax 1s without losing position.',
        why: 'Retracts the tilted left innominate, seats the left femoral head, strengthens deep adductor magnus.',
        whyNot: 'Passive hip flexor stretching triggers protective rebound tone.',
        mistake: 'Rolling the top hip backward instead of gliding the femur back in the socket.'
      }
    }),
    makeEx({
      id: 'ex_a3', name: 'Right Short Foot Isometric Hold', categoryId: 'cat_anchor',
      defaultRestSec: 30,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'interval', label: '5s Dome / 2s Release', cycles: 8,
        phases: [
          { name: 'Dome Medial Arch (Tripod)', sec: 5, tone: 'teal' },
          { name: 'Slow Release', sec: 2, tone: 'info' }
        ]
      },
      primaryMuscles: ['intrinsic_foot', 'tibialis_posterior'],
      secondaryMuscles: ['plantar_fascia', 'soleus'],
      dossier: {
        target: '3x8 reps x 5s holds | Rest 30s',
        setup: 'Sit upright, right foot flat, knee at 90°, barefoot.',
        execution: 'Keep toes long and flat → pull ball of big toe back toward heel (dome the arch) → hold tripod contact 5s → release over 2s.',
        why: 'Rebuilds abductor hallucis, flexor hallucis brevis, and posterior tibialis to stop arch collapse and tibial internal rotation.',
        whyNot: 'Towel scrunches over-recruit long toe flexors and cause toe curling.',
        mistake: 'Curling the toes or lifting the ball of the big toe off the floor.'
      }
    }),

    // --- MONDAY: AESTHETICS & CORE REALIGNMENT ---
    makeEx({
      id: 'ex_m1', name: 'Band Chest Press with Full Protraction', categoryId: 'cat_aesthetics',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['pec_major', 'serratus_anterior'],
      secondaryMuscles: ['deltoid_ant', 'triceps_brachii'],
      dossier: {
        target: '2x10-12 | Rest 60s',
        setup: 'Band anchored behind back at mid-chest; overhand grip, elbows at 90°.',
        execution: 'Press to full extension → push hands 2" further to protract shoulder blades → hold 1s → lower over 3s.',
        why: 'Activates serratus anterior to lift the low right scapula.',
        whyNot: 'Right-shift push-ups tighten the right anterior shoulder, worsening clavicle pull-down.',
        mistake: 'Shrugging shoulders toward ears — keep traps depressed.'
      }
    }),
    makeEx({
      id: 'ex_m2', name: 'Left-Hand Suitcase Carry', categoryId: 'cat_aesthetics',
      defaultRestSec: 60,
      tracking: { weight: true, reps: false, band: false, distance: true, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['ql', 'obliques'],
      secondaryMuscles: ['erector_spinae', 'forearm_flexors', 'glute_med'],
      dossier: {
        target: '3x30m (12-20kg Left Hand) | Rest 60s',
        setup: 'Moderate-heavy DB/KB (12-20kg) in left hand only.',
        execution: 'Brace core → torso vertical, no leaning → walk heel-to-toe → keep right shoulder level with left.',
        why: 'Forces right QL/obliques to contract isometrically, signaling right erectors to stop over-firing.',
        whyNot: 'Symmetrical crunches pull flared/depressed ribs down unevenly, reinforcing torsion.',
        mistake: 'Letting the left shoulder drop toward the weight.'
      }
    }),
    makeEx({
      id: 'ex_m3', name: 'Resistance Band Biceps Curls', categoryId: 'cat_aesthetics',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['biceps_brachii'],
      secondaryMuscles: ['forearm_flexors', 'biceps_tendon'],
      dossier: {
        target: '2x10-12 | Rest 45s',
        setup: 'Stand on band, palms forward.',
        execution: 'Elbows pinned to ribs → curl up 1s → lower 3s to full extension.',
        why: 'Builds arm volume while keeping shoulders neutral.',
        whyNot: 'Heavy barbell curls lock wrist/forearm angle and trigger uneven shrugging in a torsioned torso.',
        mistake: 'Leaning back during the curl.'
      }
    }),
    makeEx({
      id: 'ex_m4', name: 'Overhead Band Triceps Extensions', categoryId: 'cat_aesthetics',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['triceps_brachii'],
      secondaryMuscles: ['serratus_anterior'],
      dossier: {
        target: '2x12-15 | Rest 45s',
        setup: 'Band anchored waist-height behind you, elbows overhead bent 90°.',
        execution: 'Ribcage down → extend elbows straight up → return over 3s.',
        why: 'Stretches triceps long head, promotes thoracic extension without lumbar arch.',
        whyNot: 'Dips create heavy anterior shoulder shear that belongs on strength day.',
        mistake: 'Elbows flaring outward — keep pointing forward.'
      }
    }),
    makeEx({
      id: 'ex_m5', name: 'Band Lateral Raises with Scaption Flare', categoryId: 'cat_aesthetics',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['deltoid_lat'],
      secondaryMuscles: ['supraspinatus', 'serratus_anterior'],
      dossier: {
        target: '2x12-15 | Rest 45s',
        setup: 'Stand on band, neutral grip at sides.',
        execution: 'Raise 30-45° forward of side-plane to collarbone height → lower 2s.',
        why: 'Scaption plane avoids impingement on the depressed right shoulder.',
        whyNot: 'Direct side raises pinch supraspinatus on a depressed shoulder.',
        mistake: 'Shrugging traps to lift — drive from elbows/delts.'
      }
    }),
    makeEx({
      id: 'ex_m6', name: 'Hanging Posterior Pelvic Tilt Leg Raises', categoryId: 'cat_aesthetics',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['rectus_abdominis', 'obliques'],
      secondaryMuscles: ['forearm_flexors', 'lats'],
      dossier: {
        target: '2x8-10 | Rest 60s',
        setup: 'Hang from bar, overhand shoulder-width grip.',
        execution: 'Tuck tailbone (posterior tilt) → draw knees to chest → hold 1s → lower 3s before arching.',
        why: 'Trains abs to pull the tilted left pelvis back to neutral.',
        whyNot: 'Floor sit-ups are psoas-driven and worsen anterior tilt.',
        mistake: 'Swinging for momentum — stay stationary.'
      }
    }),

    // --- TUESDAY: UPPER BODY STRENGTH & SCAPULAR DECOUPLING ---
    makeEx({
      id: 'ex_t1', name: 'Neutral-Grip Pull-Ups', categoryId: 'cat_upper', isFavorite: true,
      defaultRestSec: 90,
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['lats', 'lower_trap'],
      secondaryMuscles: ['biceps_brachii', 'rhomboids', 'mid_trap'],
      dossier: {
        target: '3x to 2 RIR | Rest 90s',
        setup: 'Parallel handles, full dead-hang.',
        execution: 'Depress/retract scapula → drive elbows down to hips → pause 1s → lower 3-4s.',
        why: 'Trains symmetrical lat/lower-trap recruitment in a joint-friendly position.',
        whyNot: 'Wide pronated pull-ups force the right shoulder into internal rotation under load.',
        mistake: 'Kipping — keep torso motionless.'
      }
    }),
    makeEx({
      id: 'ex_t2', name: 'Parallel Bar Dips (Capped Depth)', categoryId: 'cat_upper', isFavorite: true,
      defaultRestSec: 90,
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['pec_major', 'triceps_brachii'],
      secondaryMuscles: ['deltoid_ant', 'serratus_anterior'],
      dossier: {
        target: '2-3x to 2 RIR | Rest 90s',
        setup: 'Locked-out top, torso inclined ~15°, elbows tucked.',
        execution: 'Keep shoulder blades slightly protracted/neutral → lower 3s stopping 15-20° ABOVE parallel → press back to lockout.',
        why: 'Builds pressing power symmetrically.',
        whyNot: 'Elevated backpack push-ups create uneven bodyweight loading that aggravates right chest tightness.',
        mistake: 'Dropping to full parallel or letting the right shoulder dump forward.'
      }
    }),
    makeEx({
      id: 'ex_t3', name: 'Push-Up Plus on Floor', categoryId: 'cat_upper',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['serratus_anterior', 'pec_major'],
      secondaryMuscles: ['triceps_brachii', 'rectus_abdominis'],
      dossier: {
        target: '2x8-10 | Rest 60s',
        setup: 'Standard plank position.',
        execution: 'Lower 2s → press up → "Plus": push further, spreading shoulder blades, hold 2s.',
        why: 'Trains serratus anterior to upwardly rotate the depressed right scapula.',
        whyNot: 'Handstand push-ups load the cervical spine asymmetrically on uneven shoulders.',
        mistake: 'Bending elbows during the "Plus."'
      }
    }),
    makeEx({
      id: 'ex_t4', name: 'Standing Band Overhead Press', categoryId: 'cat_upper',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['deltoid_ant', 'lower_trap', 'serratus_anterior'],
      secondaryMuscles: ['triceps_brachii', 'upper_trap'],
      dossier: {
        target: '2x8-10 | Rest 60s',
        setup: 'Stand on band, neutral grip at collarbone.',
        execution: 'Brace core → press overhead → reach up, letting scapula elevate/rotate → lower 3s.',
        why: 'Recruits lower trap/serratus to lift the depressed right shoulder girdle.',
        whyNot: 'Heavy DB press has a poorer strength curve for an asymmetric frame.',
        mistake: 'Hyperextending the low back.'
      }
    }),
    makeEx({
      id: 'ex_t5', name: 'Split-Angle Band External Rotation (0° & 90/90 Eccentric)', categoryId: 'cat_upper',
      defaultRestSec: 45, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: false },
      timerPreset: {
        mode: 'tempo', label: '1s Out / 1s Pause / 4s Eccentric', cycles: 10,
        phases: [
          { name: 'Rotate Out', sec: 1, tone: 'info' },
          { name: 'Pause', sec: 1, tone: 'amber' },
          { name: 'Strict 4s Negative', sec: 4, tone: 'teal' }
        ]
      },
      primaryMuscles: ['infraspinatus', 'teres_minor', 'rotator_cuff_tendon'],
      secondaryMuscles: ['deltoid_post', 'lower_trap'],
      dossier: {
        target: '2x10/side | Rest 45s',
        setup: 'Band at elbow/shoulder height. Set 1 at 0° rib-pinned (towel); Set 2 at 90/90 hitting height.',
        execution: 'Rotate out 1s → pause 1s → resist inward pull over strict 4s negative.',
        why: 'Centers the humeral head at both resting posture (0°) and overhead spiking elevation (90/90) to prevent pinching.',
        whyNot: '0°-only rotations leave the cuff untrained at the overhead 90° spiking deceleration angle.',
        mistake: 'Letting the elbow drop below shoulder height on Set 2 or arching the lower back.'
      }
    }),
    makeEx({
      id: 'ex_t6', name: 'Pull-Up Mid-Range Isometric Hangs', categoryId: 'cat_upper',
      defaultRestSec: 60,
      tracking: { weight: false, reps: false, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'hold', label: '20s Mid-Range Hold', cycles: 1,
        phases: [
          { name: 'Get Set', sec: 5, tone: 'info' },
          { name: 'Hold 90° Elbows', sec: 20, tone: 'teal' }
        ]
      },
      primaryMuscles: ['mid_trap', 'lower_trap', 'lats'],
      secondaryMuscles: ['biceps_brachii', 'forearm_flexors'],
      dossier: {
        target: '2x15-20s | Rest 60s',
        setup: 'Neutral/overhand grip.',
        execution: 'Pull halfway (elbows 90°) → hold, blades down/back, chest open → drop safely at 20s.',
        why: 'Builds static endurance in mid/lower trap and lats for long matches.',
        whyNot: 'Max-rep pull-ups collapse the low shoulder at failure, training left-trap compensation.',
        mistake: 'Tucking chin and hunching.'
      }
    }),

    // --- WEDNESDAY: VOLLEYBALL + TENDON DURABILITY ---
    makeEx({
      id: 'ex_w2', name: 'Wall Sit with Symmetrical Heel Drive', categoryId: 'cat_tendon',
      defaultRestSec: 60,
      tracking: { weight: false, reps: false, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'hold', label: '45s Patellar Iso Hold', cycles: 1,
        phases: [
          { name: 'Prep', sec: 5, tone: 'info' },
          { name: 'Hold (60% R Heel Drive)', sec: 45, tone: 'teal' }
        ]
      },
      primaryMuscles: ['quads', 'patellar_tendon'],
      secondaryMuscles: ['glute_max', 'glute_med'],
      dossier: {
        target: '2x45s | Rest 60s',
        setup: 'Back against wall, hips/knees at 80-90°.',
        execution: 'Flatten low back → drive 60% pressure through right heel/outer foot → knee tracks over 2nd toe.',
        why: 'Isometric hold builds patellar tendon resilience without shear.',
        whyNot: 'Wednesday plyometrics degrade tissue before Thursday after court landings.',
        mistake: 'Right knee drifting inward.'
      }
    }),
    makeEx({
      id: 'ex_w3', name: 'Seated Bent-Knee Calf Hold (Soleus)', categoryId: 'cat_tendon',
      defaultRestSec: 45,
      tracking: { weight: true, reps: false, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'hold', label: '45s Soleus Hold', cycles: 1,
        phases: [
          { name: 'Prep', sec: 3, tone: 'info' },
          { name: 'Hold 1" Above Parallel', sec: 45, tone: 'teal' }
        ]
      },
      primaryMuscles: ['soleus', 'achilles_tendon'],
      secondaryMuscles: ['tibialis_posterior'],
      dossier: {
        target: '2x45s | Rest 45s',
        setup: 'Seated, knees at 90°, balls of feet on a block.',
        execution: 'Raise heels 1" above parallel, hold static 45s.',
        why: 'Bent knee isolates soleus, the deep ankle stabilizer for landings.',
        whyNot: 'Standing calf bounces stress Achilles insertion without endurance benefit.',
        mistake: 'Dropping heels below the block.'
      }
    }),
    makeEx({
      id: 'ex_w4', name: 'Single-Leg Straight-Knee Calf Hold (Gastrocnemius)', categoryId: 'cat_tendon',
      defaultRestSec: 30, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: false, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'hold', label: '30s Gastroc Hold', cycles: 1,
        phases: [
          { name: 'Prep', sec: 3, tone: 'info' },
          { name: 'Hold 75% Height', sec: 30, tone: 'teal' }
        ]
      },
      primaryMuscles: ['gastrocnemius', 'achilles_tendon'],
      secondaryMuscles: ['intrinsic_foot', 'plantar_fascia'],
      dossier: {
        target: '2x30s/leg | Rest 30s',
        setup: 'One leg on a step edge, knee locked.',
        execution: 'Rise to ~75% max calf height, hold static; on right leg, keep weight over 1st metatarsal.',
        why: 'Loads gastrocnemius/Achilles for jump stiffness.',
        whyNot: '',
        mistake: 'Weight rolling to the outside edge of the right foot.'
      }
    }),
    makeEx({
      id: 'ex_w5', name: '90/90 Seated Hip Rotations + Right Thoracic Open-Book', categoryId: 'cat_tendon',
      defaultRestSec: 30,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['deep_hip_rotators', 'obliques'],
      secondaryMuscles: ['glute_med', 'pec_minor'],
      dossier: {
        target: '1x8/side + 1x6 | Rest 30s',
        setup: '90/90 seated position, then lie on left side with knees bent at 90°.',
        execution: 'Complete 8/side seated 90/90 switches. Immediately lie on left side → rotate right arm/ribcage open toward floor behind you → exhale 6s at end-range → return.',
        why: 'Mobilizes hip capsules and unlocks the blocked ~45° right thoracic rotation so the right shoulder does not hyper-extend during spike cocking.',
        whyNot: 'Cossack squats collapse the right arch/knee under lateral loading.',
        mistake: 'Forcing the right arm to the floor by overarching the low back instead of rotating the ribs.'
      }
    }),
    makeEx({
      id: 'ex_w6', name: 'Reverse Plank Hold', categoryId: 'cat_tendon',
      defaultRestSec: 45,
      tracking: { weight: false, reps: false, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'hold', label: '25s Reverse Plank', cycles: 1,
        phases: [
          { name: 'Prep', sec: 3, tone: 'info' },
          { name: 'Hold Straight Line', sec: 25, tone: 'teal' }
        ]
      },
      primaryMuscles: ['glute_max', 'hamstrings', 'erector_spinae'],
      secondaryMuscles: ['deltoid_post', 'mid_trap'],
      dossier: {
        target: '2x20-30s | Rest 45s',
        setup: 'Seated, hands behind hips.',
        execution: 'Drive heels down, press hips up to a straight line, blades down/back.',
        why: 'Strengthens posterior chain in extension while opening the chest.',
        whyNot: '',
        mistake: 'Hips sagging or head dropping back.'
      }
    }),
    makeEx({
      id: 'ex_w7', name: 'Ankle Dorsiflexion Wall Rocks', categoryId: 'cat_tendon',
      defaultRestSec: 30, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['soleus', 'achilles_tendon'],
      secondaryMuscles: ['tibialis_anterior'],
      dossier: {
        target: '1x10/side | Rest 30s',
        setup: 'Split stance facing wall, front foot 4-5" away.',
        execution: 'Heel glued down, knee drives to touch wall over 2nd toe, hold 1s, rock back.',
        why: 'Preserves symmetrical dorsiflexion for squat depth.',
        whyNot: '',
        mistake: 'Heel lifting — move closer to the wall.'
      }
    }),
    makeEx({
      id: 'ex_w8', name: 'Controlled Wrist Push-Ups (Wall or Floor)', categoryId: 'cat_tendon',
      defaultRestSec: 30,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['forearm_flexors', 'forearm_extensors', 'wrist_extensor_tendon'],
      secondaryMuscles: [],
      dossier: {
        target: '2x10 | Rest 30s',
        setup: 'Palms flat at shoulder height (wall) or hands/knees (floor).',
        execution: 'Roll up onto knuckles/fingers, lower over 2s.',
        why: 'Builds wrist/forearm resilience for blocking and setting impacts.',
        whyNot: '',
        mistake: 'Thumb rolling away, rushing the movement.'
      }
    }),

    // --- THURSDAY: LOWER BODY STRENGTH & MIDLINE LOADING ---
    makeEx({
      id: 'ex_th1', name: 'Banded Centered Goblet / Backpack Front Squat', categoryId: 'cat_lower', isFavorite: true,
      defaultRestSec: 90,
      tracking: { weight: true, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: true },
      timerPreset: {
        mode: 'tempo', label: 'Tempo 3-1-1-0', cycles: 8,
        phases: [
          { name: 'Descend (Centered)', sec: 3, tone: 'info' },
          { name: 'Bottom Pause', sec: 1, tone: 'amber' },
          { name: 'Drive Up Evenly', sec: 1, tone: 'teal' }
        ]
      },
      primaryMuscles: ['quads', 'glute_max', 'glute_med'],
      secondaryMuscles: ['patellar_tendon', 'rectus_abdominis', 'intrinsic_foot'],
      dossier: {
        target: '3x8 | Tempo 3-1-1-0 | Rest 90s',
        setup: 'Mini-band above knees, weight held at chest, mirror facing.',
        execution: 'Dome right foot arch → knees out into band → descend 3s watching beltline stays centered → pause 1s → drive up evenly.',
        why: 'Band + mirror feedback prevents the default leftward pelvic shift.',
        whyNot: 'Barbell back squats hide lateral shift in a rear-loaded position.',
        mistake: 'Dropping too fast — the 3s descent is required.'
      }
    }),
    makeEx({
      id: 'ex_th2', name: 'Right-Leg Kickstand Squat (B-Stance)', categoryId: 'cat_lower',
      defaultRestSec: 60, unilateralMode: 'linked', linkGroupId: 'grp_unilateral_quad',
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['quads', 'glute_med', 'glute_max'],
      secondaryMuscles: ['intrinsic_foot', 'patellar_tendon'],
      dossier: {
        target: '3x8 | Rest 60s',
        setup: '85% weight on right foot, left foot back as a kickstand.',
        execution: 'Establish tripod foot → lower 3s → knee tracks over 2nd/3rd toe (stop if it caves) → drive up through heel/midfoot.',
        why: 'Removes balance instability so the right foot/glute relearn tracking.',
        whyNot: 'Pistol squats force immediate valgus on an unstable arch.',
        mistake: 'Shifting weight onto the rear kickstand foot.'
      }
    }),
    makeEx({
      id: 'ex_th3', name: 'Left-Leg Bulgarian Split Squat', categoryId: 'cat_lower',
      defaultRestSec: 60, unilateralMode: 'linked', linkGroupId: 'grp_unilateral_quad',
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['quads', 'glute_max'],
      secondaryMuscles: ['hamstrings', 'glute_med'],
      dossier: {
        target: '2x8 | Rest 60s',
        setup: 'Rear foot elevated on bench, left foot forward.',
        execution: 'Lower rear knee 3s, shin vertical, torso upright → drive through left heel.',
        why: 'Maintains left-leg strength without reinforcing right-leg compensation.',
        whyNot: '',
        mistake: 'Pushing through the front toes instead of the heel.'
      }
    }),
    makeEx({
      id: 'ex_th4', name: 'Nordic Hamstring Eccentric Curls', categoryId: 'cat_lower',
      defaultRestSec: 90,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['hamstrings'],
      secondaryMuscles: ['glute_max', 'gastrocnemius'],
      dossier: {
        target: '2x5 | Rest 90s',
        setup: 'Kneeling, ankles anchored.',
        execution: 'Straight line knees-hips-shoulders → lower torso as slowly as possible → catch with hands → push back up.',
        why: 'Builds eccentric hamstring strength for approach-jump deceleration.',
        whyNot: 'Machine leg curls are open chain with no pelvic stability demand.',
        mistake: 'Bending at the hips during descent.'
      }
    }),
    makeEx({
      id: 'ex_th5', name: 'Right-Leg Weighted Hip Thrust', categoryId: 'cat_lower',
      defaultRestSec: 60,
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['glute_max'],
      secondaryMuscles: ['hamstrings', 'glute_med'],
      dossier: {
        target: '2x8-10 | Rest 60s',
        setup: 'Upper back on bench, weight on hips, right foot planted, left leg lifted.',
        execution: 'Drive right heel down → extend hips to a straight line → squeeze 2s → lower 2s.',
        why: 'Directly recruits right glute max without balance demand.',
        whyNot: '',
        mistake: 'Arching the low back instead of extending the hip.'
      }
    }),
    makeEx({
      id: 'ex_th6', name: 'Deficit Calf Raise with Tennis Ball Squeeze', categoryId: 'cat_lower',
      defaultRestSec: 60,
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: true },
      primaryMuscles: ['gastrocnemius', 'soleus', 'tibialis_posterior'],
      secondaryMuscles: ['achilles_tendon', 'intrinsic_foot'],
      dossier: {
        target: '3x12 | Tempo 3-1-1-0 | Rest 60s',
        setup: 'Balls of feet on a step, tennis ball between heels.',
        execution: 'Maintain ball squeeze → lower 3s into stretch → drive up onto toes → hold 1s.',
        why: 'Ball squeeze keeps the calcaneus neutral, correcting eversion.',
        whyNot: 'Standard calf raises let the right heel evert without the cue.',
        mistake: 'Dropping the ball or losing inward pressure.'
      }
    }),
    makeEx({
      id: 'ex_th7', name: 'Wall Tibialis Raises', categoryId: 'cat_lower',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['tibialis_anterior'],
      secondaryMuscles: [],
      dossier: {
        target: '2x15 | Rest 45s',
        setup: 'Back against wall, heels ~12" out, legs straight.',
        execution: 'Pull toes/balls of feet up toward shins, hold 1s, lower 2s.',
        why: 'Strengthens tibialis anterior for heel-strike deceleration.',
        whyNot: '',
        mistake: 'Bending the knees to cheat the lift.'
      }
    }),

    // --- FRIDAY: ARM SWING & SCAPULAR PREPARATION ---
    makeEx({
      id: 'ex_f1', name: 'Band Face Pulls with 3s External Rotation Pause', categoryId: 'cat_arm', isFavorite: true,
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: true, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['infraspinatus', 'teres_minor', 'lower_trap'],
      secondaryMuscles: ['deltoid_post', 'mid_trap', 'rotator_cuff_tendon'],
      dossier: {
        target: '2x12 | Rest 60s',
        setup: 'Band at eye level, palms facing each other/down.',
        execution: 'Pull to forehead → externally rotate, knuckles back → hold 3s → return 2s.',
        why: 'Trains infraspinatus/teres minor/lower trap at the exact deceleration point of a spike.',
        whyNot: 'Heavy cable rows on Friday leave residual lat fatigue limiting Saturday overhead reach.',
        mistake: 'Leaning the torso back to pull.'
      }
    }),
    makeEx({
      id: 'ex_f2', name: 'Prone Y-T-W Scapular Isometric Holds', categoryId: 'cat_arm',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: true, breaths: false, rir: false },
      primaryMuscles: ['lower_trap', 'mid_trap', 'rhomboids'],
      secondaryMuscles: ['deltoid_post', 'infraspinatus'],
      dossier: {
        target: '1x6 each (3s holds) | Rest 60s',
        setup: 'Face down, forehead on a towel.',
        execution: 'Y (arms 45° overhead), T (arms at 90° sides), W (elbows bent, pulled to sides) — lift and hold each 3s.',
        why: 'Hits all three scapular stabilizer vectors with zero joint compression.',
        whyNot: '',
        mistake: 'Shrugging or lifting the head/neck.'
      }
    }),
    makeEx({
      id: 'ex_f3', name: 'Wall Angels with Flat Lumbar Contact', categoryId: 'cat_arm',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['serratus_anterior', 'lower_trap'],
      secondaryMuscles: ['infraspinatus', 'teres_minor'],
      dossier: {
        target: '2x8 | Rest 45s',
        setup: 'Back flat on wall, feet 4-6" out, arms in goalpost position.',
        execution: 'Flatten low back → slide arms up overhead keeping contact → pause 1s → slide down 3s.',
        why: 'Mobilizes thoracic extension and trains upward scapular rotation.',
        whyNot: '',
        mistake: 'Arching off the wall — only move through the range you can keep flat.'
      }
    }),
    makeEx({
      id: 'ex_f4', name: 'Pain-Free Scaption-Plane Shoulder CARs', categoryId: 'cat_arm',
      defaultRestSec: 30, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['rotator_cuff_tendon', 'serratus_anterior'],
      secondaryMuscles: ['supraspinatus', 'subscapularis', 'deltoid_ant'],
      dossier: {
        target: '1x4 slow circles/arm | Rest 30s',
        setup: 'Standing tall, core braced.',
        execution: 'Elevate arm 30° forward of side plane letting right scapula upwardly rotate → smoothly rotate without forcing end-range IR → circle back to hip and reverse at 75% radius.',
        why: 'Lubricates the joint and coordinates scapular upward rotation without grinding the greater tuberosity under the acromion.',
        whyNot: '',
        mistake: 'Forcing aggressive internal rotation at the top or keeping the right scapula pinned down.'
      }
    }),
    makeEx({
      id: 'ex_f5', name: '90/90 Band ER Hold + Rhythmic Perturbations', categoryId: 'cat_arm',
      defaultRestSec: 30, unilateralMode: 'split_lr',
      tracking: { weight: false, reps: false, band: true, distance: false, time: false, hold: true, breaths: false, rir: false },
      timerPreset: {
        mode: 'interval', label: '10s Static + 10s Rapid Pulses', cycles: 1,
        phases: [
          { name: 'Static 90/90 ER Hold', sec: 10, tone: 'info' },
          { name: 'Rapid 2" Oscillatory Pulses', sec: 10, tone: 'teal' }
        ]
      },
      primaryMuscles: ['infraspinatus', 'teres_minor', 'rotator_cuff_tendon'],
      secondaryMuscles: ['serratus_anterior', 'lower_trap'],
      dossier: {
        target: '1x20s/side | Rest 30s',
        setup: 'Light band anchored in front at shoulder height; arm raised in 90/90 hitting position.',
        execution: 'Pull band back into 90/90 cocking position → hold static 10s with scapula upwardly rotated → tiny rapid 2" oscillatory pulses for 10s.',
        why: 'Primes fast-twitch reflexive centring of the humeral head so the cuff locks stable during high-speed arm whips.',
        whyNot: '',
        mistake: 'Using heavy band tension that pulls the elbow forward or causes trap shrugging.'
      }
    }),

    // --- VOLLEYBALL & CONDITIONING ---
    makeEx({
      id: 'ex_s1', name: 'Volleyball Match / Court Session', categoryId: 'cat_sport',
      defaultRestSec: 0,
      tracking: { weight: false, reps: false, band: false, distance: false, time: true, hold: false, breaths: false, rir: true },
      primaryMuscles: ['quads', 'gastrocnemius', 'patellar_tendon', 'achilles_tendon'],
      secondaryMuscles: ['rotator_cuff_tendon', 'obliques', 'glute_max'],
      dossier: {
        target: '2+ hrs | Pre-match primers mandatory',
        setup: 'Complete 5-min pre-match warm-up before any loose arm whips.',
        execution: 'Land softly balanced 50/50 across both feet; separate hip rotation from torso; follow through across torso toward left hip.',
        why: 'Expresses athletic power while protecting connective tissue.',
        whyNot: '',
        mistake: 'Dumping 100% of braking force onto the dominant left leg.'
      }
    }),
    makeEx({
      id: 'ex_s2', name: 'Cycling Session', categoryId: 'cat_sport',
      defaultRestSec: 0,
      tracking: { weight: false, reps: false, band: false, distance: true, time: true, hold: false, breaths: false, rir: false },
      primaryMuscles: ['quads', 'glute_max', 'hamstrings'],
      secondaryMuscles: ['gastrocnemius', 'soleus', 'tibialis_anterior'],
      dossier: { target: 'Distance & Time', setup: '', execution: '', why: 'Aerobic base & low-impact lower-body conditioning.', whyNot: '', mistake: '' }
    }),
    makeEx({
      id: 'ex_s3', name: 'Spike Jump Touch Test', categoryId: 'cat_sport',
      defaultRestSec: 120,
      tracking: { weight: true, reps: true, band: false, distance: false, time: false, hold: false, breaths: false, rir: false },
      primaryMuscles: ['quads', 'glute_max', 'gastrocnemius', 'achilles_tendon'],
      secondaryMuscles: ['patellar_tendon', 'hamstrings', 'deltoid_ant'],
      dossier: {
        target: 'Log Touch Height (cm) in Weight/Value or Body/ROM Tracker',
        setup: 'Warm up thoroughly with approach steps.',
        execution: 'Penultimate step with engaged right arch; drive symmetrically through both feet.',
        why: 'Tracks vertical jump progression and bilateral takeoff symmetry.',
        whyNot: '',
        mistake: 'Braking exclusively on the left leg.'
      }
    })
  ];

  const SEED_ROUTINES = [
    {
      id: 'rt_anchor', name: 'Daily 8-Min Sensory-Motor Anchor', dayHint: 'Daily', sortOrder: 1,
      items: [
        { exerciseId: 'ex_a1', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_a2', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_a3', targetSets: 3, supersetGroup: null }
      ]
    },
    {
      id: 'rt_mon', name: 'Monday — Aesthetics & Core Realignment', dayHint: 'Mon', sortOrder: 2,
      items: [
        { exerciseId: 'ex_m1', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_m2', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_m3', targetSets: 2, supersetGroup: 'A' },
        { exerciseId: 'ex_m4', targetSets: 2, supersetGroup: 'A' },
        { exerciseId: 'ex_m5', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_m6', targetSets: 2, supersetGroup: null }
      ]
    },
    {
      id: 'rt_tue', name: 'Tuesday — Upper Strength & Scapular Decoupling', dayHint: 'Tue', sortOrder: 3,
      items: [
        { exerciseId: 'ex_t1', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_t2', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_t3', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_t4', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_t5', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_t6', targetSets: 2, supersetGroup: null }
      ]
    },
    {
      id: 'rt_wed', name: 'Wednesday — Volleyball + Tendon Durability', dayHint: 'Wed', sortOrder: 4,
      items: [
        { exerciseId: 'ex_s1', targetSets: 1, supersetGroup: null },
        { exerciseId: 'ex_a2', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_w2', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_w3', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_w4', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_w5', targetSets: 1, supersetGroup: null },
        { exerciseId: 'ex_w6', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_w7', targetSets: 1, supersetGroup: null },
        { exerciseId: 'ex_w8', targetSets: 2, supersetGroup: null }
      ]
    },
    {
      id: 'rt_thu', name: 'Thursday — Lower Strength & Midline Loading', dayHint: 'Thu', sortOrder: 5,
      items: [
        { exerciseId: 'ex_th1', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_th2', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_th3', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_th4', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_th5', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_th6', targetSets: 3, supersetGroup: null },
        { exerciseId: 'ex_th7', targetSets: 2, supersetGroup: null }
      ]
    },
    {
      id: 'rt_fri', name: 'Friday — Arm Swing & Scapular Prep', dayHint: 'Fri', sortOrder: 6,
      items: [
        { exerciseId: 'ex_f1', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_f2', targetSets: 1, supersetGroup: null },
        { exerciseId: 'ex_f3', targetSets: 2, supersetGroup: null },
        { exerciseId: 'ex_f4', targetSets: 1, supersetGroup: null },
        { exerciseId: 'ex_f5', targetSets: 1, supersetGroup: null }
      ]
    }
  ];

  const SEED_BODY_METRICS = [
    { id: 'bm_bw', name: 'Bodyweight', unit: 'kg', group: 'Body', goalDirection: 'specific', goalValue: null, sortOrder: 1 },
    { id: 'bm_spike', name: 'Max Spike Jump Touch', unit: 'cm', group: 'Athletic', goalDirection: 'increase', goalValue: 320, sortOrder: 2 },
    { id: 'bm_biceps_r', name: 'Right Biceps', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 3 },
    { id: 'bm_biceps_l', name: 'Left Biceps', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 4 },
    { id: 'bm_chest', name: 'Chest', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 5 },
    { id: 'bm_shoulders', name: 'Shoulders', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 6 },
    { id: 'bm_waist', name: 'Waist', unit: 'cm', group: 'Measurements', goalDirection: 'decrease', goalValue: null, sortOrder: 7 },
    { id: 'bm_forearm_r', name: 'Right Forearm', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 8 },
    { id: 'bm_thigh_r', name: 'Right Thigh', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 9 },
    { id: 'bm_thigh_l', name: 'Left Thigh', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 10 },
    { id: 'bm_calf_r', name: 'Right Calf', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 11 },
    { id: 'bm_calf_l', name: 'Left Calf', unit: 'cm', group: 'Measurements', goalDirection: 'increase', goalValue: null, sortOrder: 12 }
  ];

  const SEED_PHASES = [
    {
      id: 'ph_1', name: 'Phase 1: Neurological Inhibition & Reset', months: 'Months 1–3', active: true, sortOrder: 1,
      objective: 'De-escalate right erector / left upper trap tone, establish right arch engagement, reduce squat pelvic shift by 50%.',
      loadingNote: 'Bodyweight or light bands only; front squat weight capped at 12 kg.',
      milestones: [
        { id: 'ms_1', label: 'Month 1: Right short-foot hold sustained 5s without toe curling', done: false },
        { id: 'ms_2', label: 'Month 2: Seated trunk rotation right improves from ~45° to ~60°', done: false },
        { id: 'ms_3', label: 'Month 3: Right erector guy-wire visibly softens during bodyweight squats', done: false }
      ]
    },
    {
      id: 'ph_2', name: 'Phase 2: Midline Capacity & Unilateral Symmetry', months: 'Months 4–7', active: false, sortOrder: 2,
      objective: 'Build strength through symmetrical ranges, progress kickstand squats, expand right thoracic rotation.',
      loadingNote: 'Front squat progresses to 20 kg if pelvis stays centered in mirror; add light load to split squats.',
      milestones: [
        { id: 'ms_4', label: 'Month 4: Kickstand squat, zero knee valgus through 8 clean reps', done: false },
        { id: 'ms_5', label: 'Month 5: Seated left hip internal rotation improves 10° on re-test', done: false },
        { id: 'ms_6', label: 'Month 6: Suitcase carry weight reaches 16–20 kg with vertical posture', done: false },
        { id: 'ms_7', label: 'Month 7: Seated trunk rotation reaches 75° symmetrically both directions', done: false }
      ]
    },
    {
      id: 'ph_3', name: 'Phase 3: Permanent Integration & Athletic Expression', months: 'Months 8–12', active: false, sortOrder: 3,
      objective: 'Cement midline symmetry as default resting posture, maximize jump power, build long-term durability.',
      loadingNote: 'Train at full athletic capacity, keeping a 2 RIR safety threshold.',
      milestones: [
        { id: 'ms_8', label: 'Month 9: Deep bodyweight squats show zero visible lateral pelvic shift', done: false },
        { id: 'ms_9', label: 'Month 10: Both shoulders level at rest; clavicle slopes match', done: false },
        { id: 'ms_10', label: 'Month 11: Approach jump draws equal power from both legs', done: false },
        { id: 'ms_11', label: 'Month 12: Re-test all screens — symmetrical, pain-free movement confirmed', done: false }
      ]
    }
  ];

  const SEED_MATCH_PROTOCOL = {
    id: 'mp_volleyball',
    name: 'Volleyball Match / Court Protocol',
    ruleNote: 'Zero loose/passive arm whips before completing the band primers.',
    preMatchSteps: [
      { id: 'pm_1', label: '90/90 Wall/Floor Breathing with Right Reach (1x5 breaths)' },
      { id: 'pm_2', label: 'Right Short Foot Isometric Squeeze (2x8 reps x 5s holds)' },
      { id: 'pm_3', label: 'Band Face Pull with 3s External Rotation (1x10 reps)' },
      { id: 'pm_4', label: '90/90 Band Rhythmic Perturbations (1x15s rapid 2" pulses)' },
      { id: 'pm_5', label: 'Submaximal Spike Approaches (4-6 at 50-75% speed)' }
    ],
    courtCues: [
      'Landing Rule: Land soft, weight balanced 50/50 across both feet.',
      'Arm-Swing Cue: Approach → Hip rotation → Torso lag → Loose arm whip.'
    ],
    postDecompressionSec: 60,
    postDecompressionNote: '60s rolling lacrosse/tennis ball behind right armpit crease (infraspinatus / teres minor / lat insertion).'
  };

  // ==========================================================================
  // INITIALIZATION & MUTATION TRACKING
  // ==========================================================================
  async function init() {
    const seeded = await db.meta.get('seeded_v1');
    if (!seeded) {
      await db.transaction('rw',
        db.meta, db.categories, db.exercises, db.routines, db.bodyMetrics,
        db.phases, db.matchProtocols, db.bands, db.qualityTags,
        async () => {
          await db.meta.put({ key: 'uiConfig', value: DEFAULT_UI_CONFIG });
          await db.meta.put({ key: 'lastModified', value: Date.now() });
          await db.meta.put({ key: 'seeded_v1', value: true });
          await db.categories.bulkPut(SEED_CATEGORIES);
          await db.exercises.bulkPut(SEED_EXERCISES);
          await db.routines.bulkPut(SEED_ROUTINES);
          await db.bodyMetrics.bulkPut(SEED_BODY_METRICS);
          await db.phases.bulkPut(SEED_PHASES);
          await db.matchProtocols.put(SEED_MATCH_PROTOCOL);
          await db.bands.bulkPut(SEED_BANDS);
          await db.qualityTags.bulkPut(SEED_QUALITY_TAGS);
        }
      );
    }
    await migrateRoutinesToTwoLevel();
    await runV4Migrations();
    await runV43Migrations();
    await runV5Migrations();
    await runV52Migrations();
    await runV53Migrations();
    return getUIConfig();
  }

  async function migrateRoutinesToTwoLevel() {
    const all = await db.routines.orderBy('sortOrder').toArray();
    if (!all.length) return;
    const needsMigration = all.some((r) => !Array.isArray(r.days));
    if (!needsMigration) return;

    const flatList = all.filter((r) => !Array.isArray(r.days));
    const already2L = all.filter((r) => Array.isArray(r.days));

    const dossierDays = flatList.map((r, idx) => ({
      id: r.id || uid('day'),
      name: r.name,
      dayHint: r.dayHint || '',
      sortOrder: r.sortOrder || (idx + 1),
      items: (r.items || []).map((it) => ({
        exerciseId: it.exerciseId,
        mode: (it.targetReps || it.targetWeight || (it.presetSets && it.presetSets.length)) ? 'predefined' : 'copy_prev',
        supersetGroup: it.supersetGroup || null,
        presetSets: Array.isArray(it.presetSets) && it.presetSets.length
          ? it.presetSets
          : Array.from({ length: Math.max(1, Number(it.targetSets) || 2) }, () => ({
              weight: it.targetWeight ?? null,
              reps: it.targetReps ?? null,
              bandId: null,
              holdSec: null,
              breaths: null,
              distance: null,
              timeSec: null,
              rir: null,
              side: null
            }))
      }))
    }));

    await db.transaction('rw', db.routines, async () => {
      for (const f of flatList) await db.routines.delete(f.id);
      if (dossierDays.length) {
        const existingDossier = already2L.find((p) => p.id === 'prog_dossier');
        await db.routines.put({
          id: 'prog_dossier',
          name: 'Clinical Rebuild Dossier',
          sortOrder: 1,
          days: existingDossier ? [...existingDossier.days, ...dossierDays] : dossierDays
        });
      }
    });
  }

  // Upsert Body Log by (metricId + date) so same-day entries update cleanly instead of duplicating
  async function upsertBodyLog(metricId, date, value, existingId = null) {
    const valNum = Number(value);
    if (isNaN(valNum)) throw new Error('Invalid numeric value.');
    if (existingId) {
      await db.bodyLogs.put({ id: existingId, metricId, date, value: valNum });
    } else {
      const sameDay = await db.bodyLogs.where({ metricId, date }).first();
      if (sameDay) {
        await db.bodyLogs.put({ ...sameDay, value: valNum });
      } else {
        await db.bodyLogs.put({ id: uid('bl'), metricId, date, value: valNum });
      }
    }
    await touchModified();
  }

  async function deleteBodyLog(id) {
    const rec = await db.bodyLogs.get(id);
    await db.bodyLogs.delete(id);
    await touchModified();
    return rec;
  }

  async function deleteSnapshot(id) {
    await db.snapshots.delete(id);
  }

  async function clearSnapshots() {
    await db.snapshots.clear();
  }

  async function renameSnapshot(id, label) {
    await db.snapshots.update(id, { label });
  }



  const SEED_ATHLETIC_DRILLS_V4 = [
    makeEx({
      id: 'ex_vb_approach', name: 'Full Approach Jumps', categoryId: 'cat_sport',
      defaultRestSec: 90,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: false, rpe: true, custom: true },
      customUnit: 'cm',
      primaryMuscles: ['quads', 'glute_max', 'gastrocnemius', 'achilles_tendon'],
      secondaryMuscles: ['patellar_tendon', 'soleus', 'hamstrings'],
      dossier: { target: '5 sets x 3-5 jumps | Log touch height (cm)', setup: 'Full 3-4 step volleyball approach.', execution: 'Engage right arch on penultimate step; drive evenly through both feet.', why: 'Develops maximal vertical jump power and bilateral takeoff.', whyNot: '', mistake: 'Braking exclusively on the left leg.' }
    }),
    makeEx({
      id: 'ex_vb_block', name: 'Block Jumps', categoryId: 'cat_sport',
      defaultRestSec: 60,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: false, rpe: true, custom: false },
      primaryMuscles: ['quads', 'gastrocnemius', 'patellar_tendon', 'achilles_tendon'],
      secondaryMuscles: ['glute_max', 'serratus_anterior'],
      dossier: { target: '5x10 reps | Crisp landings', setup: 'At net or wall, feet shoulder-width.', execution: 'Countermovement jump straight up with hands pressing over net; land soft 50/50.', why: 'Builds repeat jump stamina and symmetrical landing mechanics.', whyNot: '', mistake: 'Drifting sideways or collapsing the right knee on landing.' }
    }),
    makeEx({
      id: 'ex_vb_shadow', name: 'Shadow Spikes (Arm Swing Drills)', categoryId: 'cat_sport',
      defaultRestSec: 45,
      tracking: { weight: false, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: false, rpe: true, custom: false },
      primaryMuscles: ['obliques', 'infraspinatus', 'teres_minor', 'rotator_cuff_tendon'],
      secondaryMuscles: ['serratus_anterior', 'lats', 'deltoid_ant'],
      dossier: { target: '40 reps (e.g. 4x10) | Focus on hip-torso separation', setup: 'Complete band cuff primers first.', execution: 'Drive right hip forward while torso lags, scoop right scapula upward, whip arm across toward left hip.', why: 'Grooves clean high-speed spiking mechanics without jump fatigue.', whyNot: '', mistake: 'Muscling the swing with the shoulder alone.' }
    })
  ];

  async function runV4Migrations() {
    const done = await db.meta.get('migrated_v4');
    if (done) return;

    // 1. Clean unmeasurable ROM metrics (keep any that already have user logs)
    const oldRomIds = ['bm_reach', 'bm_r_thoracic', 'bm_l_thoracic', 'bm_l_hip_ir', 'bm_r_hip_ir', 'bm_sh_diff'];
    for (const id of oldRomIds) {
      const logCount = await db.bodyLogs.where('metricId').equals(id).count();
      if (logCount === 0) {
        await db.bodyMetrics.delete(id);
      }
    }
    // Ensure practical body metrics exist
    const existingBmIds = new Set((await db.bodyMetrics.toArray()).map((m) => m.id));
    for (const m of SEED_BODY_METRICS) {
      if (!existingBmIds.has(m.id)) await db.bodyMetrics.put(m);
    }

    // 2. Rename Body/ROM tab -> Body & ensure progressSubtabs in uiConfig
    const cfgRec = await db.meta.get('uiConfig');
    if (cfgRec && cfgRec.value) {
      const cfg = { ...DEFAULT_UI_CONFIG, ...cfgRec.value };
      cfg.navTabs = (cfg.navTabs || DEFAULT_UI_CONFIG.navTabs).map((t) =>
        t.id === 'body' && t.label === 'Body/ROM' ? { ...t, label: 'Body' } : t
      );
      cfg.progressSubtabs = { ...DEFAULT_UI_CONFIG.progressSubtabs, ...(cfg.progressSubtabs || {}) };
      if (cfg.showPhasesSubtab === undefined) cfg.showPhasesSubtab = true;
      await db.meta.put({ key: 'uiConfig', value: cfg });
    }

    // 3. Upgrade Volleyball Match exercise to use Duration (min) + RPE
    const vbMatch = await db.exercises.get('ex_s1');
    if (vbMatch && vbMatch.tracking) {
      vbMatch.tracking.durationMin = true;
      vbMatch.tracking.rpe = true;
      vbMatch.tracking.time = false;
      vbMatch.tracking.rir = false;
      await db.exercises.put(vbMatch);
    }

    // 4. Seed Volleyball/Athletic drills if not present
    for (const drill of SEED_ATHLETIC_DRILLS_V4) {
      const ex = await db.exercises.get(drill.id);
      if (!ex) await db.exercises.put(drill);
    }

    await db.meta.put({ key: 'migrated_v4', value: true });
  }


  async function runV43Migrations() {
    const done = await db.meta.get('migrated_v43');
    if (done) return;

    // 1. Split bundled ex_w5 into two clean exercises (never bundle two movements in one card)
    const oldW5 = await db.exercises.get('ex_w5');
    if (oldW5) {
      await db.exercises.put({
        ...oldW5,
        name: '90/90 Seated Hip Rotations',
        defaultRestSec: 15,
        unilateralMode: 'split_lr',
        primaryMuscles: ['deep_hip_rotators', 'glute_med'],
        secondaryMuscles: ['adductor_magnus'],
        dossier: {
          target: '1x8/side | Rest 15s',
          setup: 'Seated in 90/90 shin-box position, chest tall.',
          execution: 'Keep heels anchored and slowly rotate both knees across to the opposite 90/90 position; pause 1s at end-range.',
          why: 'Restores symmetrical hip internal and external rotation without collapsing the right arch.',
          whyNot: 'Cossack squats collapse the right arch/knee under lateral loading.',
          mistake: 'Rounding the lower back or leaning far backward to cheat hip rotation.'
        }
      });
    }

    const hasW5b = await db.exercises.get('ex_w5b');
    if (!hasW5b) {
      await db.exercises.put(makeEx({
        id: 'ex_w5b',
        name: 'Right Thoracic Open-Book',
        categoryId: 'cat_tendon',
        defaultRestSec: 15,
        createdAt: Date.now(),
        tracking: { weight: false, reps: true, band: false, distance: false, time: false, durationMin: false, hold: false, breaths: false, rir: false, rpe: false, custom: false },
        primaryMuscles: ['obliques', 'pec_minor'],
        secondaryMuscles: ['serratus_anterior'],
        dossier: {
          target: '1x6–8 reps (Right side) | 6s exhale at end-range',
          setup: 'Lie on your LEFT side, knees stacked and bent at 90° (pin knees together).',
          execution: 'Rotate your RIGHT arm and ribcage open toward the floor behind you → exhale 6s fully at end-range → return smoothly.',
          why: 'Unlocks restricted right thoracic rotation so the right shoulder does not hyper-extend during spike cocking.',
          whyNot: '',
          mistake: 'Forcing the right hand to the floor by arching the lower back or letting the top knee lift.'
        }
      }));
    }

    // 2. Drop excessive 45-60s rest defaults on mobility, anchor, tendon & cuff drills to 15-20s
    const shortRest15 = new Set(['ex_a1', 'ex_a2', 'ex_a3', 'ex_w5', 'ex_w5b', 'ex_w7', 'ex_w8', 'ex_f2', 'ex_f3', 'ex_f4', 'ex_f5', 'ex_th7']);
    const shortRest20 = new Set(['ex_w2', 'ex_w3', 'ex_w4', 'ex_w6', 'ex_t5', 'ex_f1']);
    const allEx = await db.exercises.toArray();
    const baseTs = Date.now() - allEx.length * 1000;
    for (let i = 0; i < allEx.length; i++) {
      const ex = allEx[i];
      let dirty = false;
      if (!ex.createdAt) { ex.createdAt = baseTs + i * 1000; dirty = true; }
      if (shortRest15.has(ex.id) && ex.defaultRestSec > 20) { ex.defaultRestSec = 15; dirty = true; }
      if (shortRest20.has(ex.id) && ex.defaultRestSec > 25) { ex.defaultRestSec = 20; dirty = true; }
      if (dirty) await db.exercises.put(ex);
    }

    // 3. Enable autoStartRestTimer so synchronized set-flow works immediately
    const cfgRec = await db.meta.get('uiConfig');
    if (cfgRec && cfgRec.value) {
      cfgRec.value.autoStartRestTimer = true;
      await db.meta.put(cfgRec);
    }

    await db.meta.put({ key: 'migrated_v43', value: true });
  }


  const SEED_EQUIPMENT_V5 = [
    { id: 'eq_pullup_dip', name: 'Pull-Up & Dip Station', category: 'Station', weightSpec: 'Bodyweight', status: 'Active', notes: 'Wide, neutral, pronated & chin-up grips + dip conversion.', sortOrder: 1 },
    { id: 'eq_backpack', name: 'Book-Loaded Backpack', category: 'Load', weightSpec: 'Adjustable 4–20 kg', status: 'Active', notes: 'Weighed accurately on home scale using spare books.', sortOrder: 2 },
    { id: 'eq_skip_rope', name: 'Skipping Rope', category: 'Cardio', weightSpec: 'Standard', status: 'Active', notes: 'Light rhythm jump-rope conditioning.', sortOrder: 3 },
    { id: 'eq_chair_bed', name: 'Sturdy Chair / Bed Edge', category: 'Prop', weightSpec: 'Elevated Support', status: 'Active', notes: 'Used for Bulgarian Split Squats & Single-Leg Hip Thrusts.', sortOrder: 4 },
    { id: 'eq_ball_step', name: 'Tennis Ball & Raised Step', category: 'Prop', weightSpec: 'Rehab / Calf', status: 'Active', notes: 'Heel-squeeze deficit calf raises & post-match cuff release.', sortOrder: 5 }
  ];

  const DEFAULT_EX_EQUIPMENT_MAP = {
    ex_m2: ['eq_backpack'],
    ex_m6: ['eq_pullup_dip'],
    ex_t1: ['eq_pullup_dip'],
    ex_t2: ['eq_pullup_dip'],
    ex_t6: ['eq_pullup_dip'],
    ex_th1: ['eq_backpack'],
    ex_th3: ['eq_chair_bed'],
    ex_th5: ['eq_chair_bed'],
    ex_th6: ['eq_ball_step'],
    ex_skipping: ['eq_skip_rope']
  };

  async function runV5Migrations() {
    const done = await db.meta.get('migrated_v5');
    if (done) return;

    const existingEq = await db.equipment.count();
    if (existingEq === 0) {
      await db.equipment.bulkPut(SEED_EQUIPMENT_V5);
    }

    const allEx = await db.exercises.toArray();
    for (const ex of allEx) {
      if (!Array.isArray(ex.equipmentIds)) {
        ex.equipmentIds = DEFAULT_EX_EQUIPMENT_MAP[ex.id] ? [...DEFAULT_EX_EQUIPMENT_MAP[ex.id]] : [];
        await db.exercises.put(ex);
      }
    }

    await db.meta.put({ key: 'migrated_v5', value: true });
  }


  async function syncAnchorPillSet(date, slot, exId, isDone) {
    const setId = `anc_${date}_${slot}_${exId}`;
    if (!isDone) {
      await db.sets.delete(setId);
      return;
    }
    const defaults = {
      ex_a1: { breaths: 5 },
      ex_a2: { reps: 8, holdSec: 3, side: 'L' },
      ex_a3: { reps: 8, holdSec: 5, side: 'R' }
    }[exId] || {};
    const slotLabel = slot === 'anchorMorning' ? 'Anchor: Morning Reset' : 'Anchor: Pre-Workout Reset';
    await db.sets.put({
      id: setId,
      date,
      sessionId: 'anchor_auto',
      source: 'anchor_pill',
      exerciseId: exId,
      sortOrder: 0,
      setType: 'N',
      side: defaults.side || null,
      weight: null,
      reps: defaults.reps ?? null,
      bandId: null,
      distance: null,
      timeSec: null,
      durationMin: null,
      holdSec: defaults.holdSec ?? null,
      breaths: defaults.breaths ?? null,
      rir: null,
      rpe: null,
      customVal: null,
      qualityTags: ['Clean'],
      comment: slotLabel,
      completed: true
    });
    await db.exercises.update(exId, { lastUsed: date });
  }

  async function runV52Migrations() {
    const done = await db.meta.get('migrated_v52');
    if (done) return;

    // Backfill all previously ticked Daily 8-Min Anchor pills into db.sets so Atlas, Progress & Live Mirror see them
    const allWorkouts = await db.workouts.toArray();
    for (const w of allWorkouts) {
      for (const slot of ['anchorMorning', 'anchorPre']) {
        const map = w[slot] || {};
        for (const [exId, val] of Object.entries(map)) {
          if (val) await syncAnchorPillSet(w.date, slot, exId, true);
        }
      }
    }
    await db.meta.put({ key: 'migrated_v52', value: true });
    await touchModified();
  }

  async function deleteEquipmentClean(eqId) {
    await db.equipment.delete(eqId);
    const allEx = await db.exercises.toArray();
    for (const ex of allEx) {
      if (Array.isArray(ex.equipmentIds) && ex.equipmentIds.includes(eqId)) {
        ex.equipmentIds = ex.equipmentIds.filter((id) => id !== eqId);
        await db.exercises.put(ex);
      }
    }
    await touchModified();
  }

  async function deleteThreadClean(thId) {
    await db.threads.delete(thId);
    const linked = await db.dayEntries.where('threadId').equals(thId).toArray();
    for (const entry of linked) {
      entry.threadId = null;
      await db.dayEntries.put(entry);
    }
    await touchModified();
  }

  async function deleteExerciseClean(exId) {
    await db.exercises.delete(exId);
    // Clean from all routines (2-level)
    const routines = await db.routines.toArray();
    for (const r of routines) {
      let changed = false;
      if (Array.isArray(r.days)) {
        for (const d of r.days) {
          const origLen = (d.items || []).length;
          d.items = (d.items || []).filter((it) => it.exerciseId !== exId);
          if (d.items.length !== origLen) changed = true;
        }
      }
      if (changed) await db.routines.put(r);
    }
    // Clean from workouts exerciseOrder & supersets
    const workouts = await db.workouts.toArray();
    for (const w of workouts) {
      if ((w.exerciseOrder || []).includes(exId)) {
        w.exerciseOrder = w.exerciseOrder.filter((id) => id !== exId);
        if (w.supersets && w.supersets[exId]) delete w.supersets[exId];
        await db.workouts.put(w);
      }
    }
    // Clean orphaned goals
    const goals = await db.goals.where('exerciseId').equals(exId).toArray();
    if (goals.length) await db.goals.bulkDelete(goals.map((g) => g.id));
    await touchModified();
  }


  const DEFAULT_COACH_MEMORY = {
    updatedAt: null,
    summary: 'Initial baseline: 12-Month Neuromuscular Realignment & Volleyball Transition.',
    currentFocus: 'Right foot arch stability, scapular upward rotation, and controlled eccentric loading.',
    nextSessionDirective: 'Follow active routine day; keep 2 RIR cap on heavy lifts and log quality tags.',
    athleteContext: '',
    lifeVaultDoc: 'Personal Cognitive Memory',
    lifeVaultUrl: '',
    notes: []
  };

  async function getCoachMemory() {
    const rec = await db.meta.get('coachMemory');
    return rec ? { ...DEFAULT_COACH_MEMORY, ...rec.value } : { ...DEFAULT_COACH_MEMORY };
  }

  async function saveCoachMemory(patch) {
    const cur = await getCoachMemory();
    const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
    await db.meta.put({ key: 'coachMemory', value: next });
    await touchModified();
    return next;
  }


  const DEFAULT_COACH_PROMPTS = [
    {
      id: 'cp_effort',
      label: 'Workout Feel',
      target: 'rpe',
      enabled: true,
      options: [
        { label: 'Easy', value: 5 },
        { label: 'Just Right', value: 7 },
        { label: 'Tough', value: 8.5 },
        { label: 'Draining', value: 9.5 }
      ]
    },
    {
      id: 'cp_lower_leg',
      label: 'Lower Legs (Achilles / Shins)',
      target: 'thread',
      threadId: 'th_lower_leg',
      enabled: true,
      options: [
        { label: 'Fresh', value: 1 },
        { label: 'Mild', value: 3 },
        { label: 'Sore', value: 5 },
        { label: 'Painful', value: 7 }
      ]
    },
    {
      id: 'cp_upper',
      label: 'Upper / Shoulders',
      target: 'thread',
      threadId: 'th_upper_doms',
      enabled: true,
      options: [
        { label: 'Fresh', value: 1 },
        { label: 'Mild', value: 3 },
        { label: 'Sore', value: 5 },
        { label: 'Pinchy', value: 7 }
      ]
    }
  ];

  const DEFAULT_COACH_CHECKPOINTS = {
    updatedAt: null,
    nextWeeklyReview: '2026-12-15',
    nextBenchmarkTest: '2026-12-20',
    benchmarkFocus: 'Pull-Up max clean reps (+5kg @ 2 RIR) & 5s Right Short-Foot check',
    nextMonthlyReview: '2027-01-10',
    monthlyFocus: 'Neck Iso -> Bed-Edge Curls graduation, Phase 1 milestones & routine prune',
    activeTimers: [
      { id: 'tm_neck', label: 'Neck Isometrics -> Bed-Edge Curls', startedDate: '2026-12-14', targetWeeks: 4, note: 'Graduate after 4 clean weeks (Mon/Thu)' }
    ]
  };

  async function getCoachPrompts() {
    const rec = await db.meta.get('coachPrompts');
    return Array.isArray(rec?.value) ? rec.value : DEFAULT_COACH_PROMPTS;
  }

  async function saveCoachPrompts(prompts) {
    const arr = Array.isArray(prompts) ? prompts : DEFAULT_COACH_PROMPTS;
    await db.meta.put({ key: 'coachPrompts', value: arr });
    await touchModified();
    return arr;
  }

  async function getCoachAsks() {
    const rec = await db.meta.get('coachAsks');
    return Array.isArray(rec?.value) ? rec.value : [];
  }

  async function saveCoachAsks(asks) {
    const arr = Array.isArray(asks) ? asks : [];
    await db.meta.put({ key: 'coachAsks', value: arr });
    await touchModified();
    return arr;
  }

  async function getCoachCheckpoints() {
    const rec = await db.meta.get('coachCheckpoints');
    return rec?.value ? { ...DEFAULT_COACH_CHECKPOINTS, ...rec.value } : { ...DEFAULT_COACH_CHECKPOINTS };
  }

  async function saveCoachCheckpoints(patch) {
    const cur = await getCoachCheckpoints();
    const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
    await db.meta.put({ key: 'coachCheckpoints', value: next });
    await touchModified();
    return next;
  }

  async function runV53Migrations() {
    const done = await db.meta.get('migrated_v53');
    if (done) return;

    const existingPrompts = await db.meta.get('coachPrompts');
    if (!existingPrompts) {
      await db.meta.put({ key: 'coachPrompts', value: DEFAULT_COACH_PROMPTS });
    }
    const existingCp = await db.meta.get('coachCheckpoints');
    if (!existingCp) {
      await db.meta.put({ key: 'coachCheckpoints', value: DEFAULT_COACH_CHECKPOINTS });
    }
    const cfgRec = await db.meta.get('uiConfig');
    if (cfgRec && cfgRec.value) {
      cfgRec.value.showPhaseWidget = false;
      cfgRec.value.showMatchBanner = false;
      await db.meta.put(cfgRec);
    }
    await db.meta.put({ key: 'migrated_v53', value: true });
    await touchModified();
  }


  async function getLifestyleRoutines() {
    const rec = await db.meta.get('lifestyleRoutines');
    return Array.isArray(rec?.value) ? rec.value : [];
  }

  async function saveLifestyleRoutines(list) {
    const arr = Array.isArray(list) ? list : [];
    await db.meta.put({ key: 'lifestyleRoutines', value: arr });
    await touchModified();
    return arr;
  }

  async function upsertLifestyleRoutine(routine) {
    if (!routine || !routine.name) return [];
    const cur = await getLifestyleRoutines();
    const today = todayISO();
    const id = routine.id || uid('lr');
    const isActive = (routine.status || 'active') === 'active';
    const nextList = cur.map((r) => {
      if (isActive && r.id !== id && r.status === 'active') {
        return { ...r, status: 'archived', endDate: r.endDate || today };
      }
      return r;
    });
    const idx = nextList.findIndex((r) => r.id === id);
    const record = {
      id,
      name: routine.name,
      status: isActive ? 'active' : 'archived',
      startDate: routine.startDate || today,
      endDate: isActive ? '' : (routine.endDate || today),
      trainingWindow: routine.trainingWindow || '',
      blocks: Array.isArray(routine.blocks) ? routine.blocks : [],
      notes: routine.notes || '',
      updatedAt: new Date().toISOString()
    };
    if (idx >= 0) nextList[idx] = { ...nextList[idx], ...record };
    else nextList.unshift(record);
    return saveLifestyleRoutines(nextList);
  }

  async function deleteLifestyleRoutine(id) {
    const cur = await getLifestyleRoutines();
    return saveLifestyleRoutines(cur.filter((r) => r.id !== id));
  }

  let _batchDepth = 0;
  function setBatchMode(active) {
    _batchDepth = active ? (_batchDepth + 1) : Math.max(0, _batchDepth - 1);
  }

  async function touchModified() {
    const now = Date.now();
    await db.meta.put({ key: 'lastModified', value: now });
    if (_batchDepth > 0) return now;
    if (global.SyncEngine && typeof global.SyncEngine.schedulePush === 'function') {
      global.SyncEngine.schedulePush();
    }
    if (global.SheetsMirror && typeof global.SheetsMirror.schedulePush === 'function') {
      global.SheetsMirror.schedulePush();
    }
    return now;
  }

  async function getUIConfig() {
    const rec = await db.meta.get('uiConfig');
    return rec ? { ...DEFAULT_UI_CONFIG, ...rec.value } : { ...DEFAULT_UI_CONFIG };
  }

  async function saveUIConfig(patch) {
    const current = await getUIConfig();
    const merged = { ...current, ...patch };
    await db.meta.put({ key: 'uiConfig', value: merged });
    await touchModified();
    return merged;
  }

  // ==========================================================================
  // FULL PORTABILITY: JSON BACKUP / RESTORE & FITNOTES-STYLE CSV EXPORT
  // ==========================================================================
  const EXPORTABLE_TABLES = [
    'meta', 'categories', 'exercises', 'routines', 'workouts', 'sessions', 'sets',
    'bodyMetrics', 'bodyLogs', 'goals', 'phases', 'matchProtocols',
    'bands', 'qualityTags', 'equipment', 'threads', 'dayEntries'
  ];

  async function exportAllJSON(includeMedia = false) {
    const payload = {
      schema: 'kineticos-backup-v1',
      exportedAt: new Date().toISOString(),
      lastModified: (await db.meta.get('lastModified'))?.value || Date.now(),
      tables: {}
    };
    for (const t of EXPORTABLE_TABLES) {
      payload.tables[t] = await db[t].toArray();
    }
    if (includeMedia) {
      payload.tables.mediaBlobs = await db.mediaBlobs.toArray();
    }
    return payload;
  }

  async function importAllJSON(payload, createSafetySnapshot = true) {
    if (!payload || !payload.tables) throw new Error('Invalid KineticOS backup JSON.');
    if (createSafetySnapshot) {
      await saveSnapshot('Pre-Import Safety Backup');
    }
    const tablesToWrite = EXPORTABLE_TABLES.filter((t) => Array.isArray(payload.tables[t]));
    await db.transaction('rw', ...tablesToWrite.map((t) => db[t]), async () => {
      for (const t of tablesToWrite) {
        await db[t].clear();
        if (payload.tables[t].length) {
          await db[t].bulkPut(payload.tables[t]);
        }
      }
    });
    if (Array.isArray(payload.tables.mediaBlobs)) {
      await db.mediaBlobs.clear();
      if (payload.tables.mediaBlobs.length) await db.mediaBlobs.bulkPut(payload.tables.mediaBlobs);
    }
    return true;
  }

  async function saveSnapshot(label = 'Manual Snapshot') {
    const data = await exportAllJSON(false);
    const snap = { id: uid('snap'), label, createdAt: Date.now(), data };
    await db.snapshots.put(snap);
    // Keep last 8 snapshots to save space
    const all = await db.snapshots.orderBy('createdAt').toArray();
    if (all.length > 8) {
      const toDelete = all.slice(0, all.length - 8).map((s) => s.id);
      await db.snapshots.bulkDelete(toDelete);
    }
    return snap;
  }

  async function restoreSnapshot(snapId) {
    const snap = await db.snapshots.get(snapId);
    if (!snap) throw new Error('Snapshot not found.');
    await importAllJSON(snap.data, false);
    await touchModified();
    return snap;
  }

  async function exportFitNotesCSV() {
    const [sets, exercises, categories, bands] = await Promise.all([
      db.sets.orderBy('date').toArray(),
      db.exercises.toArray(),
      db.categories.toArray(),
      db.bands.toArray()
    ]);
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const bandMap = Object.fromEntries(bands.map((b) => [b.id, b]));

    const esc = (v) => {
      if (v === null || v === undefined) return '';
      let s = String(v);
      if (typeof v === 'string' && /^[=+\-@]/.test(s.trimStart())) s = "'" + s;
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const headers = [
      'Date', 'Exercise', 'Category', 'Side', 'Set Type',
      'Weight (kg)', 'Reps', 'Band', 'Distance (m)', 'Time (s)',
      'Duration (min)', 'Hold (s)', 'Breaths', 'Custom Measure',
      'RIR', 'RPE', 'Quality Tags', 'Comment'
    ];
    const rows = [headers.join(',')];

    for (const s of sets) {
      if (s.completed === false) continue;
      const ex = exMap[s.exerciseId];
      const cat = ex ? catMap[ex.categoryId] : null;
      const band = s.bandId ? bandMap[s.bandId] : null;
      rows.push([
        s.date,
        ex ? ex.name : s.exerciseId,
        cat ? cat.name : '',
        s.side || '',
        s.setType || 'N',
        s.weight ?? '',
        s.reps ?? '',
        band ? `${band.name} (${band.kgEstimate}kg)` : '',
        s.distance ?? '',
        s.timeSec ?? '',
        s.durationMin ?? '',
        s.holdSec ?? '',
        s.breaths ?? '',
        s.customVal != null ? `${s.customVal}${ex?.customUnit || ''}` : '',
        s.rir ?? '',
        s.rpe ?? '',
        (s.qualityTags || []).join('; '),
        s.comment || ''
      ].map(esc).join(','));
    }
    return rows.join('\n');
  }


  async function resetBodyMetricsToPractical() {
    await db.bodyMetrics.clear();
    await db.bodyMetrics.bulkPut(SEED_BODY_METRICS);
    await touchModified();
    return SEED_BODY_METRICS;
  }

  async function importFitNotesCSV(csvText) {
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error('CSV has no data rows.');
    const parseLine = (line) => {
      const out = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === ',' && !inQ) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out.map((s) => s.trim());
    };

    const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));
    const iDate = idx(['date']);
    const iEx = idx(['exercise']);
    const iCat = idx(['category']);
    const iWeight = idx(['weight']);
    const iReps = idx(['reps']);
    const iDist = idx(['distance']);
    const iTime = idx(['time']);
    const iComment = idx(['comment']);

    if (iDate < 0 || iEx < 0) throw new Error('CSV must include Date and Exercise columns.');

    const [existingEx, existingCats] = await Promise.all([db.exercises.toArray(), db.categories.toArray()]);
    const exByName = Object.fromEntries(existingEx.map((e) => [e.name.toLowerCase(), e]));
    const catByName = Object.fromEntries(existingCats.map((c) => [c.name.toLowerCase(), c]));

    let imported = 0;
    const touchedDates = new Set();

    for (let r = 1; r < lines.length; r++) {
      const cols = parseLine(lines[r]);
      const date = cols[iDate];
      const exName = cols[iEx];
      if (!date || !exName) continue;

      let ex = exByName[exName.toLowerCase()];
      if (!ex) {
        const catName = iCat >= 0 ? cols[iCat] : 'Imported';
        let cat = catByName[(catName || 'imported').toLowerCase()];
        if (!cat) {
          cat = { id: uid('cat'), name: catName || 'Imported', color: '#14B8A6', sortOrder: 99 };
          await db.categories.put(cat);
          catByName[cat.name.toLowerCase()] = cat;
        }
        ex = makeEx({ id: uid('ex'), name: exName, categoryId: cat.id });
        await db.exercises.put(ex);
        exByName[exName.toLowerCase()] = ex;
      }

      const w = iWeight >= 0 && cols[iWeight] !== '' ? Number(cols[iWeight]) : null;
      const reps = iReps >= 0 && cols[iReps] !== '' ? Number(cols[iReps]) : null;
      const dist = iDist >= 0 && cols[iDist] !== '' ? Number(cols[iDist]) : null;
      const timeSec = iTime >= 0 && cols[iTime] !== '' ? Number(cols[iTime]) : null;
      const comment = iComment >= 0 ? cols[iComment] : '';

      await db.sets.put({
        id: uid('set'), date, exerciseId: ex.id, sortOrder: r,
        setType: 'N', side: null, weight: isNaN(w) ? null : w,
        reps: isNaN(reps) ? null : reps, bandId: null,
        distance: isNaN(dist) ? null : dist, timeSec: isNaN(timeSec) ? null : timeSec,
        holdSec: null, breaths: null, rir: null, qualityTags: [], comment, completed: true
      });
      touchedDates.add(date);
      imported++;
    }

    for (const d of touchedDates) {
      const ds = await db.sets.where('date').equals(d).toArray();
      const order = [...new Set(ds.map((s) => s.exerciseId))];
      const existingW = await db.workouts.get(d);
      await db.workouts.put({
        date: d, comment: '', anchorMorning: {}, anchorPre: {}, matchChecks: {}, supersets: {},
        ...(existingW || {}),
        exerciseOrder: [...new Set([...(existingW?.exerciseOrder || []), ...order])]
      });
    }

    await touchModified();
    return imported;
  }

  global.DB = {
    db,
    uid,
    todayISO,
    DEFAULT_UI_CONFIG,
    init,
    touchModified,
    setBatchMode,
    getUIConfig,
    saveUIConfig,
    exportAllJSON,
    importAllJSON,
    saveSnapshot,
    restoreSnapshot,
    exportFitNotesCSV,
    importFitNotesCSV,
    resetBodyMetricsToPractical,
    upsertBodyLog,
    deleteBodyLog,
    deleteSnapshot,
    clearSnapshots,
    renameSnapshot,
    migrateRoutinesToTwoLevel,
    deleteExerciseClean,
    getCoachMemory,
    saveCoachMemory,
    deleteEquipmentClean,
    deleteThreadClean,
    syncAnchorPillSet,
    getCoachPrompts,
    saveCoachPrompts,
    getCoachAsks,
    saveCoachAsks,
    getCoachCheckpoints,
    saveCoachCheckpoints,
    getLifestyleRoutines,
    saveLifestyleRoutines,
    upsertLifestyleRoutine,
    deleteLifestyleRoutine
  };
})(window);
