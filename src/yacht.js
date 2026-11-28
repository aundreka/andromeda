/* =========================================================
   3D YACHT VIEWER (three.js)
   Drag to rotate · scroll / pinch to zoom · keyboard arrows & +/-
   The yacht is modelled in code from basic shapes, so no 3D
   model file needs to be downloaded.
   ========================================================= */
export function mountYacht(wrap, { onEnter } = {}) {
  const find = id => wrap.querySelector(`#${id}`);
  const canvas = find('yachtCanvas');
  const loading = find('viewerLoading');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const dispose = [];
  const listen = (element, type, callback) => element.addEventListener(type, callback, { signal: events.signal });
  let started = false;
  let loadTimer;
  let hideTimer;
  let tour = null;

  function showFallback(err) {
    if (err) console.warn('3D viewer unavailable:', err);
    loading.classList.add('hidden');
    find('viewerFallback').classList.remove('hidden');
    wrap.classList.add('failed');
  }
  function webglOK() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch { return false; }
  }

  // Load three.js only when the viewer is about to be seen
  function boot() {
    if (started) return; started = true;
    if (!webglOK()) return showFallback('WebGL not supported');
    loadTimer = setTimeout(() => showFallback('Timed out loading three.js'), 20000);
    Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js'),
      import('three/addons/environments/RoomEnvironment.js')
    ]).then(([THREE, { OrbitControls }, { RoomEnvironment }]) => {
      clearTimeout(loadTimer);
      if (events.signal.aborted || wrap.classList.contains('failed')) return;
      try { start(THREE, OrbitControls, RoomEnvironment); }
      catch (e) { showFallback(e); }
    }).catch(e => {
      clearTimeout(loadTimer);
      if (!events.signal.aborted) showFallback(e);
    });
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); boot(); } }, { rootMargin: '400px' });
    io.observe(wrap);
    dispose.push(() => io.disconnect());
  } else boot();

  function start(THREE, OrbitControls, RoomEnvironment) {
    /* ---------- renderer, scene, camera ---------- */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    dispose.push(() => {
      renderer.setAnimationLoop(null);
      renderer.dispose();
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x6a5a6e, 90, 320);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    scene.environment = environment.texture;
    dispose.push(() => {
      environment.dispose();
      const resources = new Set();
      scene.traverse(object => {
        if (object.geometry) resources.add(object.geometry);
        if (!object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material.map) resources.add(material.map);
          resources.add(material);
        }
      });
      resources.forEach(resource => resource.dispose());
    });

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 1200);
    const HOME_POS = new THREE.Vector3(27, 10.5, 23);
    const HOME_TARGET = new THREE.Vector3(0, 2.4, 0);
    camera.position.copy(HOME_POS);

    /* ---------- sunset sky ---------- */
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(600, 40, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          top: { value: new THREE.Color('#0b1a3a') },
          mid: { value: new THREE.Color('#e9a05a') },
          low: { value: new THREE.Color('#1b2c4d') },
          sunDir: { value: new THREE.Vector3(-0.75, 0.12, -0.65).normalize() }
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `
          uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunDir; varying vec3 vP;
          void main(){
            float h = vP.y;
            vec3 c = h > 0.0 ? mix(mid, top, pow(smoothstep(0.0, 0.6, h), 0.65)) : mix(mid, low, smoothstep(0.0, 0.06, -h));
            float s = max(dot(normalize(vP), sunDir), 0.0);
            c += vec3(1.0, 0.75, 0.45) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.35);
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      })
    );
    scene.add(sky);

    /* ---------- lights ---------- */
    scene.add(new THREE.HemisphereLight(0xcfdcff, 0x1a2a44, 0.7));
    const sun = new THREE.DirectionalLight(0xffd3a3, 2.4);
    sun.position.set(-38, 22, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 120 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9fc3ff, 0.6);
    fill.position.set(30, 18, 25);
    scene.add(fill);

    /* ---------- ocean ---------- */
    const waterGeo = new THREE.PlaneGeometry(700, 700, 140, 140);
    waterGeo.rotateX(-Math.PI / 2);
    const basePos = waterGeo.attributes.position.array.slice();
    const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({
      color: 0x0f3b5f, roughness: 0.18, metalness: 0.25, flatShading: true
    }));
    water.receiveShadow = true;
    scene.add(water);
    const AMP = reduce ? 0.3 : 1;
    function waveHeight(x, z, t) {
      return AMP * (Math.sin(x * 0.09 + t * 1.1) * 0.32 + Math.cos(z * 0.12 + t * 0.85) * 0.26 + Math.sin((x + z) * 0.045 + t * 0.55) * 0.3);
    }
    function animateWater(t) {
      const a = waterGeo.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) a[i + 1] = waveHeight(basePos[i], basePos[i + 2], t);
      waterGeo.attributes.position.needsUpdate = true;
    }

    /* ---------- materials ---------- */
    const M = {
      hull: new THREE.MeshPhysicalMaterial({ color: 0xf6f3ec, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, vertexColors: true }),
      white: new THREE.MeshPhysicalMaterial({ color: 0xf8f6f1, roughness: 0.3, clearcoat: 0.6 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1426, roughness: 0.05, metalness: 0.6, clearcoat: 1 }),
      teak: new THREE.MeshStandardMaterial({ color: 0xa87a4a, roughness: 0.75 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xc9a54c, roughness: 0.25, metalness: 0.9 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 0.2, metalness: 1 }),
      navy: new THREE.MeshStandardMaterial({ color: 0x14213d, roughness: 0.4 }),
      cushion: new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.9 }),
      pool: new THREE.MeshPhysicalMaterial({ color: 0x38c5d6, roughness: 0.05, transmission: 0.2, clearcoat: 1 }),
      darkGrey: new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.5, metalness: 0.4 })
    };

    const yacht = new THREE.Group();
    scene.add(yacht);
    const add = (geo, mat, x = 0, y = 0, z = 0, parent = yacht) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      parent.add(m); return m;
    };

    /* ---------- hull (lofted cross-sections) ---------- */
    const L = 25, W = 5.4, HALF = L / 2;
    const halfWidth = t => {           // t: 0 = stern, 1 = bow
      if (t < 0.58) return (W / 2) * (0.9 + 0.1 * Math.sin((t / 0.58) * Math.PI / 2));
      const u = (t - 0.58) / 0.42;
      return (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(u, 1.9)), 0.72);
    };
    const deckY = t => 1.55 + 0.75 * Math.pow(t, 2.6);
    const keelY = t => (t > 0.72 ? -1.05 + Math.pow((t - 0.72) / 0.28, 1.6) * 2.1 : -1.05);
    const xAt = t => -HALF + t * L;

    const N = 72, K = 14;
    const pos = [], col = [], idx = [];
    const cNavy = new THREE.Color(0x14213d), cWhite = new THREE.Color(0xffffff), cGold = new THREE.Color(0xc9a54c);
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = halfWidth(t), dy = deckY(t), ky = keelY(t), x = xAt(t);
      for (let k = 0; k <= K; k++) {
        const a = (k / K) * Math.PI;
        const s = Math.sin(a);
        const px = x, py = dy - (dy - ky) * Math.pow(s, 0.55), pz = -Math.cos(a) * w * (0.55 + 0.45 * Math.pow(1 - s, 0.35));
        pos.push(px, py, pz);
        const c = py < 0.35 ? cNavy : (py < 0.55 ? cGold : cWhite);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) {
      const a = i * (K + 1) + k, b = a + K + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    // transom (flat stern)
    const centre = pos.length / 3;
    pos.push(xAt(0), (deckY(0) + keelY(0)) / 2, 0); col.push(1, 1, 1);
    for (let k = 0; k < K; k++) idx.push(centre, k + 1, k);
    const hullGeo = new THREE.BufferGeometry();
    hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    hullGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    hullGeo.setIndex(idx);
    hullGeo.computeVertexNormals();
    const hull = add(hullGeo, M.hull);
    hull.material.side = THREE.DoubleSide;

    // teak deck following the sheer line
    const dPos = [], dIdx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = halfWidth(t) * 0.97;
      dPos.push(xAt(t), deckY(t) + 0.01, -w, xAt(t), deckY(t) + 0.01, w);
      if (i < N) { const a = i * 2; dIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
    deckGeo.setIndex(dIdx); deckGeo.computeVertexNormals();
    const deck = add(deckGeo, M.teak); deck.material.side = THREE.DoubleSide;

    // gold accent lines + deck rails
    const sideCurve = (side, yOff, inset, t0 = 0.02, t1 = 0.985) => {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const t = t0 + (t1 - t0) * (i / 40); pts.push(new THREE.Vector3(xAt(t), deckY(t) + yOff, side * halfWidth(t) * inset)); }
      return new THREE.CatmullRomCurve3(pts);
    };
    [-1, 1].forEach(side => {
      add(new THREE.TubeGeometry(sideCurve(side, -0.32, 1.005), 120, 0.045, 6), M.gold);
      add(new THREE.TubeGeometry(sideCurve(side, 0.85, 0.93, 0.08, 0.96), 120, 0.035, 6), M.steel);
    });
    // rail stanchions (instanced)
    const stCount = 2 * 22, stGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6);
    const stanchions = new THREE.InstancedMesh(stGeo, M.steel, stCount);
    const tmp = new THREE.Object3D(); let si = 0;
    [-1, 1].forEach(side => { for (let i = 0; i < 22; i++) {
      const t = 0.08 + (0.88 * i) / 21;
      tmp.position.set(xAt(t), deckY(t) + 0.43, side * halfWidth(t) * 0.93); tmp.updateMatrix();
      stanchions.setMatrixAt(si++, tmp.matrix);
    }});
    stanchions.castShadow = true; yacht.add(stanchions);

    // portholes along the hull (guest cabins)
    const portGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16); portGeo.rotateX(Math.PI / 2);
    [-1, 1].forEach(side => { for (let i = 0; i < 9; i++) {
      const t = 0.22 + i * 0.055, x = xAt(t), y = 0.95, w = halfWidth(t);
      const ring = add(portGeo, M.steel, x, y, side * (w * 0.985 + 0.01));
      ring.scale.set(1.25, 1.25, 0.6);
      add(portGeo, M.glass, x, y, side * (w * 0.985 + 0.03));
    }});

    /* ---------- superstructure ---------- */
    function levelShape(x0, x1, hw, taper) {
      const s = new THREE.Shape();
      s.moveTo(x0, -hw);
      s.lineTo(x1 - taper, -hw);
      s.quadraticCurveTo(x1, -hw * 0.75, x1, 0);
      s.quadraticCurveTo(x1, hw * 0.75, x1 - taper, hw);
      s.lineTo(x0, hw);
      s.quadraticCurveTo(x0 - 0.15, 0, x0, -hw);
      return s;
    }
    function level(x0, x1, hw, y, h, taper, mat) {
      const g = new THREE.ExtrudeGeometry(levelShape(x0, x1, hw, taper), { depth: h, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 18 });
      g.rotateX(-Math.PI / 2);
      return add(g, mat, 0, y, 0);
    }
    // main salon
    level(-7.2, 3.6, 2.2, 1.85, 1.45, 2.6, M.white);
    level(-6.8, 3.25, 2.24, 2.2, 0.72, 2.4, M.glass);
    // upper deck / sky lounge
    level(-5.6, 2.3, 1.95, 3.36, 1.25, 2.3, M.white);
    level(-5.2, 2.0, 1.99, 3.62, 0.6, 2.1, M.glass);
    // bridge
    level(-3.4, 1.4, 1.62, 4.67, 1.05, 1.7, M.white);
    level(-3.1, 1.15, 1.66, 4.88, 0.5, 1.5, M.glass);
    // hardtop roof with overhang
    level(-4.6, 1.7, 1.8, 5.78, 0.14, 1.8, M.white);
    // aft deck overhangs (shade over the stern lounges)
    level(-9.0, -5.5, 2.1, 3.3, 0.12, 0.1, M.white);

    // radar arch + rotating radar
    const archMat = M.white;
    add(new THREE.BoxGeometry(0.35, 1.1, 0.18), archMat, -2.6, 6.4, -1.2).rotation.z = 0.25;
    add(new THREE.BoxGeometry(0.35, 1.1, 0.18), archMat, -2.6, 6.4, 1.2).rotation.z = 0.25;
    add(new THREE.BoxGeometry(0.5, 0.18, 2.7), archMat, -2.75, 6.95, 0);
    const radar = new THREE.Group(); radar.position.set(-2.6, 7.12, 0); yacht.add(radar);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8), M.darkGrey, 0, 0, 0, radar);
    add(new THREE.BoxGeometry(0.12, 0.1, 1.6), M.darkGrey, 0, 0.12, 0, radar);
    add(new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.white, -2.9, 6.98, 0.75);
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), M.steel, -2.9, 7.6, -0.8);
    // gold brand stripe on the arch
    add(new THREE.BoxGeometry(0.52, 0.05, 2.72), M.gold, -2.75, 7.05, 0);

    // bow lounge: sunpads + plunge pool
    add(new THREE.BoxGeometry(2.4, 0.22, 2.6), M.cushion, 5.6, deckY(0.71) + 0.12, 0);
    const poolX = 7.9, poolY = deckY((poolX + HALF) / L);
    add(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 32), M.white, poolX, poolY + 0.17, 0);
    add(new THREE.CylinderGeometry(0.8, 0.8, 0.05, 32), M.pool, poolX, poolY + 0.33, 0);
    // sun deck loungers on the upper deck roof
    for (let i = -1; i <= 1; i += 2) {
      const l = add(new THREE.BoxGeometry(1.5, 0.14, 0.6), M.cushion, 0.4, 4.7, i * 1.05);
      l.rotation.z = 0.06;
    }
    // aft deck: sofa + table
    add(new THREE.BoxGeometry(0.7, 0.45, 3.2), M.cushion, -8.6, 1.85, 0);
    add(new THREE.BoxGeometry(1.2, 0.08, 1.6), M.teak, -7.7, 2.05, 0);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), M.steel, -7.7, 1.8, 0);
    // swim platform
    add(new THREE.BoxGeometry(1.0, 0.14, 4.4), M.teak, -HALF - 0.45, 0.65, 0);
    // flagpole + PH-inspired gold pennant
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), M.steel, -HALF + 0.3, deckY(0) + 0.7, 0);
    const flag = add(new THREE.PlaneGeometry(0.8, 0.45, 8, 2), new THREE.MeshStandardMaterial({ color: 0xc9a54c, side: THREE.DoubleSide, roughness: 0.6 }), -HALF - 0.12, deckY(0) + 1.2, 0);
    const flagBase = flag.geometry.attributes.position.array.slice();

    // hull name plate on both bow sides
    function namePlate(side) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const g = c.getContext('2d');
      g.fillStyle = '#c9a54c'; g.font = '600 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ANDROMEDA', 256, 52);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const t = 0.78, x = xAt(t);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      plate.position.set(x, deckY(t) - 0.65, side * (halfWidth(t) + 0.04));
      plate.rotation.y = side > 0 ? -0.18 : Math.PI + 0.18;
      if (side < 0) plate.scale.x = 1;
      yacht.add(plate);
    }
    namePlate(1); namePlate(-1);

    /* ---------- controls ---------- */
    const controls = new OrbitControls(camera, canvas);
    dispose.push(() => controls.dispose());
    controls.target.copy(HOME_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 9;
    controls.maxDistance = 75;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;   // stay above the water
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.9;
    controls.autoRotate = !reduce;
    controls.autoRotateSpeed = 0.7;
    controls.update();

    const hint = find('viewerHint');
    const autoBtn = find('vAuto');
    function setAuto(on) {
      controls.autoRotate = on;
      autoBtn.setAttribute('aria-pressed', on);
      autoBtn.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
      autoBtn.title = on ? 'Pause auto-rotate' : 'Start auto-rotate';
      autoBtn.setAttribute('aria-label', autoBtn.title);
    }
    setAuto(controls.autoRotate);
    let interacted = false;
    controls.addEventListener('start', () => {
      wrap.classList.add('grabbing');
      if (!interacted) { interacted = true; hint.classList.add('gone'); }
      if (controls.autoRotate) setAuto(false);
      camAnim = null; zoomGoal = null;
      controls.minDistance = 9;
    });
    controls.addEventListener('end', () => wrap.classList.remove('grabbing'));

    // smooth zoom / reset helpers
    let zoomGoal = null, camAnim = null;
    function zoomBy(f) {
      const d = camera.position.distanceTo(controls.target);
      zoomGoal = THREE.MathUtils.clamp(d * f, controls.minDistance, controls.maxDistance);
    }
    function flyTo(to, toT, duration, done) {
      camAnim = { from: camera.position.clone(), fromT: controls.target.clone(), to, toT, duration, done, t: 0 };
      zoomGoal = null;
    }
    const resetView = (duration = 1.1) => flyTo(HOME_POS, HOME_TARGET, duration, () => { controls.minDistance = 9; });
    listen(find('vZoomIn'), 'click', () => zoomBy(0.72));
    listen(find('vZoomOut'), 'click', () => zoomBy(1.38));
    listen(find('vReset'), 'click', () => resetView());
    listen(autoBtn, 'click', () => setAuto(!controls.autoRotate));
    const labelsBtn = find('vLabels');
    listen(labelsBtn, 'click', () => {
      const on = labelsBtn.getAttribute('aria-pressed') !== 'true';
      labelsBtn.setAttribute('aria-pressed', on);
      wrap.classList.toggle('no-labels', !on);
    });
    listen(find('vFull'), 'click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {});
    });
    // keyboard: arrows rotate, +/- zoom, 0 resets
    listen(canvas, 'keydown', e => {
      const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      let used = true;
      if (e.key === 'ArrowLeft') sph.theta -= 0.15;
      else if (e.key === 'ArrowRight') sph.theta += 0.15;
      else if (e.key === 'ArrowUp') sph.phi = Math.max(controls.minPolarAngle, sph.phi - 0.1);
      else if (e.key === 'ArrowDown') sph.phi = Math.min(controls.maxPolarAngle, sph.phi + 0.1);
      else if (e.key === '+' || e.key === '=') { zoomBy(0.8); used = 'zoom'; }
      else if (e.key === '-' || e.key === '_') { zoomBy(1.25); used = 'zoom'; }
      else if (e.key === '0' || e.key === 'Home') { resetView(); used = 'zoom'; }
      else used = false;
      if (!used) return;
      e.preventDefault();
      if (used === true) { camera.position.copy(new THREE.Vector3().setFromSpherical(sph).add(controls.target)); setAuto(false); }
      if (!interacted) { interacted = true; hint.classList.add('gone'); }
    });

    /* ---------- hotspot labels ---------- */
    // Each marker opens the walkthrough of that area. Markers on the hull sides are mirrored to port.
    const HOTSPOTS = [
      { area: 'bridge', name: 'Bridge', p: [0.6, 5.3, 0] },
      { area: 'pool', name: 'Pool & sun deck', p: [7.9, 2.8, 0] },
      { area: 'lounge', name: 'Sky lounge', p: [-3.9, 4.0, 2.0] },
      { area: 'spa', name: 'Spa', p: [0.3, 4.0, 2.0] },
      { area: 'dining', name: 'Dining room', p: [-5.6, 2.6, 2.25] },
      { area: 'balcony', name: 'Balcony cabin', p: [-2.2, 2.6, 2.25] },
      { area: 'suite', name: 'Royal Suite', p: [1.3, 2.6, 2.25] },
      { area: 'interior', name: 'Interior cabin', p: [-5.2, 0.95, 2.6] },
      { area: 'ocean', name: 'Ocean View cabin', p: [-0.6, 0.95, 2.75] }
    ].flatMap(h => h.p[2] ? [h, { ...h, p: [h.p[0], h.p[1], -h.p[2]] }] : [h]);
    // One callout per area: a pin on the model, a label parked at the side of the frame, and a line joining them.
    const labelBox = find('viewerLabels');
    const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lines.setAttribute('class', 'viewer-lines');
    labelBox.appendChild(lines);
    const button = (className, html, name) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = -1;
      el.className = `hotspot walk-spot ${className}`;
      el.innerHTML = html;
      el.setAttribute('aria-label', `Step inside the ${name}`);
      labelBox.appendChild(el);
      return el;
    };
    HOTSPOTS.forEach(h => { h.v = new THREE.Vector3(...h.p); });
    const CALLOUTS = [...new Set(HOTSPOTS.map(h => h.area))].map(area => {
      const spots = HOTSPOTS.filter(h => h.area === area);
      const callout = { area, spots, spot: null, width: 0 };
      callout.pin = button('pin', '<span class="dot"></span>', spots[0].name);
      callout.label = button('callout', '<span class="txt"></span>', spots[0].name);
      callout.label.firstChild.textContent = spots[0].name;
      callout.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      lines.appendChild(callout.line);
      [callout.pin, callout.label].forEach(el => listen(el, 'click', () => enter(area, callout.spot)));
      return callout;
    });

    // Fly the camera at a marker, fade out, then hand over to the room walkthrough.
    let diving = false;
    function enter(area, from) {
      if (diving) return true;
      const options = from ? [from] : HOTSPOTS.filter(h => h.area === area);
      if (!options.length) return false;
      if (reduce) { onEnter?.(area); return true; }
      const world = h => h.v.clone().applyMatrix4(yacht.matrixWorld);
      const spot = options.reduce((best, h) => world(h).distanceTo(camera.position) < world(best).distanceTo(camera.position) ? h : best);
      const target = world(spot);
      const away = camera.position.clone().sub(target).normalize().add(new THREE.Vector3(0, 0.3, Math.sign(spot.p[2]) * 0.9)).normalize();
      diving = true;
      controls.enabled = false;
      controls.minDistance = 2;
      setAuto(false);
      if (!interacted) { interacted = true; hint.classList.add('gone'); }
      wrap.classList.add('diving');
      flyTo(target.clone().addScaledVector(away, 4.2), target, 1.05, () => onEnter?.(area));
      return true;
    }
    function surface() {
      diving = false;
      controls.enabled = true;
      wrap.classList.remove('diving');
      resetView(1.5);
    }
    tour = { enter, surface };
    const ray = new THREE.Raycaster();
    const occluders = [];
    yacht.traverse(o => { if (o.isMesh && !o.isInstancedMesh) occluders.push(o); });
    let frame = 0;
    // Spread a column of labels so none overlap, keeping each as close to its pin as it can.
    function stack(items, top, bottom, gap) {
      items.sort((a, b) => a.sy - b.sy);
      items.forEach((item, i) => { item.ly = Math.max(item.sy, i ? items[i - 1].ly + gap : top); });
      for (let i = items.length - 1; i >= 0; i--) {
        items[i].ly = Math.min(items[i].ly, i === items.length - 1 ? bottom : items[i + 1].ly - gap);
      }
    }
    function updateLabels(w, h) {
      const check = frame % 6 === 0;
      const narrow = w < 600;
      const shown = [];
      CALLOUTS.forEach(c => {
        let best = null;
        c.spots.forEach(s => {
          const world = s.v.clone().applyMatrix4(yacht.matrixWorld);
          const ndc = world.clone().project(camera);
          s.inView = ndc.z < 1 && Math.abs(ndc.x) < 0.98 && Math.abs(ndc.y) < 0.98;
          s.distance = world.distanceTo(camera.position);
          if (check && s.inView) {
            const dir = world.clone().sub(camera.position).normalize();
            ray.set(camera.position, dir); ray.far = s.distance - 0.35;
            s.hidden = ray.intersectObjects(occluders, false).length > 0;
          }
          s.sx = (ndc.x * 0.5 + 0.5) * w; s.sy = (-ndc.y * 0.5 + 0.5) * h;
          if (s.inView && !s.hidden && (!best || s.distance < best.distance)) best = s;
        });
        c.spot = best;
        const off = !best;
        c.pin.classList.toggle('off', off);
        c.label.classList.toggle('off', off);
        c.line.style.opacity = off ? 0 : '';
        if (best) { c.sx = best.sx; c.sy = best.sy; shown.push(c); }
      });
      // left half of the pins label to the left edge, the rest to the right
      shown.sort((a, b) => a.sx - b.sx);
      const split = Math.ceil(shown.length / 2);
      const pad = narrow ? 8 : 20;
      const right = w - (narrow ? 8 : 84);
      const gap = narrow ? 30 : 38;
      const bottom = h - (narrow ? 120 : 40);
      [shown.slice(0, split), shown.slice(split)].forEach((column, side) => {
        stack(column, narrow ? 24 : 40, bottom, gap);
        column.forEach(c => {
          if (!c.width) c.width = c.label.firstChild.offsetWidth;
          const x = side ? right : pad;
          c.label.classList.toggle('right', !!side);
          c.label.style.transform = `translate(${x}px, ${c.ly}px)`;
          c.pin.style.transform = `translate(${c.sx}px, ${c.sy}px)`;
          c.line.setAttribute('x1', side ? x - c.width : x + c.width);
          c.line.setAttribute('y1', c.ly);
          c.line.setAttribute('x2', c.sx);
          c.line.setAttribute('y2', c.sy);
        });
      });
    }

    /* ---------- resize & visibility ---------- */
    let W_ = 0, H_ = 0;
    function resize() {
      const r = wrap.getBoundingClientRect();
      W_ = Math.max(1, r.width); H_ = Math.max(1, r.height);
      renderer.setSize(W_, H_, false);
      camera.aspect = W_ / H_;
      camera.fov = W_ < 600 ? 50 : 38;
      camera.updateProjectionMatrix();
      CALLOUTS.forEach(c => { c.width = 0; });
    }
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(wrap);
    dispose.push(() => sizeObserver.disconnect());
    resize();
    let onScreen = true;
    if ('IntersectionObserver' in window) {
      const visibilityObserver = new IntersectionObserver(es => { onScreen = es[0].isIntersecting; });
      visibilityObserver.observe(wrap);
      dispose.push(() => visibilityObserver.disconnect());
    }

    /* ---------- loop ---------- */
    const clock = new THREE.Clock();
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let first = true;
    renderer.setAnimationLoop(() => {
      if (!first && (!onScreen || document.hidden || wrap.offsetParent === null)) { clock.getDelta(); return; }
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      animateWater(t);
      // yacht rides the swell
      yacht.position.y = waveHeight(0, 0, t) * 0.45 - 0.05;
      yacht.rotation.z = Math.sin(t * 0.8) * 0.018 * AMP;
      yacht.rotation.x = Math.cos(t * 0.65) * 0.025 * AMP;
      radar.rotation.y += dt * 2.2;
      const fa = flag.geometry.attributes.position.array;
      for (let i = 0; i < fa.length; i += 3) fa[i + 2] = flagBase[i + 2] + Math.sin(t * 6 + flagBase[i] * 6) * 0.06 * (flagBase[i] + 0.4);
      flag.geometry.attributes.position.needsUpdate = true;

      if (camAnim) {
        camAnim.t = Math.min(1, camAnim.t + dt / camAnim.duration);
        const k = ease(camAnim.t);
        camera.position.lerpVectors(camAnim.from, camAnim.to, k);
        controls.target.lerpVectors(camAnim.fromT, camAnim.toT, k);
        if (camAnim.t >= 1) {
          const { done } = camAnim;
          camAnim = null;
          done?.();
        }
      } else if (zoomGoal !== null) {
        const off = camera.position.clone().sub(controls.target);
        const d = off.length(), nd = d + (zoomGoal - d) * 0.14;
        camera.position.copy(controls.target).add(off.setLength(nd));
        if (Math.abs(zoomGoal - nd) < 0.05) zoomGoal = null;
      }
      controls.update();
      renderer.render(scene, camera);
      updateLabels(W_, H_);
      frame++;
      if (first) {
        first = false;
        loading.classList.add('done');
        hideTimer = setTimeout(() => loading.classList.add('hidden'), 600);
        wrap.dataset.ready = 'true';
      }
    });
  }

  return {
    // false means the model isn't ready, so the caller should open the room directly
    enter: area => tour ? tour.enter(area) : false,
    surface: () => tour?.surface(),
    dispose() {
      events.abort();
      clearTimeout(loadTimer);
      clearTimeout(hideTimer);
      dispose.reverse().forEach(cleanup => cleanup());
    }
  };
}
