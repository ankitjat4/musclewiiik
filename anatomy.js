/* ==========================================================================
   KineticOS — Interactive Anatomical Atlas
   5 Toggleable Layers: Skeleton | Superficial | Deep | Tendons | Nerves
   Anterior & Posterior SVG Views + Zoom/Pan + Volume Heatmap + 2-Way Mapping
   ========================================================================== */

(function (global) {
  'use strict';

  // Master Anatomical Registry (synced with db.js exercise IDs + full human map)
  const STRUCTURES = [
    // --- SKELETON ---
    { id: 'bone_cranium', name: 'Cranium & Mandible (TMJ)', layer: 'skeleton', region: 'Head & Neck', views: ['anterior', 'posterior'], note: 'Skull & temporomandibular joint complex.' },
    { id: 'bone_cervical', name: 'Cervical Spine (C1–C7)', layer: 'skeleton', region: 'Spine', views: ['anterior', 'posterior'], note: 'Supports head tilt and cervical rotation.' },
    { id: 'bone_clavicle', name: 'Clavicle', layer: 'skeleton', region: 'Shoulder Girdle', views: ['anterior'], note: 'Strut connecting sternum to acromion.' },
    { id: 'bone_sternum_ribs', name: 'Sternum & Thoracic Ribcage', layer: 'skeleton', region: 'Thorax', views: ['anterior', 'posterior'], note: 'Anchor for diaphragm, obliques, and serratus anterior.' },
    { id: 'bone_scapula', name: 'Scapula', layer: 'skeleton', region: 'Shoulder Girdle', views: ['posterior'], note: 'Platform for upward rotation and posterior tilt.' },
    { id: 'bone_thoracic_lumbar', name: 'Thoracic & Lumbar Spine (T1–L5)', layer: 'skeleton', region: 'Spine', views: ['posterior'], note: 'Axial rotational and load-transfer column.' },
    { id: 'bone_humerus', name: 'Humerus', layer: 'skeleton', region: 'Upper Limb', views: ['anterior', 'posterior'], note: 'Upper arm bone articulating at the glenohumeral joint.' },
    { id: 'bone_radius_ulna', name: 'Radius & Ulna', layer: 'skeleton', region: 'Upper Limb', views: ['anterior', 'posterior'], note: 'Forearm pronation/supination complex.' },
    { id: 'bone_pelvis', name: 'Pelvis (Innominates & Sacrum)', layer: 'skeleton', region: 'Pelvis', views: ['anterior', 'posterior'], note: 'Core hub of Left AIC / midline load transfer.' },
    { id: 'bone_femur', name: 'Femur', layer: 'skeleton', region: 'Lower Limb', views: ['anterior', 'posterior'], note: 'Thigh bone; femoral internal/external rotation control.' },
    { id: 'bone_patella', name: 'Patella', layer: 'skeleton', region: 'Knee', views: ['anterior'], note: 'Sesamoid lever for quadriceps extension.' },
    { id: 'bone_tibia_fibula', name: 'Tibia & Fibula', layer: 'skeleton', region: 'Lower Limb', views: ['anterior', 'posterior'], note: 'Lower leg weight-bearing column.' },
    { id: 'bone_foot_arch', name: 'Foot Tripod & Tarsals (Calcaneus/Metatarsals)', layer: 'skeleton', region: 'Foot & Ankle', views: ['anterior', 'posterior'], note: 'Heel, 1st & 5th metatarsal ground-contact foundation.' },

    // --- SUPERFICIAL MUSCLES ---
    { id: 'scm', name: 'Sternocleidomastoid (SCM)', layer: 'superficial', region: 'Neck', views: ['anterior'], note: 'Lateral neck flexor & contralateral rotator.' },
    { id: 'upper_trap', name: 'Upper Trapezius', layer: 'superficial', region: 'Shoulder / Back', views: ['anterior', 'posterior'], note: 'Scapular elevator & upward rotator.' },
    { id: 'mid_trap', name: 'Middle Trapezius', layer: 'superficial', region: 'Upper Back', views: ['posterior'], note: 'Scapular retractor and horizontal stabilizer.' },
    { id: 'lower_trap', name: 'Lower Trapezius', layer: 'superficial', region: 'Upper Back', views: ['posterior'], note: 'Upwardly rotates and posteriorly tilts the scapula.' },
    { id: 'deltoid_ant', name: 'Anterior Deltoid', layer: 'superficial', region: 'Shoulder', views: ['anterior'], note: 'Shoulder flexion & overhead pressing.' },
    { id: 'deltoid_lat', name: 'Lateral Deltoid', layer: 'superficial', region: 'Shoulder', views: ['anterior', 'posterior'], note: 'Scaption & shoulder abduction.' },
    { id: 'deltoid_post', name: 'Posterior Deltoid', layer: 'superficial', region: 'Shoulder', views: ['posterior'], note: 'Horizontal abduction & external rotation assist.' },
    { id: 'pec_major', name: 'Pectoralis Major', layer: 'superficial', region: 'Chest', views: ['anterior'], note: 'Horizontal adduction & internal rotation.' },
    { id: 'lats', name: 'Latissimus Dorsi', layer: 'superficial', region: 'Back', views: ['posterior'], note: 'Vertical pulling, humeral extension & internal rotation.' },
    { id: 'biceps_brachii', name: 'Biceps Brachii', layer: 'superficial', region: 'Arm', views: ['anterior'], note: 'Elbow flexion & forearm supination.' },
    { id: 'triceps_brachii', name: 'Triceps Brachii', layer: 'superficial', region: 'Arm', views: ['posterior'], note: 'Elbow extension & overhead shoulder stability.' },
    { id: 'forearm_flexors', name: 'Forearm Flexors', layer: 'superficial', region: 'Forearm', views: ['anterior'], note: 'Grip, wrist flexion & setting/blocking durability.' },
    { id: 'forearm_extensors', name: 'Forearm Extensors', layer: 'superficial', region: 'Forearm', views: ['posterior'], note: 'Wrist extension & lateral elbow stability.' },
    { id: 'rectus_abdominis', name: 'Rectus Abdominis', layer: 'superficial', region: 'Core', views: ['anterior'], note: 'Posterior pelvic tilt & ribcage depression.' },
    { id: 'obliques', name: 'External & Internal Obliques', layer: 'superficial', region: 'Core', views: ['anterior', 'posterior'], note: 'Ribcage depression, anti-lateral flexion & rotational coil.' },
    { id: 'erector_spinae', name: 'Erector Spinae', layer: 'superficial', region: 'Back', views: ['posterior'], note: 'Spinal extension & anti-flexion guy-wire.' },
    { id: 'glute_max', name: 'Gluteus Maximus', layer: 'superficial', region: 'Hip / Glute', views: ['posterior'], note: 'Hip extension, external rotation & jump propulsion.' },
    { id: 'glute_med', name: 'Gluteus Medius', layer: 'superficial', region: 'Hip / Glute', views: ['anterior', 'posterior'], note: 'Frontal-plane pelvic stabilization & knee valgus prevention.' },
    { id: 'quads', name: 'Quadriceps Femoris', layer: 'superficial', region: 'Thigh', views: ['anterior'], note: 'Knee extension & approach-jump braking.' },
    { id: 'hamstrings', name: 'Hamstrings', layer: 'superficial', region: 'Thigh', views: ['posterior'], note: 'Posterior pelvic tilt, hip extension & eccentric deceleration.' },
    { id: 'gastrocnemius', name: 'Gastrocnemius', layer: 'superficial', region: 'Lower Leg', views: ['posterior'], note: 'Straight-knee plantarflexion & elastic jump stiffness.' },
    { id: 'tibialis_anterior', name: 'Tibialis Anterior', layer: 'superficial', region: 'Lower Leg', views: ['anterior'], note: 'Ankle dorsiflexion & heel-strike deceleration.' },

    // --- DEEP MUSCLES & STABILIZERS ---
    { id: 'pec_minor', name: 'Pectoralis Minor', layer: 'deep', region: 'Chest / Scapula', views: ['anterior'], note: 'Anteriorly tilts and depresses the scapula when short.' },
    { id: 'serratus_anterior', name: 'Serratus Anterior', layer: 'deep', region: 'Thorax / Scapula', views: ['anterior', 'posterior'], note: 'Key scapular protraction & upward rotation driver.' },
    { id: 'subscapularis', name: 'Subscapularis', layer: 'deep', region: 'Rotator Cuff', views: ['anterior'], note: 'Anterior rotator cuff internal rotator & humeral centerer.' },
    { id: 'supraspinatus', name: 'Supraspinatus', layer: 'deep', region: 'Rotator Cuff', views: ['posterior'], note: 'Initiates scaption and compresses humeral head.' },
    { id: 'infraspinatus', name: 'Infraspinatus', layer: 'deep', region: 'Rotator Cuff', views: ['posterior'], note: 'Primary external rotator & overhead spike decelerator.' },
    { id: 'teres_minor', name: 'Teres Minor', layer: 'deep', region: 'Rotator Cuff', views: ['posterior'], note: 'High-angle 90/90 external rotation & posterior humeral stability.' },
    { id: 'rhomboids', name: 'Rhomboids (Major & Minor)', layer: 'deep', region: 'Upper Back', views: ['posterior'], note: 'Scapular retraction & medial border control.' },
    { id: 'transverse_abdominis', name: 'Transverse Abdominis & Diaphragm', layer: 'deep', region: 'Deep Core', views: ['anterior'], note: 'Intra-abdominal pressure & rib-pelvis stacking.' },
    { id: 'ql', name: 'Quadratus Lumborum (QL)', layer: 'deep', region: 'Lumbar / Core', views: ['posterior'], note: 'Lateral pelvic stabilizer; counter-braced in suitcase carries.' },
    { id: 'psoas', name: 'Iliopsoas (Psoas Major)', layer: 'deep', region: 'Hip / Spine', views: ['anterior'], note: 'Deep hip flexor; anterior pelvic tilt driver when hypertonic.' },
    { id: 'adductor_magnus', name: 'Adductor Magnus & Hip Adductors', layer: 'deep', region: 'Inner Thigh', views: ['anterior', 'posterior'], note: 'Seats femoral head & supports hip internal rotation.' },
    { id: 'deep_hip_rotators', name: 'Deep Hip Rotators (Piriformis/Obturators)', layer: 'deep', region: 'Deep Hip', views: ['posterior'], note: 'Hip capsule rotation & femoral head centering.' },
    { id: 'soleus', name: 'Soleus', layer: 'deep', region: 'Deep Calf', views: ['posterior'], note: 'Bent-knee plantarflexor; primary landing shock absorber.' },
    { id: 'tibialis_posterior', name: 'Tibialis Posterior', layer: 'deep', region: 'Deep Calf / Arch', views: ['posterior'], note: 'Dynamic sling supporting the medial longitudinal arch.' },
    { id: 'intrinsic_foot', name: 'Intrinsic Foot Muscles (Abductor Hallucis)', layer: 'deep', region: 'Foot', views: ['anterior', 'posterior'], note: 'Domes the medial arch during short-foot holds.' },

    // --- TENDONS & LIGAMENTS ---
    { id: 'rotator_cuff_tendon', name: 'Rotator Cuff Tendon Complex', layer: 'tendons', region: 'Shoulder', views: ['anterior', 'posterior'], note: 'Supraspinatus/Infraspinatus/Teres Minor insertion cuff.' },
    { id: 'biceps_tendon', name: 'Long Head Biceps Tendon', layer: 'tendons', region: 'Shoulder / Arm', views: ['anterior'], note: 'Anterior glenohumeral groove stabilizer.' },
    { id: 'wrist_extensor_tendon', name: 'Common Wrist Extensor & Flexor Tendons', layer: 'tendons', region: 'Forearm / Wrist', views: ['anterior', 'posterior'], note: 'Absorbs volleyball setting and blocking impacts.' },
    { id: 'patellar_tendon', name: 'Patellar Tendon', layer: 'tendons', region: 'Knee', views: ['anterior'], note: 'Transfers quadriceps force during jumping and landing.' },
    { id: 'it_band', name: 'Iliotibial (IT) Band', layer: 'tendons', region: 'Lateral Thigh', views: ['anterior', 'posterior'], note: 'Lateral fascial tensioner from TFL/glute to tibia.' },
    { id: 'achilles_tendon', name: 'Achilles Tendon', layer: 'tendons', region: 'Ankle / Calf', views: ['posterior'], note: 'High-stiffness elastic spring for vertical jumping.' },
    { id: 'plantar_fascia', name: 'Plantar Fascia', layer: 'tendons', region: 'Foot', views: ['posterior'], note: 'Windlass mechanism stabilizing the foot arch.' },

    // --- NERVES (Optional Inspection Layer) ---
    { id: 'nerve_brachial', name: 'Brachial Plexus (C5–T1)', layer: 'nerves', region: 'Neck / Shoulder', views: ['anterior', 'posterior'], note: 'Innervates shoulder girdle, rotator cuff, and upper limb.' },
    { id: 'nerve_suprascapular', name: 'Suprascapular & Axillary Nerves', layer: 'nerves', region: 'Shoulder', views: ['posterior'], note: 'Motor supply to supraspinatus, infraspinatus, teres minor, deltoid.' },
    { id: 'nerve_long_thoracic', name: 'Long Thoracic Nerve', layer: 'nerves', region: 'Thorax', views: ['anterior'], note: 'Motor supply to Serratus Anterior.' },
    { id: 'nerve_femoral', name: 'Femoral Nerve (L2–L4)', layer: 'nerves', region: 'Anterior Thigh', views: ['anterior'], note: 'Motor supply to Iliopsoas and Quadriceps.' },
    { id: 'nerve_sciatic', name: 'Sciatic & Tibial Nerve (L4–S3)', layer: 'nerves', region: 'Posterior Leg', views: ['posterior'], note: 'Motor supply to Hamstrings, Calf, and Intrinsic Foot.' }
  ];

  const STRUCT_MAP = Object.fromEntries(STRUCTURES.map((s) => [s.id, s]));

  // Interactive State
  const state = {
    view: 'anterior', // 'anterior' | 'posterior'
    layers: {
      skeleton: true,
      superficial: true,
      deep: true,
      tendons: true,
      nerves: false
    },
    selectedId: null,
    zoom: 1,
    heatmapDays: 7,
    volumeByStruct: {} // { structId: setCount }
  };

  // Helper to build an interactive SVG path/shape
  function node(id, shapeTag, attrs, baseFill, baseStroke, opacity = 0.82) {
    const s = STRUCT_MAP[id];
    const isSelected = state.selectedId === id;
    const heat = state.heatmapDays > 0 ? (state.volumeByStruct[id] || 0) : 0;

    let fill = baseFill;
    let fillOp = opacity;
    if (heat > 0 && s && s.layer !== 'skeleton' && s.layer !== 'nerves') {
      const intensity = Math.min(1, heat / 12);
      // Blend toward bright teal/amber for high load
      fill = intensity > 0.65 ? '#F59E0B' : '#14B8A6';
      fillOp = 0.48 + intensity * 0.48;
    }

    const attrStr = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
    return `<${shapeTag} class="anat-node ${isSelected ? 'selected' : ''}" data-anat-id="${id}" ${attrStr} fill="${fill}" fill-opacity="${fillOp}" stroke="${baseStroke}" stroke-width="${isSelected ? 2.4 : 1}" />`;
  }

  // ==========================================================================
  // DETAILED VECTOR ANATOMY — ANTERIOR VIEW (viewBox 0 0 360 720)
  // ==========================================================================
  function buildAnteriorSVG() {
    const L = state.layers;
    let out = '';

    // Subtle Body Silhouette Backdrop
    out += `<g class="anat-silhouette" pointer-events="none" opacity="0.22">
      <path d="M180 28 C160 28 150 45 152 68 C153 84 162 94 166 102 L166 118 C142 124 114 134 104 152 C92 174 86 218 76 266 C66 306 54 344 48 368 C45 382 58 386 64 374 C76 346 92 304 104 264 L118 206 C122 246 126 292 120 334 C112 374 114 434 126 502 C134 554 136 616 138 662 L126 688 C124 696 144 698 156 692 L162 664 C166 610 172 544 176 472 L180 412 L184 472 C188 544 194 610 198 664 L204 692 C216 698 236 696 234 688 L222 662 C224 616 226 554 234 502 C246 434 248 374 240 334 C234 292 238 246 242 206 L256 264 C268 304 284 346 296 374 C302 386 315 382 312 368 C306 344 294 306 284 266 C274 218 268 174 256 152 C246 134 218 124 194 118 L194 102 C198 94 207 84 208 68 C210 45 200 28 180 28 Z" fill="#334155" stroke="#64748B" stroke-width="1.2"/>
    </g>`;

    // LAYER 1: SKELETON
    if (L.skeleton) {
      out += `<g class="layer-skeleton">`;
      // Cranium & TMJ
      out += node('bone_cranium', 'path', { d: 'M180 32 C162 32 154 48 156 68 C158 84 167 98 180 100 C193 98 202 84 204 68 C206 48 198 32 180 32 Z' }, '#CBD5E1', '#94A3B8', 0.35);
      // Cervical Spine
      out += node('bone_cervical', 'rect', { x: 173, y: 100, width: 14, height: 24, rx: 4 }, '#CBD5E1', '#94A3B8', 0.45);
      // Clavicles
      out += node('bone_clavicle', 'path', { d: 'M176 128 Q144 122 114 138 L116 144 Q145 130 176 135 Z M184 128 Q216 122 246 138 L244 144 Q215 130 184 135 Z' }, '#E2E8F0', '#94A3B8', 0.65);
      // Sternum & Ribcage
      out += node('bone_sternum_ribs', 'path', { d: 'M175 132 L185 132 L184 218 L176 218 Z M140 148 Q180 140 220 148 Q232 188 220 242 Q180 232 140 242 Q128 188 140 148 Z' }, '#CBD5E1', '#94A3B8', 0.28);
      // Pelvis
      out += node('bone_pelvis', 'path', { d: 'M132 308 Q154 294 180 314 Q206 294 228 308 Q236 338 214 362 Q196 370 180 356 Q164 370 146 362 Q124 338 132 308 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      // Humerus L & R
      out += node('bone_humerus', 'path', { d: 'M108 152 L118 154 L106 258 L96 256 Z M252 152 L242 154 L254 258 L264 256 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      // Radius & Ulna L & R
      out += node('bone_radius_ulna', 'path', { d: 'M95 262 L105 264 L72 356 L64 352 Z M265 262 L255 264 L288 356 L296 352 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      // Femur L & R
      out += node('bone_femur', 'path', { d: 'M140 354 L154 358 L160 492 L146 492 Z M220 354 L206 358 L200 492 L214 492 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      // Patella L & R
      out += node('bone_patella', 'path', { d: 'M145 492 A9 11 0 1 0 163 492 A9 11 0 1 0 145 492 Z M197 492 A9 11 0 1 0 215 492 A9 11 0 1 0 197 492 Z' }, '#E2E8F0', '#94A3B8', 0.65);
      // Tibia & Fibula L & R
      out += node('bone_tibia_fibula', 'path', { d: 'M146 510 L160 510 L156 656 L144 656 Z M214 510 L200 510 L204 656 L216 656 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      // Foot Tripod
      out += node('bone_foot_arch', 'path', { d: 'M140 660 L160 660 L156 690 L128 690 Z M200 660 L220 660 L232 690 L204 690 Z' }, '#E2E8F0', '#94A3B8', 0.55);
      out += `</g>`;
    }

    // LAYER 2: DEEP MUSCLES (Anterior)
    if (L.deep) {
      out += `<g class="layer-deep">`;
      // Pec Minor
      out += node('pec_minor', 'path', { d: 'M122 146 L154 172 L144 190 L118 154 Z M238 146 L206 172 L216 190 L242 154 Z' }, '#8B5CF6', '#C4B5FD', 0.72);
      // Subscapularis
      out += node('subscapularis', 'path', { d: 'M116 154 Q130 164 128 188 L112 174 Z M244 154 Q230 164 232 188 L248 174 Z' }, '#7C3AED', '#C4B5FD', 0.72);
      // Serratus Anterior (ribcage digitations)
      out += node('serratus_anterior', 'path', { d: 'M124 196 L142 204 L138 242 L124 236 Z M236 196 L218 204 L222 242 L236 236 Z' }, '#06B6D4', '#67E8F9', 0.78);
      // Transverse Abdominis & Diaphragm
      out += node('transverse_abdominis', 'path', { d: 'M146 232 Q180 220 214 232 L212 308 Q180 318 148 308 Z' }, '#6366F1', '#A5B4FC', 0.45);
      // Iliopsoas
      out += node('psoas', 'path', { d: 'M162 270 L174 270 L156 368 L146 364 Z M198 270 L186 270 L204 368 L214 364 Z' }, '#A855F7', '#D8B4FE', 0.72);
      // Adductor Magnus
      out += node('adductor_magnus', 'path', { d: 'M158 358 L177 368 L166 462 L152 454 Z M202 358 L183 368 L194 462 L208 454 Z' }, '#9333EA', '#D8B4FE', 0.72);
      // Intrinsic Foot
      out += node('intrinsic_foot', 'path', { d: 'M133 676 Q146 670 156 680 L154 691 L130 691 Z M227 676 Q214 670 204 680 L206 691 L230 691 Z' }, '#0EA5E9', '#7DD3FC', 0.82);
      out += `</g>`;
    }

    // LAYER 3: SUPERFICIAL MUSCLES (Anterior)
    if (L.superficial) {
      out += `<g class="layer-superficial">`;
      // SCM
      out += node('scm', 'path', { d: 'M164 96 L175 128 L169 129 L158 98 Z M196 96 L185 128 L191 129 L202 98 Z' }, '#F43F5E', '#FDA4AF', 0.75);
      // Upper Trap (front view collar)
      out += node('upper_trap', 'path', { d: 'M164 108 L130 132 L156 128 Z M196 108 L230 132 L204 128 Z' }, '#E11D48', '#FDA4AF', 0.72);
      // Pec Major
      out += node('pec_major', 'path', { d: 'M178 140 L126 146 Q120 176 134 198 Q158 206 178 194 Z M182 140 L234 146 Q240 176 226 198 Q202 206 182 194 Z' }, '#E11D48', '#FB7185', 0.72);
      // Anterior Deltoid
      out += node('deltoid_ant', 'path', { d: 'M122 140 Q106 146 104 176 L118 188 L126 154 Z M238 140 Q254 146 256 176 L242 188 L234 154 Z' }, '#F43F5E', '#FDA4AF', 0.78);
      // Lateral Deltoid
      out += node('deltoid_lat', 'path', { d: 'M104 148 Q94 166 96 194 L108 186 L112 152 Z M256 148 Q266 166 264 194 L252 186 L248 152 Z' }, '#FB7185', '#FECDD3', 0.78);
      // Biceps Brachii
      out += node('biceps_brachii', 'path', { d: 'M100 192 Q90 222 94 252 L110 250 Q114 220 112 192 Z M260 192 Q270 222 266 252 L250 250 Q246 220 248 192 Z' }, '#E11D48', '#FDA4AF', 0.78);
      // Forearm Flexors
      out += node('forearm_flexors', 'path', { d: 'M92 264 Q76 300 64 342 L78 346 Q94 306 106 268 Z M268 264 Q284 300 296 342 L282 346 Q266 306 254 268 Z' }, '#BE123C', '#FDA4AF', 0.75);
      // Rectus Abdominis
      out += node('rectus_abdominis', 'path', { d: 'M162 206 L178 206 L178 324 L164 316 Z M182 206 L198 206 L196 316 L182 324 Z' }, '#E11D48', '#FB7185', 0.68);
      // Obliques
      out += node('obliques', 'path', { d: 'M132 214 L158 214 L158 312 L134 302 Z M228 214 L202 214 L202 312 L226 302 Z' }, '#F43F5E', '#FDA4AF', 0.68);
      // Glute Med (lateral hip)
      out += node('glute_med', 'path', { d: 'M126 314 Q116 336 122 362 L136 356 L138 318 Z M234 314 Q244 336 238 362 L224 356 L222 318 Z' }, '#EC4899', '#F9A8D4', 0.76);
      // Quads
      out += node('quads', 'path', { d: 'M124 364 Q142 356 158 370 L164 484 L138 484 Q120 428 124 364 Z M236 364 Q218 356 202 370 L196 484 L222 484 Q240 428 236 364 Z' }, '#E11D48', '#FDA4AF', 0.72);
      // Tibialis Anterior
      out += node('tibialis_anterior', 'path', { d: 'M138 520 L150 522 L148 634 L138 630 Z M222 520 L210 522 L212 634 L222 630 Z' }, '#F43F5E', '#FDA4AF', 0.8);
      out += `</g>`;
    }

    // LAYER 4: TENDONS & LIGAMENTS (Anterior)
    if (L.tendons) {
      out += `<g class="layer-tendons">`;
      // Rotator Cuff Tendon
      out += node('rotator_cuff_tendon', 'path', { d: 'M112 138 Q122 142 122 156 L114 158 Q106 148 112 138 Z M248 138 Q238 142 238 156 L246 158 Q254 148 248 138 Z' }, '#F8FAFC', '#38BDF8', 0.9);
      // Biceps Tendon
      out += node('biceps_tendon', 'path', { d: 'M111 156 L116 156 L110 194 L105 194 Z M249 156 L244 156 L250 194 L255 194 Z' }, '#F8FAFC', '#38BDF8', 0.88);
      // Wrist Tendons
      out += node('wrist_extensor_tendon', 'path', { d: 'M62 342 L76 346 L68 366 L56 362 Z M298 342 L284 346 L292 366 L304 362 Z' }, '#F8FAFC', '#38BDF8', 0.88);
      // IT Band
      out += node('it_band', 'path', { d: 'M121 356 L128 358 L138 494 L132 494 Z M239 356 L232 358 L222 494 L228 494 Z' }, '#E0F2FE', '#38BDF8', 0.85);
      // Patellar Tendon
      out += node('patellar_tendon', 'path', { d: 'M148 502 L160 502 L158 532 L150 532 Z M200 502 L212 502 L210 532 L202 532 Z' }, '#FFFFFF', '#0EA5E9', 0.95);
      out += `</g>`;
    }

    // LAYER 5: NERVES (Anterior)
    if (L.nerves) {
      out += `<g class="layer-nerves">`;
      // Brachial Plexus
      out += node('nerve_brachial', 'path', { d: 'M172 114 Q142 128 112 152 L92 252 L66 348 M188 114 Q218 128 248 152 L268 252 L294 348' }, 'none', '#FACC15', 1);
      // Long Thoracic Nerve
      out += node('nerve_long_thoracic', 'path', { d: 'M136 138 L130 236 M224 138 L230 236' }, 'none', '#FDE047', 1);
      // Femoral Nerve
      out += node('nerve_femoral', 'path', { d: 'M168 310 Q152 356 146 476 M192 310 Q208 356 214 476' }, 'none', '#FACC15', 1);
      out += `</g>`;
    }

    return `<svg viewBox="0 0 360 720" xmlns="http://www.w3.org/2000/svg" id="atlas-svg-el">${out}</svg>`;
  }

  // ==========================================================================
  // DETAILED VECTOR ANATOMY — POSTERIOR VIEW (viewBox 0 0 360 720)
  // ==========================================================================
  function buildPosteriorSVG() {
    const L = state.layers;
    let out = '';

    // Subtle Body Silhouette Backdrop
    out += `<g class="anat-silhouette" pointer-events="none" opacity="0.22">
      <path d="M180 28 C160 28 150 45 152 68 C153 84 162 94 166 102 L166 118 C142 124 114 134 104 152 C92 174 86 218 76 266 C66 306 54 344 48 368 C45 382 58 386 64 374 C76 346 92 304 104 264 L118 206 C122 246 126 292 120 334 C112 374 114 434 126 502 C134 554 136 616 138 662 L134 692 L162 692 L162 664 C166 610 172 544 176 472 L180 412 L184 472 C188 544 194 610 198 664 L198 692 L226 692 L222 662 C224 616 226 554 234 502 C246 434 248 374 240 334 C234 292 238 246 242 206 L256 264 C268 304 284 346 296 374 C302 386 315 382 312 368 C306 344 294 306 284 266 C274 218 268 174 256 152 C246 134 218 124 194 118 L194 102 C198 94 207 84 208 68 C210 45 200 28 180 28 Z" fill="#334155" stroke="#64748B" stroke-width="1.2"/>
    </g>`;

    // LAYER 1: SKELETON (Posterior)
    if (L.skeleton) {
      out += `<g class="layer-skeleton">`;
      out += node('bone_cranium', 'path', { d: 'M180 32 C162 32 154 48 156 68 C158 84 167 98 180 100 C193 98 202 84 204 68 C206 48 198 32 180 32 Z' }, '#CBD5E1', '#94A3B8', 0.35);
      out += node('bone_cervical', 'rect', { x: 174, y: 100, width: 12, height: 24, rx: 4 }, '#CBD5E1', '#94A3B8', 0.45);
      out += node('bone_thoracic_lumbar', 'rect', { x: 174, y: 126, width: 12, height: 186, rx: 5 }, '#E2E8F0', '#94A3B8', 0.52);
      // Scapulae L & R
      out += node('bone_scapula', 'path', { d: 'M126 142 L166 144 L158 206 Z M234 142 L194 144 L202 206 Z' }, '#E2E8F0', '#94A3B8', 0.55);
      // Ribcage back
      out += node('bone_sternum_ribs', 'path', { d: 'M136 150 Q180 144 224 150 Q232 192 220 244 Q180 236 140 244 Q128 192 136 150 Z' }, '#CBD5E1', '#94A3B8', 0.24);
      // Pelvis & Sacrum
      out += node('bone_pelvis', 'path', { d: 'M132 308 Q154 294 180 314 Q206 294 228 308 Q236 338 214 362 Q180 370 146 362 Q124 338 132 308 Z' }, '#CBD5E1', '#94A3B8', 0.42);
      out += node('bone_humerus', 'path', { d: 'M108 152 L118 154 L106 258 L96 256 Z M252 152 L242 154 L254 258 L264 256 Z' }, '#CBD5E1', '#94A3B8', 0.38);
      out += node('bone_radius_ulna', 'path', { d: 'M95 262 L105 264 L72 356 L64 352 Z M265 262 L255 264 L288 356 L296 352 Z' }, '#CBD5E1', '#94A3B8', 0.38);
      out += node('bone_femur', 'path', { d: 'M140 354 L154 358 L160 492 L146 492 Z M220 354 L206 358 L200 492 L214 492 Z' }, '#CBD5E1', '#94A3B8', 0.38);
      out += node('bone_tibia_fibula', 'path', { d: 'M146 510 L160 510 L156 656 L144 656 Z M214 510 L200 510 L204 656 L216 656 Z' }, '#CBD5E1', '#94A3B8', 0.38);
      out += node('bone_foot_arch', 'path', { d: 'M140 660 L160 660 L160 692 L136 692 Z M200 660 L220 660 L224 692 L200 692 Z' }, '#E2E8F0', '#94A3B8', 0.55);
      out += `</g>`;
    }

    // LAYER 2: DEEP MUSCLES (Posterior — Rotator Cuff, QL, Soleus, Tib Post, Rhomboids)
    if (L.deep) {
      out += `<g class="layer-deep">`;
      // Supraspinatus
      out += node('supraspinatus', 'path', { d: 'M130 140 L162 142 L158 152 L126 148 Z M230 140 L198 142 L202 152 L234 148 Z' }, '#8B5CF6', '#C4B5FD', 0.82);
      // Infraspinatus
      out += node('infraspinatus', 'path', { d: 'M128 152 L162 154 L156 184 L126 172 Z M232 152 L198 154 L204 184 L234 172 Z' }, '#7C3AED', '#DDD6FE', 0.82);
      // Teres Minor
      out += node('teres_minor', 'path', { d: 'M124 174 L150 184 L146 196 L120 182 Z M236 174 L210 184 L214 196 L240 182 Z' }, '#06B6D4', '#A5F3FC', 0.88);
      // Rhomboids
      out += node('rhomboids', 'path', { d: 'M162 146 L176 140 L176 186 L158 192 Z M198 146 L184 140 L184 186 L202 192 Z' }, '#6366F1', '#C7D2FE', 0.78);
      // Serratus Anterior (lateral wrap)
      out += node('serratus_anterior', 'path', { d: 'M122 198 L134 206 L132 238 L122 232 Z M238 198 L226 206 L228 238 L238 232 Z' }, '#06B6D4', '#67E8F9', 0.76);
      // Quadratus Lumborum (QL)
      out += node('ql', 'path', { d: 'M152 252 L172 252 L172 304 L146 302 Z M208 252 L188 252 L188 304 L214 302 Z' }, '#A855F7', '#E9D5FF', 0.82);
      // Deep Hip Rotators
      out += node('deep_hip_rotators', 'path', { d: 'M140 342 L172 336 L170 356 L136 356 Z M220 342 L188 336 L190 356 L224 356 Z' }, '#8B5CF6', '#DDD6FE', 0.76);
      // Adductor Magnus (posterior)
      out += node('adductor_magnus', 'path', { d: 'M162 376 L176 382 L170 462 L158 456 Z M198 376 L184 382 L190 462 L202 456 Z' }, '#9333EA', '#D8B4FE', 0.68);
      // Soleus
      out += node('soleus', 'path', { d: 'M138 564 L162 564 L158 626 L142 626 Z M222 564 L198 564 L202 626 L218 626 Z' }, '#06B6D4', '#A5F3FC', 0.82);
      // Tibialis Posterior
      out += node('tibialis_posterior', 'path', { d: 'M152 574 L162 574 L160 656 L152 652 Z M208 574 L198 574 L200 656 L208 652 Z' }, '#0EA5E9', '#BAE6FD', 0.84);
      out += `</g>`;
    }

    // LAYER 3: SUPERFICIAL MUSCLES (Posterior)
    if (L.superficial) {
      out += `<g class="layer-superficial">`;
      // Upper, Mid, Lower Trap
      out += node('upper_trap', 'path', { d: 'M174 102 L186 102 L226 138 L180 144 L134 138 Z' }, '#E11D48', '#FDA4AF', 0.68);
      out += node('mid_trap', 'path', { d: 'M142 142 L218 142 L208 170 L152 170 Z' }, '#F43F5E', '#FDA4AF', 0.62);
      out += node('lower_trap', 'path', { d: 'M154 172 L206 172 L180 226 Z' }, '#FB7185', '#FECDD3', 0.68);
      // Posterior & Lateral Deltoid
      out += node('deltoid_post', 'path', { d: 'M122 140 Q106 150 108 182 L126 174 L130 148 Z M238 140 Q254 150 252 182 L234 174 L230 148 Z' }, '#E11D48', '#FDA4AF', 0.76);
      out += node('deltoid_lat', 'path', { d: 'M104 148 Q94 168 96 192 L108 184 L110 152 Z M256 148 Q266 168 264 192 L252 184 L250 152 Z' }, '#FB7185', '#FECDD3', 0.74);
      // Lats
      out += node('lats', 'path', { d: 'M124 192 L156 202 L172 268 L138 262 Z M236 192 L204 202 L188 268 L222 262 Z' }, '#BE123C', '#FDA4AF', 0.68);
      // Erector Spinae
      out += node('erector_spinae', 'path', { d: 'M164 218 L176 218 L176 310 L160 308 Z M196 218 L184 218 L184 310 L200 308 Z' }, '#E11D48', '#FB7185', 0.72);
      // Triceps
      out += node('triceps_brachii', 'path', { d: 'M100 190 L114 192 L106 254 L92 250 Z M260 190 L246 192 L254 254 L268 250 Z' }, '#E11D48', '#FDA4AF', 0.78);
      // Forearm Extensors
      out += node('forearm_extensors', 'path', { d: 'M92 264 Q76 300 64 342 L78 346 Q94 306 106 268 Z M268 264 Q284 300 296 342 L282 346 Q266 306 254 268 Z' }, '#BE123C', '#FDA4AF', 0.75);
      // Glute Med & Glute Max
      out += node('glute_med', 'path', { d: 'M128 310 L158 314 L152 336 L124 334 Z M232 310 L202 314 L208 336 L236 334 Z' }, '#EC4899', '#F9A8D4', 0.75);
      out += node('glute_max', 'path', { d: 'M124 334 L176 328 L174 392 Q144 402 122 378 Z M236 334 L184 328 L186 392 Q216 402 238 378 Z' }, '#E11D48', '#FB7185', 0.72);
      // Hamstrings
      out += node('hamstrings', 'path', { d: 'M126 392 L168 396 L162 494 L134 494 Z M234 392 L192 396 L198 494 L226 494 Z' }, '#BE123C', '#FDA4AF', 0.74);
      // Gastrocnemius
      out += node('gastrocnemius', 'path', { d: 'M136 514 Q150 506 164 516 L160 584 Q150 594 138 584 Z M224 514 Q210 506 196 516 L200 584 Q210 594 222 584 Z' }, '#E11D48', '#FDA4AF', 0.76);
      out += `</g>`;
    }

    // LAYER 4: TENDONS & LIGAMENTS (Posterior)
    if (L.tendons) {
      out += `<g class="layer-tendons">`;
      out += node('rotator_cuff_tendon', 'path', { d: 'M114 142 L126 146 L122 174 L112 168 Z M246 142 L234 146 L238 174 L248 168 Z' }, '#F8FAFC', '#38BDF8', 0.9);
      out += node('wrist_extensor_tendon', 'path', { d: 'M62 342 L76 346 L68 366 L56 362 Z M298 342 L284 346 L292 366 L304 362 Z' }, '#F8FAFC', '#38BDF8', 0.88);
      out += node('it_band', 'path', { d: 'M120 356 L127 358 L134 494 L128 494 Z M240 356 L233 358 L226 494 L232 494 Z' }, '#E0F2FE', '#38BDF8', 0.82);
      // Achilles Tendon (prominent!)
      out += node('achilles_tendon', 'path', { d: 'M144 584 L156 584 L154 666 L146 666 Z M216 584 L204 584 L206 666 L214 666 Z' }, '#FFFFFF', '#0EA5E9', 0.95);
      // Plantar Fascia
      out += node('plantar_fascia', 'path', { d: 'M140 676 L160 676 L160 692 L138 692 Z M200 676 L220 676 L222 692 L200 692 Z' }, '#E0F2FE', '#0EA5E9', 0.9);
      out += `</g>`;
    }

    // LAYER 5: NERVES (Posterior)
    if (L.nerves) {
      out += `<g class="layer-nerves">`;
      out += node('nerve_suprascapular', 'path', { d: 'M174 126 Q150 134 134 166 M186 126 Q210 134 226 166' }, 'none', '#FACC15', 1);
      out += node('nerve_brachial', 'path', { d: 'M168 118 Q138 134 110 156 L92 254 L68 346 M192 118 Q222 134 250 156 L268 254 L292 346' }, 'none', '#FDE047', 0.95);
      out += node('nerve_sciatic', 'path', { d: 'M172 318 Q154 358 148 496 L150 658 M188 318 Q206 358 212 496 L210 658' }, 'none', '#FACC15', 1);
      out += `</g>`;
    }

    return `<svg viewBox="0 0 360 720" xmlns="http://www.w3.org/2000/svg" id="atlas-svg-el">${out}</svg>`;
  }

  // Compute recent set volume per anatomical structure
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
      if (s.setType === 'W') continue;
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
    const stage = document.getElementById('atlas-svg-stage');
    if (!stage) return;
    await refreshHeatmap();
    stage.innerHTML = state.view === 'anterior' ? buildAnteriorSVG() : buildPosteriorSVG();
    const svg = stage.querySelector('svg');
    if (svg) svg.style.transform = `scale(${state.zoom})`;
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
        e.stopPropagation();
        const id = el.getAttribute('data-anat-id');
        selectStructure(id);
      });
    });
  }

  async function selectStructure(id) {
    const st = STRUCT_MAP[id];
    if (!st) return;
    state.selectedId = id;

    // Auto-switch orientation if structure only exists on the other side
    if (!st.views.includes(state.view) && st.views.length) {
      state.view = st.views[0];
      document.querySelectorAll('[data-atlas-view]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-atlas-view') === state.view);
      });
    }
    // Auto-enable layer if it was hidden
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

    const [exercises, categories] = await Promise.all([
      global.DB.db.exercises.toArray(),
      global.DB.db.categories.toArray()
    ]);
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

    const primaryEx = exercises.filter((e) => (e.primaryMuscles || []).includes(st.id));
    const secondaryEx = exercises.filter((e) => (e.secondaryMuscles || []).includes(st.id));
    const recentVol = state.volumeByStruct[st.id] || 0;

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
            <button class="btn btn-sm btn-secondary" data-action="quick-add-to-log" data-ex-id="${ex.id}" title="Add to Today's Log">+ Log</button>
            <button class="icon-btn sm danger" data-action="atlas-unassign" data-struct-id="${st.id}" data-ex-id="${ex.id}" data-role="${role}" title="Remove from ${st.name}">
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

      <div style="display:flex;gap:8px;margin-bottom:14px;">
        <div class="badge badge-info">Primary Drills: ${primaryEx.length}</div>
        <div class="badge">Secondary: ${secondaryEx.length}</div>
        ${state.heatmapDays > 0 ? `<div class="badge badge-amber">${state.heatmapDays}d Load: ${recentVol} sets</div>` : ''}
      </div>

      <h4 class="form-label" style="margin-top:8px;">PRIMARY TARGET EXERCISES</h4>
      ${primaryEx.length ? primaryEx.map((e) => renderExRow(e, 'primary')).join('') : '<p class="text-xs muted">No primary exercises assigned yet.</p>'}

      <h4 class="form-label" style="margin-top:14px;">SECONDARY / STABILIZER EXERCISES</h4>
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

  function setView(view) {
    state.view = view;
    renderStage();
  }

  function toggleLayer(layer) {
    state.layers[layer] = !state.layers[layer];
    renderStage();
    return state.layers[layer];
  }

  function adjustZoom(delta) {
    state.zoom = Math.max(0.7, Math.min(2.2, Number((state.zoom + delta).toFixed(2))));
    const svg = document.getElementById('atlas-svg-el');
    if (svg) svg.style.transform = `scale(${state.zoom})`;
  }

  function resetZoom() {
    state.zoom = 1;
    const svg = document.getElementById('atlas-svg-el');
    if (svg) svg.style.transform = 'scale(1)';
  }

  function setHeatmapRange(days) {
    state.heatmapDays = Number(days) || 0;
    renderStage();
    if (state.selectedId && STRUCT_MAP[state.selectedId]) {
      renderDetailPanel(STRUCT_MAP[state.selectedId]);
    }
  }

  global.AnatomyAtlas = {
    STRUCTURES,
    STRUCT_MAP,
    state,
    renderStage,
    selectStructure,
    searchStructures,
    setView,
    toggleLayer,
    adjustZoom,
    resetZoom,
    setHeatmapRange
  };
})(window);
