/* ==========================================================================
   KineticOS — Interactive Anatomical Atlas v2
   75+ Structures across 5 Layers: Skeleton | Superficial | Deep | Tendons & Ligaments | Nerves
   Organic Contoured SVG + Touch Pan / Pinch-Zoom / Wheel Zoom + Region Camera
   ========================================================================== */

(function (global) {
  'use strict';

  const STRUCTURES = [
    // --- SKELETON (16) ---
    { id: 'bone_cranium', name: 'Cranium & Mandible (TMJ)', layer: 'skeleton', region: 'Head & Neck', views: ['anterior', 'posterior'], note: 'Skull & temporomandibular joint complex.' },
    { id: 'bone_cervical', name: 'Cervical Spine (C1–C7)', layer: 'skeleton', region: 'Head & Neck', views: ['anterior', 'posterior'], note: 'Supports head tilt and cervical rotation.' },
    { id: 'bone_clavicle', name: 'Clavicle', layer: 'skeleton', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Strut connecting sternum to acromion.' },
    { id: 'bone_sternum_ribs', name: 'Sternum & Thoracic Ribcage', layer: 'skeleton', region: 'Core & Spine', views: ['anterior', 'posterior'], note: 'Anchor for diaphragm, obliques, and serratus anterior.' },
    { id: 'bone_scapula', name: 'Scapula', layer: 'skeleton', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Platform for upward rotation and posterior tilt.' },
    { id: 'bone_thoracic_spine', name: 'Thoracic Spine (T1–T12)', layer: 'skeleton', region: 'Core & Spine', views: ['posterior'], note: 'Primary axial rotation and ribcage articulation column.' },
    { id: 'bone_lumbar_spine', name: 'Lumbar Spine (L1–L5)', layer: 'skeleton', region: 'Core & Spine', views: ['posterior'], note: 'Load-transfer column between thorax and pelvis.' },
    { id: 'bone_humerus', name: 'Humerus', layer: 'skeleton', region: 'Arms', views: ['anterior', 'posterior'], note: 'Upper arm bone articulating at the glenohumeral joint.' },
    { id: 'bone_radius_ulna', name: 'Radius & Ulna', layer: 'skeleton', region: 'Arms', views: ['anterior', 'posterior'], note: 'Forearm pronation/supination complex.' },
    { id: 'bone_hand_carpals', name: 'Carpals & Metacarpals (Wrist/Hand)', layer: 'skeleton', region: 'Arms', views: ['anterior', 'posterior'], note: 'Setting, blocking, and grip impact complex.' },
    { id: 'bone_pelvis', name: 'Pelvis (Ilium, Ischium & Sacrum)', layer: 'skeleton', region: 'Hip & Pelvis', views: ['anterior', 'posterior'], note: 'Core hub of midline load transfer.' },
    { id: 'bone_femur', name: 'Femur', layer: 'skeleton', region: 'Knee & Thigh', views: ['anterior', 'posterior'], note: 'Thigh bone; femoral internal/external rotation control.' },
    { id: 'bone_patella', name: 'Patella', layer: 'skeleton', region: 'Knee & Thigh', views: ['anterior'], note: 'Sesamoid lever for quadriceps extension.' },
    { id: 'bone_tibia_fibula', name: 'Tibia & Fibula', layer: 'skeleton', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Lower leg weight-bearing column.' },
    { id: 'bone_foot_arch', name: 'Foot Tripod & Tarsals (Calcaneus/Metatarsals)', layer: 'skeleton', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Heel, 1st & 5th metatarsal ground-contact foundation.' },

    // --- SUPERFICIAL MUSCLES (27) ---
    { id: 'scm', name: 'Sternocleidomastoid (SCM)', layer: 'superficial', region: 'Head & Neck', views: ['anterior'], note: 'Lateral neck flexor & contralateral rotator.' },
    { id: 'upper_trap', name: 'Upper Trapezius', layer: 'superficial', region: 'Shoulder & Cuff', views: ['anterior', 'posterior'], note: 'Scapular elevator & upward rotator.' },
    { id: 'mid_trap', name: 'Middle Trapezius', layer: 'superficial', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Scapular retractor and horizontal stabilizer.' },
    { id: 'lower_trap', name: 'Lower Trapezius', layer: 'superficial', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Upwardly rotates and posteriorly tilts the scapula.' },
    { id: 'deltoid_ant', name: 'Anterior Deltoid', layer: 'superficial', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Shoulder flexion & overhead pressing.' },
    { id: 'deltoid_lat', name: 'Lateral Deltoid', layer: 'superficial', region: 'Shoulder & Cuff', views: ['anterior', 'posterior'], note: 'Scaption & shoulder abduction.' },
    { id: 'deltoid_post', name: 'Posterior Deltoid', layer: 'superficial', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Horizontal abduction & external rotation assist.' },
    { id: 'pec_major', name: 'Pectoralis Major', layer: 'superficial', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Horizontal adduction & internal rotation.' },
    { id: 'lats', name: 'Latissimus Dorsi', layer: 'superficial', region: 'Core & Spine', views: ['posterior'], note: 'Vertical pulling, humeral extension & internal rotation.' },
    { id: 'biceps_brachii', name: 'Biceps Brachii', layer: 'superficial', region: 'Arms', views: ['anterior'], note: 'Elbow flexion & forearm supination.' },
    { id: 'brachioradialis', name: 'Brachioradialis', layer: 'superficial', region: 'Arms', views: ['anterior', 'posterior'], note: 'Neutral-grip elbow flexor & forearm stabilizer.' },
    { id: 'triceps_brachii', name: 'Triceps Brachii', layer: 'superficial', region: 'Arms', views: ['posterior'], note: 'Elbow extension & overhead shoulder stability.' },
    { id: 'forearm_flexors', name: 'Forearm Flexors', layer: 'superficial', region: 'Arms', views: ['anterior'], note: 'Grip, wrist flexion & setting/blocking durability.' },
    { id: 'forearm_extensors', name: 'Forearm Extensors', layer: 'superficial', region: 'Arms', views: ['posterior'], note: 'Wrist extension & lateral elbow stability.' },
    { id: 'rectus_abdominis', name: 'Rectus Abdominis', layer: 'superficial', region: 'Core & Spine', views: ['anterior'], note: 'Posterior pelvic tilt & ribcage depression.' },
    { id: 'obliques', name: 'External & Internal Obliques', layer: 'superficial', region: 'Core & Spine', views: ['anterior', 'posterior'], note: 'Ribcage depression, anti-lateral flexion & rotational coil.' },
    { id: 'erector_spinae', name: 'Erector Spinae', layer: 'superficial', region: 'Core & Spine', views: ['posterior'], note: 'Spinal extension & anti-flexion guy-wire.' },
    { id: 'glute_max', name: 'Gluteus Maximus', layer: 'superficial', region: 'Hip & Pelvis', views: ['posterior'], note: 'Hip extension, external rotation & jump propulsion.' },
    { id: 'glute_med', name: 'Gluteus Medius', layer: 'superficial', region: 'Hip & Pelvis', views: ['anterior', 'posterior'], note: 'Frontal-plane pelvic stabilization & knee valgus prevention.' },
    { id: 'tfl', name: 'Tensor Fasciae Latae (TFL)', layer: 'superficial', region: 'Hip & Pelvis', views: ['anterior'], note: 'Hip internal rotator & IT band tensioner.' },
    { id: 'sartorius', name: 'Sartorius', layer: 'superficial', region: 'Knee & Thigh', views: ['anterior'], note: 'Hip flexion/ER & medial knee crossing.' },
    { id: 'quads', name: 'Quadriceps (Rectus Femoris & Vastus)', layer: 'superficial', region: 'Knee & Thigh', views: ['anterior'], note: 'Primary knee extension & approach-jump braking.' },
    { id: 'vmo', name: 'Vastus Medialis Oblique (VMO)', layer: 'superficial', region: 'Knee & Thigh', views: ['anterior'], note: 'Terminal knee extension & medial patellar tracking.' },
    { id: 'hamstrings', name: 'Hamstrings (Biceps Femoris / Semitendinosus)', layer: 'superficial', region: 'Knee & Thigh', views: ['posterior'], note: 'Posterior pelvic tilt, hip extension & eccentric deceleration.' },
    { id: 'gastrocnemius', name: 'Gastrocnemius', layer: 'superficial', region: 'Foot & Ankle', views: ['posterior'], note: 'Straight-knee plantarflexion & elastic jump stiffness.' },
    { id: 'peroneals', name: 'Peroneals (Fibularis Longus & Brevis)', layer: 'superficial', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Lateral ankle stability & 1st metatarsal plantarflexion.' },
    { id: 'tibialis_anterior', name: 'Tibialis Anterior', layer: 'superficial', region: 'Foot & Ankle', views: ['anterior'], note: 'Ankle dorsiflexion & heel-strike deceleration.' },

    // --- DEEP MUSCLES & STABILIZERS (20) ---
    { id: 'scalenes', name: 'Scalenes (Anterior/Middle/Posterior)', layer: 'deep', region: 'Head & Neck', views: ['anterior'], note: 'First-rib elevators & lateral cervical stabilizers.' },
    { id: 'levator_scapulae', name: 'Levator Scapulae', layer: 'deep', region: 'Head & Neck', views: ['posterior'], note: 'Elevates and downwardly rotates the scapula.' },
    { id: 'pec_minor', name: 'Pectoralis Minor', layer: 'deep', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Anteriorly tilts and depresses the scapula when short.' },
    { id: 'coracobrachialis', name: 'Coracobrachialis', layer: 'deep', region: 'Arms', views: ['anterior'], note: 'Anterior shoulder flexion & adduction stabilizer.' },
    { id: 'brachialis', name: 'Brachialis', layer: 'deep', region: 'Arms', views: ['anterior'], note: 'Deep pure elbow flexor beneath biceps.' },
    { id: 'serratus_anterior', name: 'Serratus Anterior', layer: 'deep', region: 'Shoulder & Cuff', views: ['anterior', 'posterior'], note: 'Key scapular protraction & upward rotation driver.' },
    { id: 'subscapularis', name: 'Subscapularis', layer: 'deep', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Anterior rotator cuff internal rotator & humeral centerer.' },
    { id: 'supraspinatus', name: 'Supraspinatus', layer: 'deep', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Initiates scaption and compresses humeral head.' },
    { id: 'infraspinatus', name: 'Infraspinatus', layer: 'deep', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Primary external rotator & overhead spike decelerator.' },
    { id: 'teres_minor', name: 'Teres Minor', layer: 'deep', region: 'Shoulder & Cuff', views: ['posterior'], note: 'High-angle 90/90 external rotation & posterior humeral stability.' },
    { id: 'teres_major', name: 'Teres Major', layer: 'deep', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Shoulder internal rotator & adductor ("lat\'s little helper").' },
    { id: 'rhomboids', name: 'Rhomboids (Major & Minor)', layer: 'deep', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Scapular retraction & medial border control.' },
    { id: 'transverse_abdominis', name: 'Transverse Abdominis & Diaphragm', layer: 'deep', region: 'Core & Spine', views: ['anterior'], note: 'Intra-abdominal pressure & rib-pelvis stacking.' },
    { id: 'ql', name: 'Quadratus Lumborum (QL)', layer: 'deep', region: 'Core & Spine', views: ['posterior'], note: 'Lateral pelvic stabilizer; counter-braced in suitcase carries.' },
    { id: 'psoas', name: 'Iliopsoas (Psoas Major & Iliacus)', layer: 'deep', region: 'Hip & Pelvis', views: ['anterior'], note: 'Deep hip flexor; anterior pelvic tilt driver when hypertonic.' },
    { id: 'glute_min', name: 'Gluteus Minimus', layer: 'deep', region: 'Hip & Pelvis', views: ['posterior'], note: 'Deep hip abductor & internal rotator.' },
    { id: 'adductor_magnus', name: 'Adductor Magnus & Hip Adductors', layer: 'deep', region: 'Hip & Pelvis', views: ['anterior', 'posterior'], note: 'Seats femoral head & supports hip internal rotation.' },
    { id: 'deep_hip_rotators', name: 'Deep Hip Rotators (Piriformis/Obturators)', layer: 'deep', region: 'Hip & Pelvis', views: ['posterior'], note: 'Hip capsule rotation & femoral head centering.' },
    { id: 'popliteus', name: 'Popliteus', layer: 'deep', region: 'Knee & Thigh', views: ['posterior'], note: 'Unlocks the knee & controls tibial rotation.' },
    { id: 'soleus', name: 'Soleus', layer: 'deep', region: 'Foot & Ankle', views: ['posterior'], note: 'Bent-knee plantarflexor; primary landing shock absorber.' },
    { id: 'tibialis_posterior', name: 'Tibialis Posterior', layer: 'deep', region: 'Foot & Ankle', views: ['posterior'], note: 'Dynamic sling supporting the medial longitudinal arch.' },
    { id: 'intrinsic_foot', name: 'Intrinsic Foot Muscles (Abductor Hallucis)', layer: 'deep', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Domes the medial arch during short-foot holds.' },

    // --- TENDONS & LIGAMENTS (14) ---
    { id: 'rotator_cuff_tendon', name: 'Rotator Cuff Tendon Complex', layer: 'tendons', region: 'Shoulder & Cuff', views: ['anterior', 'posterior'], note: 'Supraspinatus/Infraspinatus/Teres Minor insertion cuff.' },
    { id: 'biceps_tendon', name: 'Long Head Biceps Tendon', layer: 'tendons', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Anterior glenohumeral groove stabilizer.' },
    { id: 'distal_biceps_tendon', name: 'Distal Biceps Tendon', layer: 'tendons', region: 'Arms', views: ['anterior'], note: 'Inserts onto radial tuberosity at elbow.' },
    { id: 'triceps_tendon', name: 'Distal Triceps Tendon', layer: 'tendons', region: 'Arms', views: ['posterior'], note: 'Inserts onto olecranon; absorbs overhead whip extension.' },
    { id: 'wrist_extensor_tendon', name: 'Common Wrist Extensor & Flexor Tendons', layer: 'tendons', region: 'Arms', views: ['anterior', 'posterior'], note: 'Absorbs volleyball setting and blocking impacts.' },
    { id: 'quad_tendon', name: 'Quadriceps Tendon', layer: 'tendons', region: 'Knee & Thigh', views: ['anterior'], note: 'Connects quadriceps above the patella.' },
    { id: 'patellar_tendon', name: 'Patellar Tendon', layer: 'tendons', region: 'Knee & Thigh', views: ['anterior'], note: 'Transfers quadriceps force during jumping and landing.' },
    { id: 'acl_pcl', name: 'ACL & PCL (Cruciate Ligaments)', layer: 'tendons', region: 'Knee & Thigh', views: ['anterior', 'posterior'], note: 'Central knee anteroposterior & rotational stability.' },
    { id: 'mcl_lcl', name: 'MCL & LCL (Collateral Ligaments)', layer: 'tendons', region: 'Knee & Thigh', views: ['anterior', 'posterior'], note: 'Medial/lateral knee valgus & varus restraints.' },
    { id: 'it_band', name: 'Iliotibial (IT) Band', layer: 'tendons', region: 'Knee & Thigh', views: ['anterior', 'posterior'], note: 'Lateral fascial tensioner from TFL/glute to tibia.' },
    { id: 'prox_hamstring_tendon', name: 'Proximal Hamstring Tendon', layer: 'tendons', region: 'Hip & Pelvis', views: ['posterior'], note: 'Originates at ischial tuberosity; high eccentric load.' },
    { id: 'achilles_tendon', name: 'Achilles Tendon', layer: 'tendons', region: 'Foot & Ankle', views: ['posterior'], note: 'High-stiffness elastic spring for vertical jumping.' },
    { id: 'ankle_ligaments', name: 'ATFL & Deltoid Ankle Ligaments', layer: 'tendons', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Primary lateral/medial ankle sprain restraints.' },
    { id: 'plantar_fascia', name: 'Plantar Fascia', layer: 'tendons', region: 'Foot & Ankle', views: ['posterior'], note: 'Windlass mechanism stabilizing the foot arch.' },

    // --- NERVES (6) ---
    { id: 'nerve_brachial', name: 'Brachial Plexus (C5–T1)', layer: 'nerves', region: 'Shoulder & Cuff', views: ['anterior', 'posterior'], note: 'Innervates shoulder girdle, rotator cuff, and upper limb.' },
    { id: 'nerve_suprascapular', name: 'Suprascapular & Axillary Nerves', layer: 'nerves', region: 'Shoulder & Cuff', views: ['posterior'], note: 'Motor supply to supraspinatus, infraspinatus, teres minor, deltoid.' },
    { id: 'nerve_long_thoracic', name: 'Long Thoracic Nerve', layer: 'nerves', region: 'Shoulder & Cuff', views: ['anterior'], note: 'Motor supply to Serratus Anterior.' },
    { id: 'nerve_arm', name: 'Median, Ulnar & Radial Nerves', layer: 'nerves', region: 'Arms', views: ['anterior', 'posterior'], note: 'Forearm, wrist, and hand motor/sensory supply.' },
    { id: 'nerve_femoral', name: 'Femoral Nerve (L2–L4)', layer: 'nerves', region: 'Knee & Thigh', views: ['anterior'], note: 'Motor supply to Iliopsoas and Quadriceps.' },
    { id: 'nerve_sciatic', name: 'Sciatic, Tibial & Peroneal Nerves (L4–S3)', layer: 'nerves', region: 'Foot & Ankle', views: ['posterior'], note: 'Motor supply to Hamstrings, Calf, Peroneals, and Intrinsic Foot.' }
  ];

  const STRUCT_MAP = Object.fromEntries(STRUCTURES.map((s) => [s.id, s]));

  // Region camera focus presets { zoom, tx, ty }
  const REGIONS = [
    { id: 'all', label: 'Full Body', zoom: 1, tx: 0, ty: 0 },
    { id: 'Head & Neck', label: 'Head & Neck', zoom: 2.2, tx: 0, ty: 240 },
    { id: 'Shoulder & Cuff', label: 'Shoulder & Cuff', zoom: 2.0, tx: 0, ty: 165 },
    { id: 'Core & Spine', label: 'Core & Spine', zoom: 1.85, tx: 0, ty: 80 },
    { id: 'Arms', label: 'Arms & Wrist', zoom: 1.5, tx: 0, ty: 65 },
    { id: 'Hip & Pelvis', label: 'Hip & Pelvis', zoom: 1.95, tx: 0, ty: -10 },
    { id: 'Knee & Thigh', label: 'Knee & Thigh', zoom: 1.9, tx: 0, ty: -125 },
    { id: 'Foot & Ankle', label: 'Foot & Ankle', zoom: 2.2, tx: 0, ty: -245 }
  ];

  const state = {
    view: 'anterior',
    layers: { skeleton: true, superficial: true, deep: true, tendons: true, nerves: false },
    selectedId: null,
    activeRegion: 'all',
    zoom: 1,
    tx: 0,
    ty: 0,
    heatmapDays: 7,
    volumeByStruct: {}
  };

  let gestureBound = false;

  function applyTransform() {
    const svg = document.getElementById('atlas-svg-el');
    if (svg) {
      svg.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.zoom})`;
    }
  }

  function svgDefs() {
    return `<defs>
      <linearGradient id="gradMuscleSup" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FB7185"/>
        <stop offset="55%" stop-color="#E11D48"/>
        <stop offset="100%" stop-color="#9F1239"/>
      </linearGradient>
      <linearGradient id="gradMuscleDeep" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#A78BFA"/>
        <stop offset="60%" stop-color="#7C3AED"/>
        <stop offset="100%" stop-color="#4C1D95"/>
      </linearGradient>
      <linearGradient id="gradMuscleTeal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#22D3EE"/>
        <stop offset="100%" stop-color="#0284C7"/>
      </linearGradient>
      <linearGradient id="gradBone" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#E2E8F0"/>
        <stop offset="50%" stop-color="#CBD5E1"/>
        <stop offset="100%" stop-color="#94A3B8"/>
      </linearGradient>
      <linearGradient id="gradTendon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#BAE6FD"/>
      </linearGradient>
    </defs>`;
  }

  function node(id, shapeTag, attrs, baseFill, baseStroke, opacity = 0.84) {
    const s = STRUCT_MAP[id];
    const isSelected = state.selectedId === id;
    const heat = state.heatmapDays > 0 ? (state.volumeByStruct[id] || 0) : 0;

    let fill = baseFill;
    let fillOp = opacity;
    if (heat > 0 && s && s.layer !== 'skeleton' && s.layer !== 'nerves') {
      const intensity = Math.min(1, heat / 12);
      fill = intensity > 0.65 ? '#F59E0B' : '#14B8A6';
      fillOp = 0.55 + intensity * 0.42;
    }

    const attrStr = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
    return `<${shapeTag} class="anat-node ${isSelected ? 'selected' : ''}" data-anat-id="${id}" ${attrStr} fill="${fill}" fill-opacity="${fillOp}" stroke="${baseStroke}" stroke-width="${isSelected ? 2.4 : 0.9}" stroke-linecap="round" stroke-linejoin="round" />`;
  }

  function buildAnteriorSVG() {
    const L = state.layers;
    let out = svgDefs();

    // Organic Body Contour
    out += `<g class="anat-silhouette" pointer-events="none" opacity="0.24">
      <path d="M180 24 C159 24 149 43 151 67 C152 84 162 95 166 104 L165 119 C139 125 111 134 101 154 C89 178 82 222 71 270 C61 312 49 348 44 373 C42 385 55 388 61 376 C73 348 89 306 102 264 L117 206 C122 248 125 292 119 334 C111 376 113 436 125 504 C133 556 135 616 137 662 L124 689 C122 697 144 699 157 692 L163 664 C167 610 173 544 176 472 L180 412 L184 472 C187 544 193 610 197 664 L203 692 C216 699 238 697 236 689 L223 662 C225 616 227 556 235 504 C247 436 249 376 241 334 C235 292 238 248 243 206 L258 264 C271 306 287 348 299 376 C305 388 318 385 316 373 C311 348 299 312 289 270 C278 222 271 178 259 154 C249 134 221 125 195 119 L194 104 C198 95 208 84 209 67 C211 43 201 24 180 24 Z" fill="#1E293B" stroke="#475569" stroke-width="1.3"/>
    </g>`;

    if (L.skeleton) {
      out += `<g class="layer-skeleton">`;
      out += node('bone_cranium', 'path', { d: 'M180 28 C161 28 153 46 155 67 C157 85 167 99 180 101 C193 99 203 85 205 67 C207 46 199 28 180 28 Z' }, 'url(#gradBone)', '#94A3B8', 0.36);
      out += node('bone_cervical', 'rect', { x: 173, y: 101, width: 14, height: 24, rx: 5 }, 'url(#gradBone)', '#94A3B8', 0.48);
      out += node('bone_clavicle', 'path', { d: 'M176 128 Q144 121 113 138 L115 144 Q145 130 176 135 Z M184 128 Q216 121 247 138 L245 144 Q215 130 184 135 Z' }, 'url(#gradBone)', '#94A3B8', 0.72);
      out += node('bone_sternum_ribs', 'path', { d: 'M175 132 L185 132 L184 218 L176 218 Z M139 148 Q180 139 221 148 Q233 188 221 244 Q180 232 139 244 Q127 188 139 148 Z' }, 'url(#gradBone)', '#94A3B8', 0.28);
      out += node('bone_pelvis', 'path', { d: 'M131 307 Q154 292 180 314 Q206 292 229 307 Q237 338 214 363 Q196 371 180 356 Q164 371 146 363 Q123 338 131 307 Z' }, 'url(#gradBone)', '#94A3B8', 0.44);
      out += node('bone_humerus', 'path', { d: 'M107 152 L118 154 L106 258 L95 256 Z M253 152 L242 154 L254 258 L265 256 Z' }, 'url(#gradBone)', '#94A3B8', 0.42);
      out += node('bone_radius_ulna', 'path', { d: 'M94 262 L105 264 L72 354 L63 350 Z M266 262 L255 264 L288 354 L297 350 Z' }, 'url(#gradBone)', '#94A3B8', 0.42);
      out += node('bone_hand_carpals', 'path', { d: 'M57 354 L70 358 L61 382 L47 376 Z M303 354 L290 358 L299 382 L313 376 Z' }, 'url(#gradBone)', '#94A3B8', 0.55);
      out += node('bone_femur', 'path', { d: 'M139 354 L154 358 L160 492 L145 492 Z M221 354 L206 358 L200 492 L215 492 Z' }, 'url(#gradBone)', '#94A3B8', 0.42);
      out += node('bone_patella', 'path', { d: 'M145 492 A9 11 0 1 0 163 492 A9 11 0 1 0 145 492 Z M197 492 A9 11 0 1 0 215 492 A9 11 0 1 0 197 492 Z' }, 'url(#gradBone)', '#94A3B8', 0.72);
      out += node('bone_tibia_fibula', 'path', { d: 'M145 510 L160 510 L156 656 L143 656 Z M215 510 L200 510 L204 656 L217 656 Z' }, 'url(#gradBone)', '#94A3B8', 0.42);
      out += node('bone_foot_arch', 'path', { d: 'M139 660 L160 660 L156 692 L126 692 Z M200 660 L221 660 L234 692 L204 692 Z' }, 'url(#gradBone)', '#94A3B8', 0.58);
      out += `</g>`;
    }

    if (L.deep) {
      out += `<g class="layer-deep">`;
      out += node('scalenes', 'path', { d: 'M166 104 L155 128 L163 130 L172 106 Z M194 104 L205 128 L197 130 L188 106 Z' }, 'url(#gradMuscleDeep)', '#C4B5FD', 0.78);
      out += node('pec_minor', 'path', { d: 'M122 146 L154 172 L144 190 L118 154 Z M238 146 L206 172 L216 190 L242 154 Z' }, 'url(#gradMuscleDeep)', '#C4B5FD', 0.72);
      out += node('subscapularis', 'path', { d: 'M116 154 Q130 164 128 188 L112 174 Z M244 154 Q230 164 232 188 L248 174 Z' }, 'url(#gradMuscleDeep)', '#C4B5FD', 0.74);
      out += node('coracobrachialis', 'path', { d: 'M112 162 L120 168 L112 214 L106 208 Z M248 162 L240 168 L248 214 L254 208 Z' }, 'url(#gradMuscleDeep)', '#DDD6FE', 0.74);
      out += node('brachialis', 'path', { d: 'M95 224 L107 224 L104 256 L92 254 Z M265 224 L253 224 L256 256 L268 254 Z' }, 'url(#gradMuscleDeep)', '#DDD6FE', 0.76);
      out += node('serratus_anterior', 'path', { d: 'M124 196 Q138 202 142 214 L138 244 Q128 240 124 234 Z M236 196 Q222 202 218 214 L222 244 Q232 240 236 234 Z' }, 'url(#gradMuscleTeal)', '#67E8F9', 0.82);
      out += node('transverse_abdominis', 'path', { d: 'M146 232 Q180 220 214 232 L212 308 Q180 318 148 308 Z' }, 'url(#gradMuscleDeep)', '#A5B4FC', 0.42);
      out += node('psoas', 'path', { d: 'M162 270 L174 270 L156 368 L146 364 Z M198 270 L186 270 L204 368 L214 364 Z' }, 'url(#gradMuscleDeep)', '#D8B4FE', 0.74);
      out += node('adductor_magnus', 'path', { d: 'M158 358 L177 368 L166 462 L152 454 Z M202 358 L183 368 L194 462 L208 454 Z' }, 'url(#gradMuscleDeep)', '#D8B4FE', 0.72);
      out += node('intrinsic_foot', 'path', { d: 'M133 676 Q146 670 156 680 L154 691 L130 691 Z M227 676 Q214 670 204 680 L206 691 L230 691 Z' }, 'url(#gradMuscleTeal)', '#7DD3FC', 0.86);
      out += `</g>`;
    }

    if (L.superficial) {
      out += `<g class="layer-superficial">`;
      out += node('scm', 'path', { d: 'M164 96 L175 128 L169 129 L158 98 Z M196 96 L185 128 L191 129 L202 98 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.78);
      out += node('upper_trap', 'path', { d: 'M164 108 Q144 122 128 133 L156 128 Z M196 108 Q216 122 232 133 L204 128 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.74);
      out += node('pec_major', 'path', { d: 'M178 140 Q150 138 126 146 Q118 176 134 198 Q158 206 178 194 Z M182 140 Q210 138 234 146 Q242 176 226 198 Q202 206 182 194 Z' }, 'url(#gradMuscleSup)', '#FB7185', 0.74);
      out += node('deltoid_ant', 'path', { d: 'M122 140 Q106 146 104 176 L118 188 L126 154 Z M238 140 Q254 146 256 176 L242 188 L234 154 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.8);
      out += node('deltoid_lat', 'path', { d: 'M104 148 Q93 166 96 194 L108 186 L112 152 Z M256 148 Q267 166 264 194 L252 186 L248 152 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.8);
      out += node('biceps_brachii', 'path', { d: 'M100 192 Q89 222 94 252 L110 250 Q114 220 112 192 Z M260 192 Q271 222 266 252 L250 250 Q246 220 248 192 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.8);
      out += node('brachioradialis', 'path', { d: 'M90 258 Q79 286 70 318 L79 322 Q90 290 98 262 Z M270 258 Q281 286 290 318 L281 322 Q270 290 262 262 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.82);
      out += node('forearm_flexors', 'path', { d: 'M98 266 Q84 304 74 342 L84 346 Q98 308 107 270 Z M262 266 Q276 304 286 342 L276 346 Q262 308 253 270 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.78);
      out += node('rectus_abdominis', 'path', { d: 'M162 206 L178 206 L178 324 L164 316 Z M182 206 L198 206 L196 316 L182 324 Z' }, 'url(#gradMuscleSup)', '#FB7185', 0.7);
      out += node('obliques', 'path', { d: 'M132 214 L158 214 L158 312 L134 302 Z M228 214 L202 214 L202 312 L226 302 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.7);
      out += node('glute_med', 'path', { d: 'M126 314 Q116 334 121 356 L136 350 L138 318 Z M234 314 Q244 334 239 356 L224 350 L222 318 Z' }, 'url(#gradMuscleSup)', '#F9A8D4', 0.78);
      out += node('tfl', 'path', { d: 'M122 348 L134 350 L132 396 L121 390 Z M238 348 L226 350 L228 396 L239 390 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.8);
      out += node('quads', 'path', { d: 'M126 364 Q142 356 156 370 L160 476 L138 478 Q122 426 126 364 Z M234 364 Q218 356 204 370 L200 476 L222 478 Q238 426 234 364 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.72);
      out += node('vmo', 'path', { d: 'M152 436 Q164 446 164 478 L150 480 Q146 456 152 436 Z M208 436 Q196 446 196 478 L210 480 Q214 456 208 436 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.86);
      out += node('sartorius', 'path', { d: 'M134 352 Q154 412 164 494 L158 496 Q146 416 128 356 Z M226 352 Q206 412 196 494 L202 496 Q214 416 232 356 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.65);
      out += node('tibialis_anterior', 'path', { d: 'M140 520 L152 522 L150 634 L140 630 Z M220 520 L208 522 L210 634 L220 630 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.82);
      out += node('peroneals', 'path', { d: 'M132 526 L140 526 L138 640 L132 636 Z M228 526 L220 526 L222 640 L228 636 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.8);
      out += `</g>`;
    }

    if (L.tendons) {
      out += `<g class="layer-tendons">`;
      out += node('rotator_cuff_tendon', 'path', { d: 'M112 138 Q122 142 122 156 L114 158 Q106 148 112 138 Z M248 138 Q238 142 238 156 L246 158 Q254 148 248 138 Z' }, 'url(#gradTendon)', '#38BDF8', 0.92);
      out += node('biceps_tendon', 'path', { d: 'M111 156 L116 156 L110 194 L105 194 Z M249 156 L244 156 L250 194 L255 194 Z' }, 'url(#gradTendon)', '#38BDF8', 0.9);
      out += node('distal_biceps_tendon', 'path', { d: 'M98 250 L106 250 L103 268 L96 268 Z M262 250 L254 250 L257 268 L264 268 Z' }, 'url(#gradTendon)', '#38BDF8', 0.92);
      out += node('wrist_extensor_tendon', 'path', { d: 'M62 342 L76 346 L68 364 L56 360 Z M298 342 L284 346 L292 364 L304 360 Z' }, 'url(#gradTendon)', '#38BDF8', 0.9);
      out += node('it_band', 'path', { d: 'M121 356 L128 358 L138 494 L132 494 Z M239 356 L232 358 L222 494 L228 494 Z' }, 'url(#gradTendon)', '#38BDF8', 0.86);
      out += node('quad_tendon', 'path', { d: 'M146 474 L162 474 L160 490 L148 490 Z M198 474 L214 474 L212 490 L200 490 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.92);
      out += node('patellar_tendon', 'path', { d: 'M148 502 L160 502 L158 532 L150 532 Z M200 502 L212 502 L210 532 L202 532 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.96);
      out += node('acl_pcl', 'path', { d: 'M150 493 L158 503 M158 493 L150 503 M202 493 L210 503 M210 493 L202 503' }, 'none', '#38BDF8', 1);
      out += node('mcl_lcl', 'path', { d: 'M139 488 L141 512 M164 488 L163 512 M196 488 L197 512 M221 488 L219 512' }, 'none', '#7DD3FC', 0.95);
      out += node('ankle_ligaments', 'path', { d: 'M138 648 L156 660 L140 666 Z M222 648 L204 660 L220 666 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.92);
      out += `</g>`;
    }

    if (L.nerves) {
      out += `<g class="layer-nerves">`;
      out += node('nerve_brachial', 'path', { d: 'M172 114 Q142 128 112 152 L92 252 M188 114 Q218 128 248 152 L268 252' }, 'none', '#FACC15', 1);
      out += node('nerve_arm', 'path', { d: 'M92 252 L66 356 M268 252 L294 356' }, 'none', '#FDE047', 1);
      out += node('nerve_long_thoracic', 'path', { d: 'M136 138 L130 236 M224 138 L230 236' }, 'none', '#FDE047', 1);
      out += node('nerve_femoral', 'path', { d: 'M168 310 Q152 356 146 476 M192 310 Q208 356 214 476' }, 'none', '#FACC15', 1);
      out += `</g>`;
    }

    return `<svg viewBox="0 0 360 720" xmlns="http://www.w3.org/2000/svg" id="atlas-svg-el">${out}</svg>`;
  }

  function buildPosteriorSVG() {
    const L = state.layers;
    let out = svgDefs();

    out += `<g class="anat-silhouette" pointer-events="none" opacity="0.24">
      <path d="M180 24 C159 24 149 43 151 67 C152 84 162 95 166 104 L165 119 C139 125 111 134 101 154 C89 178 82 222 71 270 C61 312 49 348 44 373 C42 385 55 388 61 376 C73 348 89 306 102 264 L117 206 C122 248 125 292 119 334 C111 376 113 436 125 504 C133 556 135 616 137 662 L134 692 L162 692 L163 664 C167 610 173 544 176 472 L180 412 L184 472 C187 544 193 610 197 664 L198 692 L226 692 L223 662 C225 616 227 556 235 504 C247 436 249 376 241 334 C235 292 238 248 243 206 L258 264 C271 306 287 348 299 376 C305 388 318 385 316 373 C311 348 299 312 289 270 C278 222 271 178 259 154 C249 134 221 125 195 119 L194 104 C198 95 208 84 209 67 C211 43 201 24 180 24 Z" fill="#1E293B" stroke="#475569" stroke-width="1.3"/>
    </g>`;

    if (L.skeleton) {
      out += `<g class="layer-skeleton">`;
      out += node('bone_cranium', 'path', { d: 'M180 28 C161 28 153 46 155 67 C157 85 167 99 180 101 C193 99 203 85 205 67 C207 46 199 28 180 28 Z' }, 'url(#gradBone)', '#94A3B8', 0.36);
      out += node('bone_cervical', 'rect', { x: 174, y: 101, width: 12, height: 24, rx: 4 }, 'url(#gradBone)', '#94A3B8', 0.48);
      out += node('bone_thoracic_spine', 'rect', { x: 174, y: 126, width: 12, height: 118, rx: 4 }, 'url(#gradBone)', '#94A3B8', 0.56);
      out += node('bone_lumbar_spine', 'rect', { x: 173, y: 246, width: 14, height: 66, rx: 4 }, 'url(#gradBone)', '#94A3B8', 0.58);
      out += node('bone_scapula', 'path', { d: 'M126 142 L166 144 L158 206 Z M234 142 L194 144 L202 206 Z' }, 'url(#gradBone)', '#94A3B8', 0.56);
      out += node('bone_sternum_ribs', 'path', { d: 'M136 150 Q180 144 224 150 Q232 192 220 244 Q180 236 140 244 Q128 192 136 150 Z' }, 'url(#gradBone)', '#94A3B8', 0.24);
      out += node('bone_pelvis', 'path', { d: 'M131 307 Q154 292 180 314 Q206 292 229 307 Q237 338 214 363 Q180 371 146 363 Q123 338 131 307 Z' }, 'url(#gradBone)', '#94A3B8', 0.44);
      out += node('bone_humerus', 'path', { d: 'M107 152 L118 154 L106 258 L95 256 Z M253 152 L242 154 L254 258 L265 256 Z' }, 'url(#gradBone)', '#94A3B8', 0.38);
      out += node('bone_radius_ulna', 'path', { d: 'M94 262 L105 264 L72 354 L63 350 Z M266 262 L255 264 L288 354 L297 350 Z' }, 'url(#gradBone)', '#94A3B8', 0.38);
      out += node('bone_hand_carpals', 'path', { d: 'M57 354 L70 358 L61 382 L47 376 Z M303 354 L290 358 L299 382 L313 376 Z' }, 'url(#gradBone)', '#94A3B8', 0.55);
      out += node('bone_femur', 'path', { d: 'M139 354 L154 358 L160 492 L145 492 Z M221 354 L206 358 L200 492 L215 492 Z' }, 'url(#gradBone)', '#94A3B8', 0.38);
      out += node('bone_tibia_fibula', 'path', { d: 'M145 510 L160 510 L156 656 L143 656 Z M215 510 L200 510 L204 656 L217 656 Z' }, 'url(#gradBone)', '#94A3B8', 0.38);
      out += node('bone_foot_arch', 'path', { d: 'M139 660 L160 660 L160 692 L136 692 Z M200 660 L221 660 L224 692 L200 692 Z' }, 'url(#gradBone)', '#94A3B8', 0.56);
      out += `</g>`;
    }

    if (L.deep) {
      out += `<g class="layer-deep">`;
      out += node('levator_scapulae', 'path', { d: 'M166 106 L154 140 L163 142 L173 108 Z M194 106 L206 140 L197 142 L187 108 Z' }, 'url(#gradMuscleDeep)', '#C4B5FD', 0.8);
      out += node('supraspinatus', 'path', { d: 'M130 140 L162 142 L158 152 L126 148 Z M230 140 L198 142 L202 152 L234 148 Z' }, 'url(#gradMuscleDeep)', '#C4B5FD', 0.84);
      out += node('infraspinatus', 'path', { d: 'M128 152 L162 154 L156 184 L126 172 Z M232 152 L198 154 L204 184 L234 172 Z' }, 'url(#gradMuscleDeep)', '#DDD6FE', 0.84);
      out += node('teres_minor', 'path', { d: 'M124 174 L150 184 L146 196 L120 182 Z M236 174 L210 184 L214 196 L240 182 Z' }, 'url(#gradMuscleTeal)', '#A5F3FC', 0.9);
      out += node('teres_major', 'path', { d: 'M121 184 L152 196 L146 210 L118 194 Z M239 184 L208 196 L214 210 L242 194 Z' }, 'url(#gradMuscleDeep)', '#E9D5FF', 0.82);
      out += node('rhomboids', 'path', { d: 'M162 146 L176 140 L176 186 L158 192 Z M198 146 L184 140 L184 186 L202 192 Z' }, 'url(#gradMuscleDeep)', '#C7D2FE', 0.78);
      out += node('serratus_anterior', 'path', { d: 'M122 198 L134 206 L132 238 L122 232 Z M238 198 L226 206 L228 238 L238 232 Z' }, 'url(#gradMuscleTeal)', '#67E8F9', 0.78);
      out += node('ql', 'path', { d: 'M152 252 L172 252 L172 304 L146 302 Z M208 252 L188 252 L188 304 L214 302 Z' }, 'url(#gradMuscleDeep)', '#E9D5FF', 0.84);
      out += node('glute_min', 'path', { d: 'M128 322 L152 324 L148 342 L125 340 Z M232 322 L208 324 L212 342 L235 340 Z' }, 'url(#gradMuscleDeep)', '#DDD6FE', 0.78);
      out += node('deep_hip_rotators', 'path', { d: 'M140 342 L172 336 L170 356 L136 356 Z M220 342 L188 336 L190 356 L224 356 Z' }, 'url(#gradMuscleDeep)', '#DDD6FE', 0.78);
      out += node('adductor_magnus', 'path', { d: 'M162 376 L176 382 L170 462 L158 456 Z M198 376 L184 382 L190 462 L202 456 Z' }, 'url(#gradMuscleDeep)', '#D8B4FE', 0.7);
      out += node('popliteus', 'path', { d: 'M142 496 L158 504 L156 516 L142 508 Z M218 496 L202 504 L204 516 L218 508 Z' }, 'url(#gradMuscleTeal)', '#BAE6FD', 0.85);
      out += node('soleus', 'path', { d: 'M138 564 L162 564 L158 626 L142 626 Z M222 564 L198 564 L202 626 L218 626 Z' }, 'url(#gradMuscleTeal)', '#A5F3FC', 0.84);
      out += node('tibialis_posterior', 'path', { d: 'M152 574 L162 574 L160 656 L152 652 Z M208 574 L198 574 L200 656 L208 652 Z' }, 'url(#gradMuscleTeal)', '#BAE6FD', 0.86);
      out += `</g>`;
    }

    if (L.superficial) {
      out += `<g class="layer-superficial">`;
      out += node('upper_trap', 'path', { d: 'M174 102 L186 102 L226 138 L180 144 L134 138 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.68);
      out += node('mid_trap', 'path', { d: 'M142 142 L218 142 L208 170 L152 170 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.62);
      out += node('lower_trap', 'path', { d: 'M154 172 L206 172 L180 226 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.68);
      out += node('deltoid_post', 'path', { d: 'M122 140 Q106 150 108 182 L126 174 L130 148 Z M238 140 Q254 150 252 182 L234 174 L230 148 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.78);
      out += node('deltoid_lat', 'path', { d: 'M104 148 Q94 168 96 192 L108 184 L110 152 Z M256 148 Q266 168 264 192 L252 184 L250 152 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.76);
      out += node('lats', 'path', { d: 'M124 192 L156 202 L172 268 L138 262 Z M236 192 L204 202 L188 268 L222 262 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.68);
      out += node('erector_spinae', 'path', { d: 'M164 218 L176 218 L176 310 L160 308 Z M196 218 L184 218 L184 310 L200 308 Z' }, 'url(#gradMuscleSup)', '#FB7185', 0.72);
      out += node('triceps_brachii', 'path', { d: 'M100 190 L114 192 L106 246 L92 242 Z M260 190 L246 192 L254 246 L268 242 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.8);
      out += node('forearm_extensors', 'path', { d: 'M92 264 Q76 300 64 342 L78 346 Q94 306 106 268 Z M268 264 Q284 300 296 342 L282 346 Q266 306 254 268 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.76);
      out += node('glute_med', 'path', { d: 'M128 310 L158 314 L152 336 L124 334 Z M232 310 L202 314 L208 336 L236 334 Z' }, 'url(#gradMuscleSup)', '#F9A8D4', 0.75);
      out += node('glute_max', 'path', { d: 'M124 334 L176 328 L174 392 Q144 402 122 378 Z M236 334 L184 328 L186 392 Q216 402 238 378 Z' }, 'url(#gradMuscleSup)', '#FB7185', 0.72);
      out += node('hamstrings', 'path', { d: 'M126 392 L168 396 L162 494 L134 494 Z M234 392 L192 396 L198 494 L226 494 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.74);
      out += node('gastrocnemius', 'path', { d: 'M136 514 Q150 506 164 516 L160 584 Q150 594 138 584 Z M224 514 Q210 506 196 516 L200 584 Q210 594 222 584 Z' }, 'url(#gradMuscleSup)', '#FDA4AF', 0.78);
      out += node('peroneals', 'path', { d: 'M131 530 L138 530 L137 640 L131 636 Z M229 530 L222 530 L223 640 L229 636 Z' }, 'url(#gradMuscleSup)', '#FECDD3', 0.78);
      out += `</g>`;
    }

    if (L.tendons) {
      out += `<g class="layer-tendons">`;
      out += node('rotator_cuff_tendon', 'path', { d: 'M114 142 L126 146 L122 174 L112 168 Z M246 142 L234 146 L238 174 L248 168 Z' }, 'url(#gradTendon)', '#38BDF8', 0.92);
      out += node('triceps_tendon', 'path', { d: 'M95 244 L106 246 L103 266 L93 264 Z M265 244 L254 246 L257 266 L267 264 Z' }, 'url(#gradTendon)', '#38BDF8', 0.92);
      out += node('wrist_extensor_tendon', 'path', { d: 'M62 342 L76 346 L68 364 L56 360 Z M298 342 L284 346 L292 364 L304 360 Z' }, 'url(#gradTendon)', '#38BDF8', 0.9);
      out += node('prox_hamstring_tendon', 'path', { d: 'M144 378 L162 378 L160 398 L142 398 Z M216 378 L198 378 L200 398 L218 398 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.92);
      out += node('it_band', 'path', { d: 'M120 356 L127 358 L134 494 L128 494 Z M240 356 L233 358 L226 494 L232 494 Z' }, 'url(#gradTendon)', '#38BDF8', 0.84);
      out += node('achilles_tendon', 'path', { d: 'M144 584 L156 584 L154 666 L146 666 Z M216 584 L204 584 L206 666 L214 666 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.96);
      out += node('ankle_ligaments', 'path', { d: 'M138 648 L158 660 L140 668 Z M222 648 L202 660 L220 668 Z' }, 'url(#gradTendon)', '#38BDF8', 0.88);
      out += node('plantar_fascia', 'path', { d: 'M140 676 L160 676 L160 692 L138 692 Z M200 676 L220 676 L222 692 L200 692 Z' }, 'url(#gradTendon)', '#0EA5E9', 0.92);
      out += `</g>`;
    }

    if (L.nerves) {
      out += `<g class="layer-nerves">`;
      out += node('nerve_suprascapular', 'path', { d: 'M174 126 Q150 134 134 166 M186 126 Q210 134 226 166' }, 'none', '#FACC15', 1);
      out += node('nerve_brachial', 'path', { d: 'M168 118 Q138 134 110 156 L92 254 M192 118 Q222 134 250 156 L268 254' }, 'none', '#FDE047', 0.95);
      out += node('nerve_arm', 'path', { d: 'M92 254 L68 354 M268 254 L292 354' }, 'none', '#FACC15', 1);
      out += node('nerve_sciatic', 'path', { d: 'M172 318 Q154 358 148 496 L150 658 M188 318 Q206 358 212 496 L210 658' }, 'none', '#FACC15', 1);
      out += `</g>`;
    }

    return `<svg viewBox="0 0 360 720" xmlns="http://www.w3.org/2000/svg" id="atlas-svg-el">${out}</svg>`;
  }

  function ensureRegionBar() {
    const toolbar = document.querySelector('.atlas-toolbar');
    if (!toolbar || document.getElementById('atlas-region-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'atlas-region-bar';
    bar.className = 'atlas-region-bar';
    bar.innerHTML = REGIONS.map((r) => `
      <button class="chip ${state.activeRegion === r.id ? 'active' : ''}" data-atlas-region="${r.id}">${r.label}</button>
    `).join('');
    toolbar.appendChild(bar);

    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-atlas-region]');
      if (!btn) return;
      const rId = btn.getAttribute('data-atlas-region');
      const reg = REGIONS.find((x) => x.id === rId);
      if (!reg) return;
      state.activeRegion = rId;
      state.zoom = reg.zoom;
      state.tx = reg.tx;
      state.ty = reg.ty;
      bar.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.getAttribute('data-atlas-region') === rId));
      applyTransform();
    });
  }

  // Full Touch Pan, Two-Finger Pinch Zoom, and Mouse Drag/Wheel Zoom
  function bindPanZoomGestures(stage) {
    if (gestureBound) return;
    gestureBound = true;

    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, origTx = 0, origTy = 0;
    let pinchStartDist = 0, pinchStartZoom = 1;

    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      state.zoom = Math.max(0.75, Math.min(3.0, Number((state.zoom + delta).toFixed(2))));
      applyTransform();
    }, { passive: false });

    stage.addEventListener('mousedown', (e) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origTx = state.tx;
      origTy = state.ty;
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      state.tx = Math.max(-280, Math.min(280, origTx + dx));
      state.ty = Math.max(-340, Math.min(340, origTy + dy));
      applyTransform();
    });

    window.addEventListener('mouseup', () => { dragging = false; });

    // Touch Events (1-finger pan, 2-finger pinch zoom)
    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        dragging = true;
        moved = false;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        origTx = state.tx;
        origTy = state.ty;
      } else if (e.touches.length === 2) {
        dragging = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
        pinchStartZoom = state.zoom;
      }
    }, { passive: true });

    stage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && dragging) {
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          moved = true;
          e.preventDefault();
          state.tx = Math.max(-280, Math.min(280, origTx + dx));
          state.ty = Math.max(-340, Math.min(340, origTy + dy));
          applyTransform();
        }
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        state.zoom = Math.max(0.75, Math.min(3.2, Number((pinchStartZoom * (dist / pinchStartDist)).toFixed(2))));
        applyTransform();
      }
    }, { passive: false });

    stage.addEventListener('touchend', () => {
      dragging = false;
      pinchStartDist = 0;
    });

    stage._wasDragged = () => moved;
  }

  async function refreshHeatmap() {
    state.volumeByStruct = {};
    if (state.heatmapDays <= 0) return;

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - state.heatmapDays);
    const cutoffISO = cutoff.toISOString().slice(0, 10);

    const [sets, exercises] = await Promise.all([
      global.DB.db.sets.where('date').aboveOrEqual(cutoffISO).toArray(),
      global.DB.db.exercises.toArray()
    ]);
    const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));

    for (const s of sets) {
      if (s.completed === false || s.setType === 'W') continue;
      const ex = exMap[s.exerciseId];
      if (!ex) continue;
      for (const m of (ex.primaryMuscles || [])) {
        state.volumeByStruct[m] = (state.volumeByStruct[m] || 0) + 1;
      }
      for (const m of (ex.secondaryMuscles || [])) {
        state.volumeByStruct[m] = (state.volumeByStruct[m] || 0) + 0.5;
      }
    }
  }

  async function renderStage() {
    ensureRegionBar();
    const stage = document.getElementById('atlas-svg-stage');
    if (!stage) return;
    bindPanZoomGestures(stage);
    await refreshHeatmap();
    stage.innerHTML = state.view === 'anterior' ? buildAnteriorSVG() : buildPosteriorSVG();
    applyTransform();
    bindStageEvents(stage);
  }

  function bindStageEvents(stage) {
    const hoverPill = document.getElementById('atlas-hover-pill');
    stage.querySelectorAll('.anat-node').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        const id = el.getAttribute('data-anat-id');
        const st = STRUCT_MAP[id];
        if (st && hoverPill) {
          const setsCount = state.volumeByStruct[id] ? ` · ${state.volumeByStruct[id]} sets` : '';
          hoverPill.textContent = `${st.name} (${st.layer})${setsCount}`;
          hoverPill.classList.remove('hidden');
        }
      });
      el.addEventListener('mouseleave', () => {
        if (hoverPill) hoverPill.classList.add('hidden');
      });
      el.addEventListener('click', (e) => {
        if (stage._wasDragged && stage._wasDragged()) return;
        e.stopPropagation();
        selectStructure(el.getAttribute('data-anat-id'));
      });
    });
  }

  async function selectStructure(id) {
    const st = STRUCT_MAP[id];
    if (!st) return;
    state.selectedId = id;

    if (!st.views.includes(state.view) && st.views.length) {
      state.view = st.views[0];
      document.querySelectorAll('[data-atlas-view]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-atlas-view') === state.view);
      });
    }
    if (!state.layers[st.layer]) {
      state.layers[st.layer] = true;
      document.querySelectorAll('[data-atlas-layer]').forEach((b) => {
        if (b.getAttribute('data-atlas-layer') === st.layer) b.classList.add('active');
      });
    }

    await renderStage();
    await renderDetailPanel(st);
  }

  async function renderDetailPanel(st) {
    const panel = document.getElementById('atlas-detail-panel');
    if (!panel) return;

    const [exercises, categories, allSets] = await Promise.all([
      global.DB.db.exercises.toArray(),
      global.DB.db.categories.toArray(),
      global.DB.db.sets.toArray()
    ]);
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

    const primaryEx = exercises.filter((e) => (e.primaryMuscles || []).includes(st.id));
    const secondaryEx = exercises.filter((e) => (e.secondaryMuscles || []).includes(st.id));
    const primaryIds = new Set(primaryEx.map((e) => e.id));
    const secondaryIds = new Set(secondaryEx.map((e) => e.id));

    // Compute exact 7d load, 30d load, and last trained date for this structure
    const d7 = new Date(); d7.setDate(d7.getDate() - 7);
    const d30 = new Date(); d30.setDate(d30.getDate() - 30);
    const iso7 = d7.toISOString().slice(0, 10);
    const iso30 = d30.toISOString().slice(0, 10);

    let sets7 = 0, sets30 = 0, lastDate = null;
    for (const s of allSets) {
      if (s.completed === false || s.setType === 'W') continue;
      const w = primaryIds.has(s.exerciseId) ? 1 : (secondaryIds.has(s.exerciseId) ? 0.5 : 0);
      if (!w) continue;
      if (!lastDate || s.date > lastDate) lastDate = s.date;
      if (s.date >= iso7) sets7 += w;
      if (s.date >= iso30) sets30 += w;
    }

    const renderExRow = (ex, role) => {
      const cat = catMap[ex.categoryId];
      return `
        <div class="card" style="padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;flex:1;cursor:pointer;" data-action="inspect-exercise" data-ex-id="${ex.id}">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="cat-dot" style="background:${cat ? cat.color : '#14B8A6'}"></span>
              <strong style="font-size:13.5px;">${ex.name}</strong>
            </div>
            <div class="text-xs muted" style="margin-top:2px;">${ex.dossier?.target || (cat ? cat.name : '')}</div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button class="icon-btn sm" data-action="jump-to-ex-graph" data-ex-id="${ex.id}" title="View Progress Graph">
              <i data-lucide="trending-up"></i>
            </button>
            <button class="btn btn-sm btn-secondary" data-action="quick-add-to-log" data-ex-id="${ex.id}" title="Add to Today's Log">+ Log</button>
            <button class="icon-btn sm danger" data-action="atlas-unassign" data-struct-id="${st.id}" data-ex-id="${ex.id}" data-role="${role}" title="Unlink from ${st.name}">
              <i data-lucide="unlink"></i>
            </button>
          </div>
        </div>
      `;
    };

    panel.innerHTML = `
      <div class="card-header" style="margin-bottom:8px;">
        <div>
          <span class="badge badge-teal" style="text-transform:uppercase;margin-bottom:4px;">${st.layer} · ${st.region}</span>
          <h3 style="margin:4px 0 0;font-size:17px;">${st.name}</h3>
        </div>
        <button class="btn btn-sm btn-primary" data-action="atlas-assign-modal" data-struct-id="${st.id}">
          <i data-lucide="plus"></i> Assign
        </button>
      </div>
      <p class="text-sm muted" style="margin:0 0 12px;">${st.note}</p>

      <div class="atlas-load-strip">
        <div class="atlas-load-box"><strong class="mono">${sets7}</strong><span class="text-xs muted">7d Sets</span></div>
        <div class="atlas-load-box"><strong class="mono">${sets30}</strong><span class="text-xs muted">30d Sets</span></div>
        <div class="atlas-load-box"><strong class="mono" style="font-size:11.5px;">${lastDate || 'Never'}</strong><span class="text-xs muted">Last Trained</span></div>
      </div>

      <h4 class="form-label" style="margin-top:8px;">PRIMARY TARGET EXERCISES (${primaryEx.length})</h4>
      ${primaryEx.length ? primaryEx.map((e) => renderExRow(e, 'primary')).join('') : '<p class="text-xs muted">No primary exercises assigned yet.</p>'}

      <h4 class="form-label" style="margin-top:14px;">SECONDARY / STABILIZER EXERCISES (${secondaryEx.length})</h4>
      ${secondaryEx.length ? secondaryEx.map((e) => renderExRow(e, 'secondary')).join('') : '<p class="text-xs muted">No secondary exercises assigned yet.</p>'}
    `;
    if (global.lucide) global.lucide.createIcons();
  }

  function searchStructures(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return [];
    return STRUCTURES.filter((s) =>
      s.name.toLowerCase().includes(q) ||
      s.region.toLowerCase().includes(q) ||
      s.layer.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q)
    );
  }

  function setView(view) { state.view = view; renderStage(); }
  function toggleLayer(layer) { state.layers[layer] = !state.layers[layer]; renderStage(); return state.layers[layer]; }
  function adjustZoom(delta) {
    state.zoom = Math.max(0.75, Math.min(3.2, Number((state.zoom + delta).toFixed(2))));
    applyTransform();
  }
  function resetZoom() {
    state.zoom = 1; state.tx = 0; state.ty = 0; state.activeRegion = 'all';
    document.querySelectorAll('[data-atlas-region]').forEach((c) => c.classList.toggle('active', c.getAttribute('data-atlas-region') === 'all'));
    applyTransform();
  }
  function setHeatmapRange(days) {
    state.heatmapDays = Number(days) || 0;
    renderStage();
    if (state.selectedId && STRUCT_MAP[state.selectedId]) renderDetailPanel(STRUCT_MAP[state.selectedId]);
  }

  global.AnatomyAtlas = {
    STRUCTURES, STRUCT_MAP, REGIONS, state,
    renderStage, selectStructure, searchStructures,
    setView, toggleLayer, adjustZoom, resetZoom, setHeatmapRange
  };
})(window);
