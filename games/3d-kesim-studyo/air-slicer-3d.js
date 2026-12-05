// Kategori: 3D Kesim Stüdyosu — 3D Havada Kesim (1 → 25.000 Kesim · Exact 3D Plane-Aligned Knives + Real Mesh Slicer!)
(function () {
  window.TRD = window.TRD || {};
  window.TRD.machines = window.TRD.machines || {};

  // Escalating Viral Rounds matching 07_25k_cuts.mp4 (~32s total)
  const ROUNDS = [
    { cuts: 1,     mode: 'mesh',  meshPlanes: 1,  dur: 4.0, slashFrac: 0.44 },
    { cuts: 3,     mode: 'mesh',  meshPlanes: 3,  dur: 4.4, slashFrac: 0.48 },
    { cuts: 10,    mode: 'mesh',  meshPlanes: 5,  dur: 4.7, slashFrac: 0.52 },
    { cuts: 60,    mode: 'grain', grid: 13,       dur: 4.8, slashFrac: 0.56 },
    { cuts: 250,   mode: 'grain', grid: 17,       dur: 5.0, slashFrac: 0.58 },
    { cuts: 2500,  mode: 'grain', grid: 21,       dur: 5.0, slashFrac: 0.60 },
    { cuts: 25000, mode: 'grain', grid: 24,       dur: 5.4, slashFrac: 0.62 },
  ];

  function createSession(config, seed) {
    const S3D = window.TRD.THREE_STUDIO;
    const rng = window.TRD.prng.create(seed);
    let objId = config.object3d || 'watermelon';
    let objDef = S3D.getObject3D(objId);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1080 / 1920, 0.1, 60);
    camera.position.set(0, 3.85, 9.95);
    camera.lookAt(0, 1.38, 0);

    S3D.buildStudioEnvironment(scene, {
      voidGradient: ['#100916', '#2b1f32'],
      boardW: 4.35,
      boardD: 2.45,
      boardH: 0.20,
      boardSlot: true,
      withWall: false,
      keyPos: [-3.2, 9.6, 6.2],
    });

    const floatY = 1.48; // Object hovers cleanly below title and above the rounded beech board!
    const objectRoot = new THREE.Group();
    scene.add(objectRoot);

    // 3 Sleek Razor-Thin Brushed-Steel Blades (bladeOnly = zero chunky handle!) + Motion-Blur Ghosts!
    const knives = [];
    const knifeGhosts = [];
    for (let k = 0; k < 3; k++) {
      const kn = S3D.createChefKnife({ bladeLenL: 1.9, bladeLenR: 1.9, bladeH: 0.34, bladeOnly: true });
      kn.visible = false;
      scene.add(kn);
      knives.push(kn);

      const gh = S3D.createChefKnife({ bladeLenL: 1.9, bladeLenR: 1.9, bladeH: 0.34, bladeOnly: true, ghost: true, opacity: 0.20 });
      gh.visible = false;
      scene.add(gh);
      knifeGhosts.push(gh);
    }

    // Glossy Translucent Fruit Juice Splash Droplets (colored dynamically to fruit flesh!)
    const SPARK_MAX = 140;
    const sparkGeo = new THREE.SphereGeometry(0.044, 8, 8);
    const sparkMat = new THREE.MeshPhysicalMaterial({
      color: 0xff3b4e,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.90,
    });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_MAX);
    sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const sparks = [];
    for (let i = 0; i < SPARK_MAX; i++) sparks.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 1 });
    scene.add(sparkMesh);

    // 3D Flying Fruit Seeds / Pit bursting out on split & bouncing onto the cutting board!
    const SEED_MAX = 26;
    const seedGeo = new THREE.SphereGeometry(0.048, 8, 6);
    seedGeo.scale(0.65, 1.35, 0.48);
    const seedMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a110b,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.9,
    });
    const seedMesh = new THREE.InstancedMesh(seedGeo, seedMat, SEED_MAX);
    seedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    seedMesh.castShadow = true;
    const seeds = [];
    for (let i = 0; i < SEED_MAX; i++) {
      seeds.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, active: false, scale: 1 });
    }
    scene.add(seedMesh);

    // GLSL Plane-Cut Shader Uniforms (up to 48 exact 3D great-circle cut seams!)
    const planeArray = [];
    for (let i = 0; i < 48; i++) planeArray.push(new THREE.Vector4(0, 1, 0, 0));
    const shaderUniforms = {
      uPlanes: { value: planeArray },
      uPlaneCount: { value: 0 },
      uCenter: { value: new THREE.Vector3(0, 1.1, 0) },
      uLineW: { value: 0.016 },
      uLineColor: { value: new THREE.Color(0xfff4f8) },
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

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const tmpBasis = new THREE.Matrix4();
    const tmpCutDir = new THREE.Vector3();
    const tmpBladeUp = new THREE.Vector3();
    const tmpRef = new THREE.Vector3();
    const tmpOrigin = new THREE.Vector3();

    // Orient knife STRICTLY inside the exact 3D cut plane (pl.normal, pl.offset) passing through worldCenter!
    // cutDir runs PARALLEL to the visible cut line across the screen; bladeUp points out toward camera!
    function placeKnifeInPlane(kn, pl, worldCenter, sweep, edgeLift) {
      const n = pl.normal;
      if (Math.abs(n.z) < 0.85) tmpRef.set(0, 0, 1);
      else tmpRef.set(0, 1, 0);
      tmpCutDir.crossVectors(tmpRef, n).normalize();
      tmpBladeUp.crossVectors(n, tmpCutDir).normalize();
      if (tmpBladeUp.z < 0) {
        tmpBladeUp.negate();
        tmpCutDir.negate();
      }

      // Local +X = cutDir (blade length along visible seam), +Y = bladeUp (spine), +Z = n (plane normal!)
      tmpBasis.makeBasis(tmpCutDir, tmpBladeUp, n);
      kn.quaternion.setFromRotationMatrix(tmpBasis);

      tmpOrigin.copy(worldCenter).addScaledVector(n, pl.offset);
      kn.position.copy(tmpOrigin)
        .addScaledVector(tmpCutDir, sweep)
        .addScaledVector(tmpBladeUp, edgeLift);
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

    function generatePlanes(rd) {
      const list = [];
      const count = Math.min(48, Math.max(rd.meshPlanes || 1, Math.min(rd.cuts, 44)));
      if (rd.cuts === 1) {
        // Diagonal-vertical split angled toward camera so BOTH juicy cut interior faces open directly to the viewer!
        const n = new THREE.Vector3(0.84, 0.34, 0.42).normalize();
        list.push({ normal: n, offset: 0.0 });
      } else if (rd.cuts === 3) {
        // 3 radial wedge cuts slicing cleanly into triangular fruit wedges!
        list.push({ normal: new THREE.Vector3(0.86, 0.36, 0.35).normalize(), offset: 0.0 });
        list.push({ normal: new THREE.Vector3(-0.78, 0.52, 0.34).normalize(), offset: 0.0 });
        list.push({ normal: new THREE.Vector3(0.18, 0.94, 0.28).normalize(), offset: 0.0 });
      } else {
        for (let i = 0; i < count; i++) {
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const n = new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta),
            Math.cos(phi),
            Math.sin(phi) * Math.sin(theta)
          ).normalize();
          const off = (rng() - 0.5) * 0.58;
          list.push({ normal: n, offset: off });
        }
      }
      return list;
    }

    const slashFlashes = [];

    function setupRound(idx) {
      roundIdx = idx;
      roundTime = 0;
      dropped = false;
      displayedCuts = 0;
      lastSoundCut = -1;
      slashFlashes.length = 0;
      for (let i = 0; i < SEED_MAX; i++) seeds[i].active = false;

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

      // Tint juice splash droplets to the real interior flesh color of this fruit!
      const juiceHex = occ.sampleFleshWorld(center.x, center.y, center.z);
      sparkMat.color.setHex(juiceHex);
      seedMat.color.setHex(objId === 'avocado' ? 0x5c2c16 : objId === 'lemon' || objId === 'orange' ? 0xf5e6c8 : 0x18110c);

      roundPlanes = generatePlanes(rd);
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
      shaderUniforms.uLineW.value = rd.cuts <= 3 ? 0.018 : rd.cuts <= 30 ? 0.013 : 0.010;

      const cutMat = S3D.cloneMaterialWithPlaneCuts(modelEntry.baseMaterial, shaderUniforms);
      intactMesh = new THREE.Mesh(modelEntry.geometry, cutMat);
      intactMesh.position.set(0, floatY, 0);
      intactMesh.castShadow = true;
      intactMesh.receiveShadow = true;
      objectRoot.add(intactMesh);

      // Prepare sharp 3D TRIANGULAR WEDGE SHARDS (NEVER square cubes!) for 60..25,000 cuts
      voxels = [];
      if (rd.mode === 'grain') {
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
              const col = (isOuter && rng() < 0.24)
                ? occ.sampleSkinWorld(x, z)
                : occ.sampleFleshWorld(x, y, z);
              voxels.push({
                x, y: y + floatY, z,
                vx: (x + (rng() - 0.5) * 0.65) * 0.92,
                vy: (rng() - 0.30) * 1.5,
                vz: (z + (rng() - 0.5) * 0.65) * 0.92,
                rx: rng() * 6, ry: rng() * 6, rz: rng() * 6,
                vrx: (rng() - 0.5) * 11, vry: (rng() - 0.5) * 11, vrz: (rng() - 0.5) * 11,
                halfY: dy * 0.48,
                col,
              });
            }
          }
        }
        // Sharp 3-sided triangular wedge prism (NO square BoxGeometry!)
        const wedgeR = Math.max(dx, dz) * 0.72;
        const geo = new THREE.CylinderGeometry(wedgeR * 0.14, wedgeR * 1.05, dy * 1.15, 3);
        const mat = new THREE.MeshPhysicalMaterial({
          roughness: 0.22,
          metalness: 0.02,
          clearcoat: 0.85,
          clearcoatRoughness: 0.10,
          envMapIntensity: 0.55,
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

    function emitSeeds(worldCenter, count) {
      const isAvocado = objId === 'avocado';
      const n = isAvocado ? 1 : Math.min(SEED_MAX, count);
      for (let i = 0; i < n; i++) {
        const s = seeds[i];
        const a = (i / Math.max(1, n)) * Math.PI * 2 + rng() * 0.6;
        s.x = worldCenter.x + (rng() - 0.5) * 0.35;
        s.y = worldCenter.y + (rng() - 0.5) * 0.35;
        s.z = worldCenter.z + (rng() - 0.5) * 0.35;
        s.vx = Math.cos(a) * (1.2 + rng() * 1.8);
        s.vy = 1.6 + rng() * 2.2;
        s.vz = Math.sin(a) * (1.0 + rng() * 1.6) + 0.5;
        s.rx = rng() * 6; s.ry = rng() * 6; s.rz = rng() * 6;
        s.vrx = (rng() - 0.5) * 14; s.vry = (rng() - 0.5) * 14;
        s.scale = isAvocado ? 5.2 : (0.9 + rng() * 0.5);
        s.active = true;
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
      const worldCenter = new THREE.Vector3(center.x, center.y + floatY, center.z);

      if (intactMesh) intactMesh.visible = false;
      knives.forEach((k) => { k.visible = false; });
      knifeGhosts.forEach((k) => { k.visible = false; });

      // Big juicy splash + flying seeds/pit on split!
      emitSparks(75, 1.55);
      emitSeeds(worldCenter, rd.cuts === 1 ? 12 : rd.cuts <= 10 ? 18 : 24);

      if (rd.mode === 'mesh') {
        const outerMat = modelEntry.baseMaterial ? modelEntry.baseMaterial.clone() : new THREE.MeshStandardMaterial({ color: 0x8b2252 });
        // Wet glossy photorealistic interior flesh + seeds/pit cross-section material!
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
        const sliced = S3D.sliceMeshByPlanes(modelEntry.geometry, outerMat, interiorMat, usePlanes, center, 32);
        meshPieces = sliced.map((s, idx) => {
          s.group.position.y += floatY;
          scene.add(s.group);
          const dir = s.centroid.clone().sub(center);
          if (dir.lengthSq() < 0.001) dir.set(idx % 2 === 0 ? 1 : -1, 0.25, rng() - 0.5);
          dir.normalize();
          const latBoost = rd.cuts === 1 ? 0.92 : 0.88;
          const sideSign = Math.abs(dir.x) < 0.2 ? (idx % 2 === 0 ? 1 : -1) : Math.sign(dir.x);
          const vx = (Math.abs(dir.x) < 0.2 ? sideSign * 0.72 : dir.x) * (latBoost + rng() * 0.28);

          // Open BOTH cut halves outward toward the camera so both juicy interior faces are clearly visible!
          const openYaw = rd.cuts === 1 ? (sideSign * 1.15) : (rng() - 0.5) * 4.2;
          const openRoll = rd.cuts === 1 ? (-sideSign * 0.52) : (rng() - 0.5) * 4.2;
          return {
            group: s.group,
            halfH: s.halfH,
            radius: Math.max(0.32, s.radius * 0.80),
            vx,
            vy: dir.y * 0.55 + 0.68,
            vz: dir.z * 0.35 + 0.16,
            vrx: rd.cuts === 1 ? -0.35 : (rng() - 0.5) * 4.2,
            vry: openYaw,
            vrz: openRoll,
            bounces: 0,
          };
        });
      } else if (instMesh) {
        instMesh.visible = true;
      }
    }

    function emitSparks(count, boost = 1.0) {
      for (let n = 0; n < count; n++) {
        const sp = sparks[Math.floor(rng() * SPARK_MAX)];
        sp.x = (rng() - 0.5) * 1.05;
        sp.y = floatY + 0.85 + (rng() - 0.5) * 0.9;
        sp.z = (rng() - 0.5) * 0.85;
        sp.vx = (rng() - 0.5) * 6.0 * boost;
        sp.vy = (0.6 + rng() * 4.4) * boost;
        sp.vz = (rng() - 0.28) * 4.8 * boost;
        sp.life = 0.52 + rng() * 0.38;
        sp.size = 0.95 + rng() * 1.35;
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
      const freezeHoldFrac = Math.min(0.08, 0.16 / Math.max(1, rd.dur));
      const activeSlashEnd = Math.max(0.12, slashEnd - freezeHoldFrac);
      const worldCenter = new THREE.Vector3(
        (occ.minX + occ.maxX) * 0.5,
        (occ.minY + occ.maxY) * 0.5 + floatY,
        (occ.minZ + occ.maxZ) * 0.5
      );

      // Decay active Rainbow-style glowing blade flash-slash streaks
      for (let i = slashFlashes.length - 1; i >= 0; i--) {
        slashFlashes[i].life -= effDt;
        if (slashFlashes[i].life <= 0) slashFlashes.splice(i, 1);
      }

      if (tNorm < activeSlashEnd) {
        // ─── PHASE 1: RAINBOW-STYLE SNAPPY FLASH-SLASH KNIFE CHOREOGRAPHY! ───
        const p = tNorm / activeSlashEnd;
        const nPlanes = roundPlanes.length;
        const prevDisplayed = displayedCuts;

        if (rd.cuts <= 3) {
          // Crisp, lightning-fast individual slashes with snappy easeOutCubic whip + flash streak!
          const u = p * nPlanes;
          const curIdx = Math.min(nPlanes - 1, Math.floor(u));
          const frac = u - Math.floor(u); // 0..1 within this slash
          const whip = 1 - Math.pow(1 - Math.min(1, frac * 1.45), 3); // snappy whip across fruit

          const revealed = Math.min(nPlanes, curIdx + (frac >= 0.24 ? 1 : 0));
          shaderUniforms.uPlaneCount.value = revealed;
          displayedCuts = Math.min(rd.cuts, revealed);

          const pl = roundPlanes[curIdx];
          const sweep = (whip - 0.5) * 6.2;
          const edgeLift = -0.16 + Math.abs(whip - 0.5) * 0.24;
          knives[0].visible = frac < 0.78;
          placeKnifeInPlane(knives[0], pl, worldCenter, sweep, edgeLift);
          knives[1].visible = false;
          knives[2].visible = false;

          knifeGhosts[0].visible = frac > 0.05 && frac < 0.72;
          placeKnifeInPlane(knifeGhosts[0], pl, worldCenter, sweep - 0.52, edgeLift + 0.03);
          knifeGhosts[1].visible = false;
          knifeGhosts[2].visible = false;
        } else {
          // High-speed multi-knife barrage (10..25,000 cuts) with snappy flash-slash whips!
          const easeP = rd.cuts > 30 ? Math.pow(p, 1.45) : p;
          const done = Math.min(rd.cuts, Math.max(0, Math.floor(easeP * rd.cuts + 0.05)));
          displayedCuts = done;

          const visSeams = Math.min(nPlanes, Math.floor(p * nPlanes) + 1);
          shaderUniforms.uPlaneCount.value = visSeams;

          for (let k = 0; k < 3; k++) {
            const kn = knives[k];
            const gh = knifeGhosts[k];
            kn.visible = true;
            const cyc = (p * Math.min(rd.cuts, 22) + k * 0.33);
            const frac = cyc - Math.floor(cyc);
            const whip = 1 - Math.pow(1 - Math.min(1, frac * 1.55), 3);
            const plIdx = Math.min(nPlanes - 1, (Math.floor(cyc) * 3 + k) % nPlanes);
            const pl = roundPlanes[plIdx];
            const sweep = (whip - 0.5) * 6.0;
            placeKnifeInPlane(kn, pl, worldCenter, sweep, -0.12);
            gh.visible = true;
            placeKnifeInPlane(gh, pl, worldCenter, sweep - 0.50, -0.08);
          }
        }

        if (intactMesh) {
          intactMesh.position.set(0, floatY, 0);
          intactMesh.rotation.set(0, 0, 0);
        }

        // Trigger RainbowASMR snappy air_slash audio + glowing blade flash streak on each cut!
        const stepMod = rd.cuts <= 10 ? 1 : Math.max(1, Math.floor(rd.cuts / 28));
        if (displayedCuts > prevDisplayed && displayedCuts > lastSoundCut && (displayedCuts % stepMod === 0 || displayedCuts === rd.cuts)) {
          lastSoundCut = displayedCuts;
          emitSparks(rd.cuts > 30 ? 9 : 6);
          const plIdx = Math.min(nPlanes - 1, Math.max(0, shaderUniforms.uPlaneCount.value - 1));
          const pl = roundPlanes[plIdx] || { normal: new THREE.Vector3(0.4, 0.8, 0), offset: 0 };
          const ang2D = Math.atan2(-pl.normal.x, pl.normal.y);
          slashFlashes.push({ ang: ang2D, off: pl.offset * 0.85, life: 0.16, maxLife: 0.16 });
          if (slashFlashes.length > 5) slashFlashes.shift();

          audio.push({
            type: 'air_slash',
            spd: Math.min(1, (displayedCuts / Math.max(1, rd.cuts)) * 0.65 + Math.min(0.35, rd.cuts / 60)),
            fin: displayedCuts >= rd.cuts,
            pan: (rng() - 0.5) * 0.9,
            intensity: 0.95,
            variant: rng(),
          });
        }
      } else if (tNorm < slashEnd) {
        // ─── BRIEF DRAMATIC 0.16s FREEZE-HOLD BEFORE FRUIT BURSTS APART! ───
        displayedCuts = rd.cuts;
        shaderUniforms.uPlaneCount.value = roundPlanes.length;
        knives.forEach((k) => { k.visible = false; });
        knifeGhosts.forEach((k) => { k.visible = false; });
      } else {
        // ─── PHASE 2: JUICY SPLAT SPLIT + DROP ONTO CUTTING BOARD! ───
        displayedCuts = rd.cuts;
        shaderUniforms.uPlaneCount.value = roundPlanes.length;
        if (!dropped) {
          triggerDrop();
          audio.push({ type: 'splat', intensity: 1.0, variant: rng() });
        }

        const sub = Math.min(effDt, 0.033);
        if (rd.mode === 'mesh') {
          for (const p of meshPieces) {
            p.vy -= 14.2 * sub;
            p.group.position.x += p.vx * sub;
            p.group.position.y += p.vy * sub;
            p.group.position.z += p.vz * sub;
            p.group.rotation.x += p.vrx * sub;
            p.group.rotation.y += p.vry * sub;
            p.group.rotation.z += p.vrz * sub;

            if (p.group.position.y < p.halfH) {
              p.group.position.y = p.halfH;
              if (Math.abs(p.vy) > 1.2) {
                p.vy = -p.vy * 0.26;
                if (p.bounces < 2) {
                  p.bounces++;
                  audio.push({ type: 'patter', intensity: 0.65, variant: rng() });
                }
              } else {
                p.vy = 0;
              }
              p.vx *= 0.82; p.vz *= 0.82;
              p.vrx *= 0.76; p.vry *= 0.76; p.vrz *= 0.76;
            }
            p.group.position.x = Math.max(-1.65, Math.min(1.65, p.group.position.x));
            p.group.position.z = Math.max(-0.92, Math.min(0.92, p.group.position.z));
          }
          // Pairwise non-overlapping push-apart so sliced halves/wedges NEVER clip into each other on the board!
          for (let i = 0; i < meshPieces.length; i++) {
            for (let j = i + 1; j < meshPieces.length; j++) {
              const a = meshPieces[i], b = meshPieces[j];
              const dx = b.group.position.x - a.group.position.x;
              const dz = b.group.position.z - a.group.position.z;
              const dist = Math.hypot(dx, dz);
              const minD = (a.radius + b.radius) * 0.78;
              if (dist < minD) {
                const nx = dist > 0.001 ? dx / dist : 1;
                const nz = dist > 0.001 ? dz / dist : 0;
                const push = (minD - dist) * 0.5;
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
            v.vy -= 15.2 * sub;
            v.x += v.vx * sub;
            v.y += v.vy * sub;
            v.z += v.vz * sub;

            const rPile = Math.hypot(v.x * 0.74, v.z * 0.94);
            const moundH = Math.max(0, 1.16 * (1 - rPile / 2.25)) * ((i % 17) / 17);
            const floorY = v.halfY + moundH;
            if (v.y < floorY) {
              v.y = floorY;
              v.vy = Math.abs(v.vy) > 0.8 ? -v.vy * 0.14 : 0;
              v.vx *= 0.74; v.vz *= 0.74;
              v.vrx *= 0.72; v.vry *= 0.72; v.vrz *= 0.72;
            }
            v.x = Math.max(-2.4, Math.min(2.4, v.x));
            v.z = Math.max(-1.28, Math.min(1.28, v.z));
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

      // Update glossy colored fruit juice splash droplets (velocity-stretched + splat onto board!)
      for (let i = 0; i < SPARK_MAX; i++) {
        const sp = sparks[i];
        if (sp.life > 0) {
          sp.life -= effDt;
          sp.vy -= 12.5 * effDt;
          sp.x += sp.vx * effDt;
          sp.y += sp.vy * effDt;
          sp.z += sp.vz * effDt;
          if (sp.y < 0.03) {
            sp.y = 0.03;
            sp.vx *= 0.25; sp.vy = 0; sp.vz *= 0.25;
            const sc = Math.max(0, sp.life * 2.1 * (sp.size || 1));
            dummy.position.set(sp.x, sp.y, sp.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(sc * 1.6, sc * 0.28, sc * 1.6); // flat wet juice splatter on board!
          } else {
            const sc = Math.max(0, sp.life * 2.0 * (sp.size || 1));
            const stretch = 1.0 + Math.min(1.6, Math.hypot(sp.vx, sp.vy, sp.vz) * 0.18);
            dummy.position.set(sp.x, sp.y, sp.z);
            dummy.rotation.set(0, 0, Math.atan2(sp.vy, sp.vx || 0.01));
            dummy.scale.set(sc * stretch, sc * 0.78, sc * 0.78);
          }
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, dummy.matrix);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;

      // Update 3D flying seeds / pit bouncing onto the cutting board!
      for (let i = 0; i < SEED_MAX; i++) {
        const s = seeds[i];
        if (s.active) {
          s.vy -= 14.2 * effDt;
          s.x += s.vx * effDt;
          s.y += s.vy * effDt;
          s.z += s.vz * effDt;
          s.rx += s.vrx * effDt;
          s.ry += s.vry * effDt;
          const floorY = 0.04 * s.scale;
          if (s.y < floorY) {
            s.y = floorY;
            s.vy = Math.abs(s.vy) > 0.9 ? -s.vy * 0.32 : 0;
            s.vx *= 0.74; s.vz *= 0.74;
            s.vrx *= 0.65; s.vry *= 0.65;
          }
          s.x = Math.max(-2.05, Math.min(2.05, s.x));
          s.z = Math.max(-1.12, Math.min(1.12, s.z));
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(s.rx, s.ry, s.rz);
          dummy.scale.set(s.scale, s.scale, s.scale);
        } else {
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        seedMesh.setMatrixAt(i, dummy.matrix);
      }
      seedMesh.instanceMatrix.needsUpdate = true;

      if (roundTime >= rd.dur) {
        if (roundIdx + 1 < ROUNDS.length) {
          setupRound(roundIdx + 1);
          audio.push({ type: 'air_whoosh', intensity: 0.9, variant: rng() });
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

      // RainbowASMR-style glowing steel flash-slash streaks across the floating 3D fruit!
      if (!dropped && slashFlashes.length > 0) {
        const cx = W * 0.5;
        const cy = H * 0.42;
        const R = Math.min(W, H) * 0.25;
        const sc = W / 720;
        for (let i = 0; i < slashFlashes.length; i++) {
          const fl = slashFlashes[i];
          const a = Math.max(0, Math.min(1, fl.life / fl.maxLife));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(fl.ang);
          const y = fl.off * R * 0.72;
          const g = ctx.createLinearGradient(-R * 1.95, y, R * 1.95, y);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(0.5, `rgba(235,248,255,${(a * 0.88).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(-R * 1.95, y - 14 * sc * a, R * 3.9, 28 * sc * a);
          ctx.restore();
        }
      }

      const rd = ROUNDS[roundIdx];
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 18;

      ctx.fillStyle = rd.cuts <= 3 ? '#bef264' : '#ffffff';
      ctx.font = '900 84px Inter, system-ui, sans-serif';
      ctx.fillText(`${rd.cuts.toLocaleString('tr-TR')} Kesim`, W / 2, 175);

      if (rd.cuts > 10 && !dropped) {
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
          label: `${objDef.name.replace(' (CC0 3D)', '')} · ${ROUNDS[roundIdx].cuts.toLocaleString('tr-TR')} kesim`,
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
        sparkGeo.dispose();
        sparkMat.dispose();
        seedGeo.dispose();
        seedMat.dispose();
      },
    };
  }

  window.TRD.machines['air-slicer-3d'] = {
    id: 'air-slicer-3d',
    name: '3D Havada Kesim (25.000 Kesim)',
    category: '3d-kesim-studyo',
    badge: '3D PRO',
    isCustom: true,
    uses3DObject: true,
    desc: 'Gerçek 3D meyveleri havada keser; ıslak iç doku, üçgen dilimler, sıçrayan meyve suyu ve çekirdeklerle tahtaya düşer!',
    defaults: { object3d: 'watermelon', soundPack: 'chop', questionText: '' },
    createSession,
  };
})();
