// Kategori: 3D Kesim Stüdyosu — 3D Havada Kesim (Calm, Weighty, Satisfying ASMR Slicing + Parallel Fan-Out & Clean Wedges)
(function () {
  window.TRD = window.TRD || {};
  window.TRD.machines = window.TRD.machines || {};

  // Clean, rhythmic, deeply satisfying escalating ASMR rounds
  const ROUNDS = [
    { cuts: 1,    mode: 'halves',  meshPlanes: 1, dur: 4.2, slashFrac: 0.42 },
    { cuts: 3,    mode: 'wedges',  meshPlanes: 2, dur: 4.5, slashFrac: 0.46 },
    { cuts: 8,    mode: 'slices',  meshPlanes: 5, dur: 4.8, slashFrac: 0.50 },
    { cuts: 60,   mode: 'pulp',    grid: 14,      dur: 5.0, slashFrac: 0.54 },
    { cuts: 500,  mode: 'pulp',    grid: 19,      dur: 5.2, slashFrac: 0.56 },
    { cuts: 2500, mode: 'pulp',    grid: 23,      dur: 5.4, slashFrac: 0.58 },
  ];

  function createSession(config, seed) {
    const S3D = window.TRD.THREE_STUDIO;
    const rng = window.TRD.prng.create(seed);
    let objId = config.object3d || 'watermelon';
    let objDef = S3D.getObject3D(objId);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1080 / 1920, 0.1, 60);
    // Pulled back cleanly so 100% of the fruit & all fallen slices stay centered on the board (zero edge clipping!)
    camera.position.set(0, 4.35, 11.4);
    camera.lookAt(0, 1.05, 0);

    S3D.buildStudioEnvironment(scene, {
      theme: config.studioTheme || 'rustic-kitchen',
      pattern: config.studioPattern || 'auto',
      decor: config.studioDecor || 'minimal-herb',
      lightMood: config.lightMood || 'studio',
      boardW: 5.2,
      boardD: 3.1,
      boardH: 0.22,
      boardSlot: false,
      withWall: true,
      keyPos: [-3.8, 10.2, 6.8],
    });

    const floatY = 1.28; // Clean calm hover height above cutting board
    const objectRoot = new THREE.Group();
    scene.add(objectRoot);

    // 2 Sleek Razor-Thin Brushed-Steel Blades + Motion-Blur Ghosts
    const knives = [];
    const knifeGhosts = [];
    for (let k = 0; k < 2; k++) {
      const kn = S3D.createChefKnife({
        style: config.knifeStyle || 'chef',
        bladeLenL: 1.95,
        bladeLenR: 1.95,
        bladeH: 0.34,
        bladeOnly: true,
      });
      kn.visible = false;
      scene.add(kn);
      knives.push(kn);

      const gh = S3D.createChefKnife({
        style: config.knifeStyle || 'chef',
        bladeLenL: 1.95,
        bladeLenR: 1.95,
        bladeH: 0.34,
        bladeOnly: true,
        ghost: true,
        opacity: 0.18,
      });
      gh.visible = false;
      scene.add(gh);
      knifeGhosts.push(gh);
    }

    // Delicate, Realistic Wet Fruit Juice Mist Droplets (subtle & glossy, NOT giant flying balls!)
    const MIST_MAX = 90;
    const mistGeo = new THREE.SphereGeometry(0.019, 6, 6);
    const mistMat = new THREE.MeshPhysicalMaterial({
      color: 0xff3348,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, MIST_MAX);
    mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const mists = [];
    for (let i = 0; i < MIST_MAX; i++) mists.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 1 });
    scene.add(mistMesh);

    // GLSL Plane-Cut Shader Uniforms (crisp hairline cut seams on intact fruit)
    const planeArray = [];
    for (let i = 0; i < 48; i++) planeArray.push(new THREE.Vector4(0, 1, 0, 0));
    const shaderUniforms = {
      uPlanes: { value: planeArray },
      uPlaneCount: { value: 0 },
      uCenter: { value: new THREE.Vector3(0, 1.0, 0) },
      uLineW: { value: 0.012 },
      uLineColor: { value: new THREE.Color(0xfff8f0) },
    };

    let modelEntry = null;
    let intactMesh = null;
    let meshPieces = [];
    let instMesh = null;
    let voxels = [];
    let roundPlanes = [];
    let roundIdx = 0;
    let roundTime = 0;
    let totalTime = 0;
    let finished = false;
    let dropped = false;
    let displayedCuts = 0;
    let lastSoundCut = -1;
    let needsRebuild = true;
    const slashFlashes = [];

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const tmpBasis = new THREE.Matrix4();
    const tmpCutDir = new THREE.Vector3();
    const tmpBladeUp = new THREE.Vector3();
    const tmpRef = new THREE.Vector3();
    const tmpOrigin = new THREE.Vector3();

    function placeKnifeInPlane(kn, pl, worldCenter, sweepPos, edgeLift) {
      const n = pl.normal;
      tmpRef.set(0, 0, 1);
      if (Math.abs(n.dot(tmpRef)) > 0.90) tmpRef.set(0, 1, 0);
      tmpCutDir.crossVectors(tmpRef, n).normalize();
      tmpBladeUp.crossVectors(n, tmpCutDir).normalize();
      if (tmpBladeUp.y < 0) {
        tmpBladeUp.negate();
        tmpCutDir.negate();
      }
      tmpBasis.makeBasis(tmpCutDir, tmpBladeUp, n);
      kn.quaternion.setFromRotationMatrix(tmpBasis);
      tmpOrigin.copy(worldCenter)
        .addScaledVector(n, pl.offset)
        .addScaledVector(tmpCutDir, sweepPos)
        .addScaledVector(tmpBladeUp, edgeLift);
      kn.position.copy(tmpOrigin);
    }

    function clearPieces() {
      for (const p of meshPieces) {
        if (p.group.parent) p.group.parent.remove(p.group);
        p.group.traverse((ch) => {
          if (ch.isMesh && ch.geometry) ch.geometry.dispose();
        });
      }
      meshPieces = [];
    }

    function disposeMesh(m) {
      if (!m) return;
      if (m.parent) m.parent.remove(m);
      if (m.geometry && (!modelEntry || m.geometry !== modelEntry.geometry)) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material.dispose();
      }
    }

    // Structured, Chef-Precise Cut Planes (ZERO random jagged paper slivers!)
    function generatePlanes(rd, occ) {
      const list = [];
      if (rd.mode === 'halves') {
        // 1 crisp clean vertical-slight-diagonal center cut!
        list.push({ normal: new THREE.Vector3(0.96, 0.24, 0.14).normalize(), offset: 0.0 });
      } else if (rd.mode === 'wedges') {
        // 2 clean perpendicular cuts -> 4 chunky, juicy quarter wedges!
        list.push({ normal: new THREE.Vector3(0.97, 0.18, 0.14).normalize(), offset: 0.0 });
        list.push({ normal: new THREE.Vector3(-0.18, 0.97, 0.14).normalize(), offset: 0.0 });
      } else if (rd.mode === 'slices') {
        // 5 evenly spaced parallel chef slices -> 6 neat domino medallions that fan out smoothly!
        const n = new THREE.Vector3(0.96, 0.18, 0.20).normalize();
        const span = Math.max(0.7, (occ ? occ.sx : 1.6) * 0.78);
        const count = rd.meshPlanes;
        for (let i = 0; i < count; i++) {
          const t = ((i + 1) / (count + 1)) - 0.5;
          list.push({ normal: n.clone(), offset: t * span });
        }
      } else {
        // Fine dense cross-hatch grid of clean parallel cuts for 60 / 500 / 2,500 cuts
        const nA = new THREE.Vector3(0.96, 0.16, 0.22).normalize();
        const nB = new THREE.Vector3(-0.18, 0.96, 0.20).normalize();
        const spanX = (occ ? occ.sx : 1.6) * 0.86;
        const spanY = (occ ? occ.sy : 1.6) * 0.86;
        const perAxis = Math.min(18, Math.max(6, Math.round(Math.sqrt(rd.cuts))));
        for (let i = 0; i < perAxis; i++) {
          const t = ((i + 1) / (perAxis + 1)) - 0.5;
          list.push({ normal: nA.clone(), offset: t * spanX });
          list.push({ normal: nB.clone(), offset: t * spanY });
        }
      }
      return list.slice(0, 44);
    }

    function setupRound(idx) {
      roundIdx = idx;
      roundTime = 0;
      dropped = false;
      displayedCuts = 0;
      lastSoundCut = -1;
      slashFlashes.length = 0;

      disposeMesh(intactMesh); intactMesh = null;
      clearPieces();
      disposeMesh(instMesh); instMesh = null;

      modelEntry = S3D.getLoadedModelSync(objId);
      if (!modelEntry) {
        needsRebuild = true;
        return;
      }
      needsRebuild = false;

      const rd = ROUNDS[idx];
      const occ = modelEntry.occ;
      const center = new THREE.Vector3(
        (occ.minX + occ.maxX) * 0.5,
        (occ.minY + occ.maxY) * 0.5,
        (occ.minZ + occ.maxZ) * 0.5
      );

      // Tint delicate juice mist to this fruit's real interior flesh color
      const juiceHex = occ.sampleFleshWorld(center.x, center.y, center.z);
      mistMat.color.setHex(juiceHex);

      roundPlanes = generatePlanes(rd, occ);
      for (let i = 0; i < 48; i++) {
        if (i < roundPlanes.length) {
          const pl = roundPlanes[i];
          planeArray[i].set(pl.normal.x, pl.normal.y, pl.normal.z, pl.offset);
        } else {
          planeArray[i].set(0, 1, 0, 99);
        }
      }
      shaderUniforms.uPlaneCount.value = 0;
      shaderUniforms.uCenter.value.copy(center);
      shaderUniforms.uLineW.value = rd.cuts <= 8 ? 0.011 : 0.008;

      const cutMat = S3D.cloneMaterialWithPlaneCuts(modelEntry.baseMaterial, shaderUniforms);
      intactMesh = new THREE.Mesh(modelEntry.geometry, cutMat);
      intactMesh.position.set(0, floatY, 0);
      intactMesh.castShadow = true;
      intactMesh.receiveShadow = true;
      objectRoot.add(intactMesh);

      // Fine, cohesive, glistening diced pulp chunks for high-cut rounds (60 / 500 / 2,500)
      voxels = [];
      if (rd.mode === 'pulp') {
        const g = rd.grid;
        const dx = occ.sx / g, dy = occ.sy / g, dz = occ.sz / g;
        for (let ix = 0; ix < g; ix++) {
          const x = occ.minX + ((ix + 0.5) / g) * occ.sx;
          for (let iy = 0; iy < g; iy++) {
            const y = occ.minY + ((iy + 0.5) / g) * occ.sy;
            for (let iz = 0; iz < g; iz++) {
              const z = occ.minZ + ((iz + 0.5) / g) * occ.sz;
              if (!occ.insideWorld(x, y, z)) continue;
              const isOuter = !occ.insideWorld(x + dx, y, z) || !occ.insideWorld(x - dx, y, z)
                || !occ.insideWorld(x, y + dy, z) || !occ.insideWorld(x, y - dy, z);
              const col = (isOuter && rng() < 0.26)
                ? occ.sampleSkinWorld(x, z)
                : occ.sampleFleshWorld(x, y, z);
              voxels.push({
                x, y: y + floatY, z,
                vx: x * 0.42 + (rng() - 0.5) * 0.35,
                vy: -0.25 + (rng() - 0.5) * 0.5,
                vz: z * 0.38 + (rng() - 0.5) * 0.30,
                rx: rng() * 6, ry: rng() * 6, rz: rng() * 6,
                vrx: (rng() - 0.5) * 5.5, vry: (rng() - 0.5) * 5.5, vrz: (rng() - 0.5) * 5.5,
                halfY: dy * 0.44,
                col,
              });
            }
          }
        }
        // Soft faceted organic fruit chunks (icosahedron detail=0 — natural chopped pulp, zero sharp confetti!)
        const chunkR = Math.min(dx, dy, dz) * 0.56;
        const geo = new THREE.IcosahedronGeometry(chunkR, 0);
        const mat = new THREE.MeshPhysicalMaterial({
          roughness: 0.18,
          metalness: 0.01,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
          envMapIntensity: 0.45,
        });
        instMesh = new THREE.InstancedMesh(geo, mat, Math.max(1, voxels.length));
        instMesh.castShadow = true;
        instMesh.receiveShadow = true;
        instMesh.visible = false;
        for (let i = 0; i < voxels.length; i++) {
          tmpColor.setHex(voxels[i].col);
          instMesh.setColorAt(i, tmpColor);
        }
        if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
        scene.add(instMesh);
      }

      knives.forEach((k) => { k.visible = false; });
      knifeGhosts.forEach((k) => { k.visible = false; });
    }

    function emitMist(count, boost = 1.0) {
      for (let n = 0; n < count; n++) {
        const sp = mists[Math.floor(rng() * MIST_MAX)];
        sp.x = (rng() - 0.5) * 0.75;
        sp.y = floatY + 0.65 + (rng() - 0.5) * 0.75;
        sp.z = (rng() - 0.5) * 0.6;
        sp.vx = (rng() - 0.5) * 2.8 * boost;
        sp.vy = (0.2 + rng() * 1.9) * boost;
        sp.vz = (rng() - 0.3) * 2.2 * boost;
        sp.life = 0.36 + rng() * 0.28;
        sp.size = 0.7 + rng() * 0.9;
      }
    }

    function triggerDrop() {
      dropped = true;
      const rd = ROUNDS[roundIdx];
      const occ = modelEntry.occ;
      const center = new THREE.Vector3(
        (occ.minX + occ.maxX) * 0.5,
        (occ.minY + occ.maxY) * 0.5,
        (occ.minZ + occ.maxZ) * 0.5
      );

      if (intactMesh) intactMesh.visible = false;
      knives.forEach((k) => { k.visible = false; });
      knifeGhosts.forEach((k) => { k.visible = false; });

      // Gentle glossy juice mist puff on split
      emitMist(28, 1.15);

      if (rd.mode !== 'pulp') {
        const outerMat = modelEntry.baseMaterial ? modelEntry.baseMaterial.clone() : new THREE.MeshStandardMaterial({ color: 0x2d7a3e });
        const interiorMat = S3D.createStyledCapMaterial
          ? S3D.createStyledCapMaterial(objDef, config.materialStyle || 'realistic')
          : new THREE.MeshPhysicalMaterial({
              map: S3D.getInteriorTexture(objDef.interiorType),
              roughness: 0.16,
              metalness: 0.02,
              clearcoat: 0.92,
              clearcoatRoughness: 0.08,
              side: THREE.DoubleSide,
            });
        interiorMat.side = THREE.DoubleSide;

        const usePlanes = roundPlanes.slice(0, rd.meshPlanes);
        const sliced = S3D.sliceMeshByPlanes(modelEntry.geometry, outerMat, interiorMat, usePlanes, center, 16);
        // Sort left -> right by centroid X for clean calm domino fan-out!
        sliced.sort((a, b) => a.centroid.x - b.centroid.x);

        meshPieces = sliced.map((s, idx) => {
          s.group.position.y += floatY;
          scene.add(s.group);
          const normPos = sliced.length > 1 ? (idx / (sliced.length - 1)) * 2 - 1 : 0; // -1..+1
          const sideSign = normPos < 0 ? -1 : 1;

          if (rd.mode === 'halves') {
            // Calm, heavy ASMR split: two halves gently glide apart & open their juicy interiors toward camera!
            return {
              group: s.group,
              halfH: s.halfH,
              radius: Math.max(0.32, s.radius * 0.78),
              vx: sideSign * 0.52,
              vy: 0.18,
              vz: 0.08,
              vrx: 0.0,
              vry: sideSign * 0.85,  // opens cut face toward viewer cleanly!
              vrz: -sideSign * 0.58, // gentle outward tilt onto curved back
              bounces: 0,
            };
          } else if (rd.mode === 'wedges') {
            // 4 chunky quarter wedges softly opening outward & landing neatly inside the board
            const dir = s.centroid.clone().sub(center).normalize();
            return {
              group: s.group,
              halfH: s.halfH,
              radius: Math.max(0.28, s.radius * 0.76),
              vx: dir.x * 0.68,
              vy: Math.max(0.05, dir.y * 0.35 + 0.15),
              vz: dir.z * 0.25 + 0.10,
              vrx: (rng() - 0.5) * 1.4,
              vry: sideSign * 0.95,
              vrz: -sideSign * 0.75,
              bounces: 0,
            };
          } else {
            // 6 neat parallel slices fanning out smoothly like a deck of cards!
            return {
              group: s.group,
              halfH: s.halfH,
              radius: Math.max(0.22, s.radius * 0.70),
              vx: normPos * 0.92,
              vy: 0.08 + (1 - Math.abs(normPos)) * 0.12,
              vz: (idx % 2 === 0 ? 0.12 : -0.10),
              vrx: -0.18,
              vry: normPos * 0.55,
              vrz: -normPos * 1.25, // smooth domino lay-down exposing every juicy slice face!
              bounces: 0,
            };
          }
        });
      } else if (instMesh) {
        instMesh.visible = true;
      }
    }

    setupRound(0);

    function step(dt) {
      if (finished) return [];
      if (needsRebuild) {
        setupRound(roundIdx);
        if (needsRebuild) return [];
      }

      const audio = [];
      const rd = ROUNDS[roundIdx];
      const occ = modelEntry.occ;
      const pace = Math.max(0.5, Math.min(1.8, config.pace || 1.0));
      const effDt = dt * pace;
      roundTime += effDt;
      totalTime += dt;

      const tNorm = Math.min(1, roundTime / rd.dur);
      const slashEnd = rd.slashFrac;
      const freezeHoldFrac = Math.min(0.09, 0.24 / Math.max(1, rd.dur));
      const activeSlashEnd = Math.max(0.12, slashEnd - freezeHoldFrac);
      const worldCenter = new THREE.Vector3(
        (occ.minX + occ.maxX) * 0.5,
        (occ.minY + occ.maxY) * 0.5 + floatY,
        (occ.minZ + occ.maxZ) * 0.5
      );

      for (let i = slashFlashes.length - 1; i >= 0; i--) {
        slashFlashes[i].life -= effDt;
        if (slashFlashes[i].life <= 0) slashFlashes.splice(i, 1);
      }

      if (tNorm < activeSlashEnd) {
        // ─── PHASE 1: CALM, RAZOR-SHARP PLANE-ALIGNED KNIFE SLASHING ───
        const p = tNorm / activeSlashEnd;
        const nPlanes = roundPlanes.length;
        const prevDisplayed = displayedCuts;

        if (rd.cuts <= 8) {
          const u = p * nPlanes;
          const curIdx = Math.min(nPlanes - 1, Math.floor(u));
          const frac = u - Math.floor(u);
          const whip = 1 - Math.pow(1 - Math.min(1, frac * 1.4), 3);

          const revealed = Math.min(nPlanes, curIdx + (frac >= 0.28 ? 1 : 0));
          shaderUniforms.uPlaneCount.value = revealed;
          displayedCuts = Math.min(rd.cuts, Math.round((revealed / Math.max(1, nPlanes)) * rd.cuts));

          const pl = roundPlanes[curIdx];
          const sweep = (whip - 0.5) * 5.6;
          knives[0].visible = frac < 0.80;
          placeKnifeInPlane(knives[0], pl, worldCenter, sweep, -0.14);
          knives[1].visible = false;

          knifeGhosts[0].visible = frac > 0.05 && frac < 0.74;
          placeKnifeInPlane(knifeGhosts[0], pl, worldCenter, sweep - 0.46, -0.11);
          knifeGhosts[1].visible = false;
        } else {
          const easeP = Math.pow(p, 1.35);
          displayedCuts = Math.min(rd.cuts, Math.max(0, Math.floor(easeP * rd.cuts + 0.05)));
          shaderUniforms.uPlaneCount.value = Math.min(nPlanes, Math.floor(p * nPlanes) + 1);

          for (let k = 0; k < 2; k++) {
            const kn = knives[k];
            const gh = knifeGhosts[k];
            kn.visible = true;
            const cyc = (p * Math.min(rd.cuts, 18) + k * 0.5);
            const frac = cyc - Math.floor(cyc);
            const whip = 1 - Math.pow(1 - Math.min(1, frac * 1.5), 3);
            const plIdx = Math.min(nPlanes - 1, (Math.floor(cyc) * 2 + k) % nPlanes);
            const pl = roundPlanes[plIdx];
            const sweep = (whip - 0.5) * 5.4;
            placeKnifeInPlane(kn, pl, worldCenter, sweep, -0.12);
            gh.visible = true;
            placeKnifeInPlane(gh, pl, worldCenter, sweep - 0.44, -0.09);
          }
        }

        if (intactMesh) {
          intactMesh.position.set(0, floatY, 0);
          intactMesh.rotation.set(0, 0, 0);
        }

        const stepMod = rd.cuts <= 8 ? 1 : Math.max(1, Math.floor(rd.cuts / 24));
        if (displayedCuts > prevDisplayed && displayedCuts > lastSoundCut && (displayedCuts % stepMod === 0 || displayedCuts === rd.cuts)) {
          lastSoundCut = displayedCuts;
          emitMist(5, 0.85);
          const plIdx = Math.min(nPlanes - 1, Math.max(0, shaderUniforms.uPlaneCount.value - 1));
          const pl = roundPlanes[plIdx] || { normal: new THREE.Vector3(0.95, 0.2, 0), offset: 0 };
          const ang2D = Math.atan2(-pl.normal.x, pl.normal.y);
          slashFlashes.push({ ang: ang2D, off: pl.offset * 0.72, life: 0.15, maxLife: 0.15 });
          if (slashFlashes.length > 3) slashFlashes.shift();

          audio.push({
            type: 'air_slash',
            spd: Math.min(1, (displayedCuts / Math.max(1, rd.cuts)) * 0.65 + Math.min(0.35, rd.cuts / 60)),
            fin: displayedCuts >= rd.cuts,
            pan: (rng() - 0.5) * 0.7,
            intensity: 0.92,
            variant: rng(),
          });
        }
      } else if (tNorm < slashEnd) {
        // ─── CALM 0.24s SUSPENSE FREEZE-HOLD BEFORE THE CLEAN SPLIT ───
        displayedCuts = rd.cuts;
        shaderUniforms.uPlaneCount.value = roundPlanes.length;
        knives.forEach((k) => { k.visible = false; });
        knifeGhosts.forEach((k) => { k.visible = false; });
      } else {
        // ─── PHASE 2: WEIGHTY, CALM, SATISFYING ASMR FALL ONTO BOARD ───
        displayedCuts = rd.cuts;
        shaderUniforms.uPlaneCount.value = roundPlanes.length;
        if (!dropped) {
          triggerDrop();
          audio.push({ type: 'splat', intensity: 0.95, variant: rng() });
        }

        const sub = Math.min(effDt, 0.033);
        if (rd.mode !== 'pulp') {
          for (const p of meshPieces) {
            p.vy -= 11.8 * sub; // slightly gentler weighty gravity!
            p.group.position.x += p.vx * sub;
            p.group.position.y += p.vy * sub;
            p.group.position.z += p.vz * sub;
            p.group.rotation.x += p.vrx * sub;
            p.group.rotation.y += p.vry * sub;
            p.group.rotation.z += p.vrz * sub;

            // Gentle angular damping in air so halves open smoothly instead of spinning wildly!
            p.vrx *= 0.96; p.vry *= 0.96; p.vrz *= 0.96;

            if (p.group.position.y < p.halfH) {
              p.group.position.y = p.halfH;
              if (Math.abs(p.vy) > 1.1) {
                p.vy = -p.vy * 0.16; // soft heavy fruit thud (minimal bounce!)
                if (p.bounces < 1) {
                  p.bounces++;
                  audio.push({ type: 'patter', intensity: 0.55, variant: rng() });
                }
              } else {
                p.vy = 0;
              }
              p.vx *= 0.72; p.vz *= 0.72;
              p.vrx *= 0.62; p.vry *= 0.62; p.vrz *= 0.62;
            }
            p.group.position.x = Math.max(-1.85, Math.min(1.85, p.group.position.x));
            p.group.position.z = Math.max(-0.95, Math.min(0.95, p.group.position.z));
          }
          // Gentle separation so slices never overlap on the board
          for (let i = 0; i < meshPieces.length; i++) {
            for (let j = i + 1; j < meshPieces.length; j++) {
              const a = meshPieces[i], b = meshPieces[j];
              const dx = b.group.position.x - a.group.position.x;
              const dz = b.group.position.z - a.group.position.z;
              const dist = Math.hypot(dx, dz);
              const minD = (a.radius + b.radius) * 0.74;
              if (dist < minD) {
                const nx = dist > 0.001 ? dx / dist : 1;
                const nz = dist > 0.001 ? dz / dist : 0;
                const push = (minD - dist) * 0.45;
                a.group.position.x -= nx * push;
                a.group.position.z -= nz * push;
                b.group.position.x += nx * push;
                b.group.position.z += nz * push;
              }
            }
          }
        } else if (instMesh) {
          for (let i = 0; i < voxels.length; i++) {
            const v = voxels[i];
            v.vy -= 13.5 * sub;
            v.x += v.vx * sub;
            v.y += v.vy * sub;
            v.z += v.vz * sub;

            const rPile = Math.hypot(v.x * 0.68, v.z * 0.88);
            const moundH = Math.max(0, 0.92 * (1 - rPile / 2.2)) * ((i % 17) / 17);
            const floorY = v.halfY + moundH;
            if (v.y < floorY) {
              v.y = floorY;
              v.vy = Math.abs(v.vy) > 0.8 ? -v.vy * 0.12 : 0;
              v.vx *= 0.70; v.vz *= 0.70;
              v.vrx *= 0.65; v.vry *= 0.65; v.vrz *= 0.65;
            }
            v.x = Math.max(-2.15, Math.min(2.15, v.x));
            v.z = Math.max(-1.15, Math.min(1.15, v.z));
            v.rx += v.vrx * sub; v.ry += v.vry * sub; v.rz += v.vrz * sub;

            dummy.position.set(v.x, v.y, v.z);
            dummy.rotation.set(v.rx, v.ry, v.rz);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            instMesh.setMatrixAt(i, dummy.matrix);
          }
          instMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // Update delicate juice mist droplets
      for (let i = 0; i < MIST_MAX; i++) {
        const sp = mists[i];
        if (sp.life > 0) {
          sp.life -= effDt;
          sp.vy -= 10.5 * effDt;
          sp.x += sp.vx * effDt;
          sp.y += sp.vy * effDt;
          sp.z += sp.vz * effDt;
          const sc = Math.max(0, sp.life * 2.1 * (sp.size || 1));
          if (sp.y < 0.02) {
            sp.y = 0.02;
            sp.vx *= 0.2; sp.vy = 0; sp.vz *= 0.2;
            dummy.position.set(sp.x, sp.y, sp.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(sc * 1.5, sc * 0.25, sc * 1.5);
          } else {
            dummy.position.set(sp.x, sp.y, sp.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(sc, sc, sc);
          }
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        mistMesh.setMatrixAt(i, dummy.matrix);
      }
      mistMesh.instanceMatrix.needsUpdate = true;

      if (roundTime >= rd.dur) {
        if (roundIdx + 1 < ROUNDS.length) {
          setupRound(roundIdx + 1);
          audio.push({ type: 'air_whoosh', intensity: 0.85, variant: rng() });
        } else {
          finished = true;
        }
      }
      return audio;
    }

    function render(ctx, W, H, cfg) {
      if (needsRebuild && S3D.getLoadedModelSync(objId)) {
        setupRound(roundIdx);
      }

      const gl = S3D.getSharedRenderer();
      gl.renderer.render(scene, camera);
      ctx.drawImage(gl.canvas, 0, 0, W, H);

      // Subtle glowing steel blade-flash streak on each slash
      if (!dropped && slashFlashes.length > 0) {
        const cx = W * 0.5;
        const cy = H * 0.45;
        const R = Math.min(W, H) * 0.22;
        const sc = W / 720;
        for (let i = 0; i < slashFlashes.length; i++) {
          const fl = slashFlashes[i];
          const a = Math.max(0, Math.min(1, fl.life / fl.maxLife));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(fl.ang);
          const y = fl.off * R * 0.72;
          const g = ctx.createLinearGradient(-R * 1.8, y, R * 1.8, y);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(0.5, `rgba(240,248,255,${(a * 0.78).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(-R * 1.8, y - 10 * sc * a, R * 3.6, 20 * sc * a);
          ctx.restore();
        }
      }

      const rd = ROUNDS[roundIdx];
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 18;

      ctx.fillStyle = rd.cuts <= 8 ? '#fef08a' : '#ffffff';
      ctx.font = '900 84px Inter, system-ui, sans-serif';
      ctx.fillText(`${rd.cuts.toLocaleString('tr-TR')} Kesim`, W / 2, 175);

      if (rd.cuts > 8 && !dropped) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '800 44px Inter, system-ui, sans-serif';
        ctx.fillText(`${displayedCuts.toLocaleString('tr-TR')} / ${rd.cuts.toLocaleString('tr-TR')}`, W / 2, 252);
      }

      if (cfg && cfg.channelName) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.44)';
        ctx.font = '700 24px Inter, system-ui, sans-serif';
        ctx.fillText(cfg.channelName, W / 2, H - 56);
      }
      ctx.restore();
    }

    return {
      step,
      render,
      isFinished() { return finished; },
      getStats() {
        const totalDur = ROUNDS.reduce((a, r) => a + r.dur, 0);
        return {
          time: totalTime,
          label: `${objDef.name.replace(/ \(.*\)/, '')} · ${ROUNDS[roundIdx].cuts.toLocaleString('tr-TR')} kesim`,
          progress: Math.min(1, totalTime / totalDur),
        };
      },
      updateConfig(newCfg) {
        if (newCfg.object3d && newCfg.object3d !== objId) {
          objId = newCfg.object3d;
          objDef = S3D.getObject3D(objId);
          setupRound(0);
        }
      },
      dispose() {
        disposeMesh(intactMesh);
        clearPieces();
        disposeMesh(instMesh);
        mistGeo.dispose();
        mistMat.dispose();
      },
    };
  }

  window.TRD.machines['air-slicer-3d'] = {
    id: 'air-slicer-3d',
    name: '3D Havada Kesim (Rahatlatıcı ASMR)',
    category: '3d-kesim-studyo',
    badge: '3D PRO',
    isCustom: true,
    uses3DObject: true,
    usesStudioOptions: true,
    desc: 'Gerçek mutfak stüdyosunda havada temiz dilimleme: 2 yarım → 4 çeyrek dilim → domino dilimler → ince doğrama, ıslak iç doku ve yumuşak düşüş.',
    defaults: { object3d: 'watermelon', studioTheme: 'rustic-kitchen', studioDecor: 'minimal-herb', knifeStyle: 'chef', materialStyle: 'realistic', soundPack: 'chop', questionText: '' },
    createSession,
  };
})();
