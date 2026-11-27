import { AREAS, getArea } from './tourAreas.js'

const EYE = 1.6
const T = 0.1 // wall thickness

/* First-person walkthrough of the yacht's interiors (three.js).
   Rooms are modelled in code from basic shapes, like the exterior in yacht.js. */
export function mountWalkthrough(wrap, { onView }) {
  const find = name => wrap.querySelector(`[data-walk="${name}"]`)
  const canvas = find('canvas')
  const loading = find('loading')
  const labels = find('labels')
  const hint = find('hint')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const events = new AbortController()
  const listen = (element, type, callback) => element.addEventListener(type, callback, { signal: events.signal })
  const dispose = []
  const timers = []
  let started = false
  let engine = null
  let pendingArea = AREAS[0].id

  function showFallback(err) {
    if (err) console.warn('3D walkthrough unavailable:', err)
    loading.classList.add('hidden')
    find('fallback').classList.remove('hidden')
    wrap.classList.add('failed')
  }
  function webglOK() {
    try {
      const test = document.createElement('canvas')
      return !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')))
    } catch {
      return false
    }
  }
  function boot() {
    if (started) return
    started = true
    if (!webglOK()) return showFallback('WebGL not supported')
    const loadTimer = setTimeout(() => showFallback('Timed out loading three.js'), 20000)
    timers.push(loadTimer)
    Promise.all([import('three'), import('three/addons/environments/RoomEnvironment.js')]).then(([THREE, { RoomEnvironment }]) => {
      clearTimeout(loadTimer)
      if (events.signal.aborted || wrap.classList.contains('failed')) return
      try {
        engine = start(THREE, RoomEnvironment)
      } catch (e) {
        showFallback(e)
      }
    }).catch(e => {
      clearTimeout(loadTimer)
      if (!events.signal.aborted) showFallback(e)
    })
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        io.disconnect()
        boot()
      }
    }, { rootMargin: '300px' })
    io.observe(wrap)
    dispose.push(() => io.disconnect())
  } else boot()

  function start(THREE, RoomEnvironment) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0xd5e6ee, 120, 700)
    const pmrem = new THREE.PMREMGenerator(renderer)
    const studio = new RoomEnvironment()
    const environment = pmrem.fromScene(studio, 0.04)
    studio.dispose()
    pmrem.dispose()
    scene.environment = environment.texture

    const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.05, 1500)
    camera.rotation.order = 'YXZ'

    /* ---------- materials ---------- */
    const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
    const glow = (color, intensity = 1.6) => std(color, 0.4, { emissive: color, emissiveIntensity: intensity })
    // Surface patterns are painted onto small canvases, so nothing has to be downloaded.
    const textures = []
    let seed = 11
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const paint = (draw, size = 512) => {
      const sheet = document.createElement('canvas')
      sheet.width = sheet.height = size
      draw(sheet.getContext('2d'), size)
      const texture = new THREE.CanvasTexture(sheet)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.anisotropy = 8
      textures.push(texture)
      return texture
    }
    const shade = ([r, g, b], k) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`
    const marbleMap = paint((c, s) => {
      c.fillStyle = '#f4f0e9'
      c.fillRect(0, 0, s, s)
      for (let i = 0; i < 16; i++) {
        c.strokeStyle = `rgba(${Math.round(118 + random() * 40)},${Math.round(110 + random() * 30)},${Math.round(98 + random() * 30)},${(0.08 + random() * 0.2).toFixed(2)})`
        c.lineWidth = 1 + random() * 3
        c.beginPath()
        let x = random() * s
        let y = 0
        c.moveTo(x, y)
        while (y < s) {
          x += (random() - 0.5) * 90
          y += 20 + random() * 50
          c.lineTo(x, y)
        }
        c.stroke()
      }
      c.strokeStyle = '#c9a54c'
      c.lineWidth = 5
      c.strokeRect(0, 0, s, s)
    })
    const parquetMap = paint((c, s) => {
      const rows = 8
      const height = s / rows
      for (let row = 0; row < rows; row++) {
        const tones = [0.82 + random() * 0.3, 0.82 + random() * 0.3]
        for (let k = -1; k < 3; k++) {
          const x = k * s / 2 - (row % 2) * s / 4
          c.fillStyle = shade([126, 86, 52], tones[(k + 2) % 2])
          c.fillRect(x, row * height, s / 2, height)
          c.strokeStyle = 'rgba(40,24,12,.55)'
          c.lineWidth = 2
          c.strokeRect(x, row * height, s / 2, height)
        }
      }
    })
    const deckMap = paint((c, s) => {
      const planks = 8
      for (let i = 0; i < planks; i++) {
        c.fillStyle = shade([178, 136, 88], 0.9 + random() * 0.2)
        c.fillRect(i * s / planks, 0, s / planks, s)
        c.fillStyle = '#3a2a1c'
        c.fillRect(i * s / planks - 1.5, 0, 3, s)
      }
    })
    const carpetMap = paint((c, s) => {
      c.fillStyle = '#1c4741'
      c.fillRect(0, 0, s, s)
      c.strokeStyle = 'rgba(201,165,76,.24)'
      c.lineWidth = 2
      const gap = s / 8
      for (let i = -8; i <= 8; i++) {
        c.beginPath()
        c.moveTo(i * gap, 0)
        c.lineTo(i * gap + s, s)
        c.moveTo(i * gap + s, 0)
        c.lineTo(i * gap, s)
        c.stroke()
      }
    })
    const artMap = paint((c, s) => {
      const wash = c.createLinearGradient(0, 0, 0, s)
      wash.addColorStop(0, '#f1e3c8')
      wash.addColorStop(0.5, '#7fb1a6')
      wash.addColorStop(1, '#143f4c')
      c.fillStyle = wash
      c.fillRect(0, 0, s, s)
      for (let i = 0; i < 10; i++) {
        c.strokeStyle = i % 2 ? 'rgba(201,165,76,.6)' : 'rgba(255,255,255,.4)'
        c.lineWidth = 1 + random() * 4
        c.beginPath()
        c.arc(random() * s, s * (0.6 + random() * 0.8), s * (0.3 + random() * 0.5), Math.PI * 1.1, Math.PI * 1.9)
        c.stroke()
      }
    }, 256)
    const M = {
      wall: std(0xf1ece2, 0.9), panel: std(0xe3dac8, 0.7), ceiling: std(0xfaf8f3, 0.95), white: std(0xf8f6f1, 0.45),
      marble: std(0xffffff, 0.16, { map: marbleMap }), marbleDark: std(0x23282c, 0.15), tile: std(0x0e7c8c, 0.3),
      teak: std(0xa87a4a, 0.7), wood: std(0x5b3d27, 0.5), walnut: std(0x3b2618, 0.4), navy: std(0x14213d, 0.9),
      deck: std(0xffffff, 0.7, { map: deckMap }), parquet: std(0xffffff, 0.32, { map: parquetMap }), carpet: std(0xffffff, 1, { map: carpetMap }),
      linen: std(0xe8e2d6, 0.95), cushion: std(0xece6da, 0.9), cream: std(0xefe6d6, 0.5), sage: std(0x7d9a8c, 0.95), sand: std(0xcbb894, 0.95),
      velvet: std(0x1d4f4a, 1), blush: std(0xe7b8b0, 0.9), bottle: std(0x16382b, 0.2),
      brass: std(0xc9a54c, 0.25, { metalness: 0.9 }), steel: std(0xdfe5ec, 0.2, { metalness: 1 }), mirror: std(0xd4dbe0, 0.04, { metalness: 1 }),
      dark: std(0x2a3038, 0.5, { metalness: 0.3 }), piano: std(0x0c0c0e, 0.08, { metalness: 0.2 }), tv: std(0x0b0d10, 0.08, { metalness: 0.5 }),
      leaf: std(0x3f7a52, 0.9, { flatShading: true }), art: std(0xffffff, 0.6, { map: artMap }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe6ee, roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
      water: new THREE.MeshPhysicalMaterial({ color: 0x38c5d6, roughness: 0.08, transparent: true, opacity: 0.85, clearcoat: 1 }),
      warm: glow(0xffd9a0), screen: glow(0x4fd1c5, 1.2), strip: glow(0xffe7c2, 2.2),
      marker: new THREE.MeshBasicMaterial({ color: 0xd0e6db, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
    }
    const seeThrough = new Set([M.glass, M.water, M.marker])

    /* ---------- sky, sea, light (shared by every area) ---------- */
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#3f86c2') }, horizon: { value: new THREE.Color('#dcebf1') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; varying vec3 vP;
        void main(){
          gl_FragColor = vec4(mix(horizon, top, pow(smoothstep(0.0, 0.7, max(vP.y, 0.0)), 0.6)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), std(0x1f6f8b, 0.25, { metalness: 0.2 }))
    sea.rotation.x = -Math.PI / 2
    sea.position.y = -9
    scene.add(sky, sea)
    const islandGeo = new THREE.IcosahedronGeometry(1, 1)
    const islandMat = std(0x5f8f72, 1, { flatShading: true })
    ;[[-180, -420, 60, 26], [90, -520, 95, 34], [260, -380, 45, 18], [-360, -300, 70, 22]].forEach(([x, z, size, height]) => {
      const island = new THREE.Mesh(islandGeo, islandMat)
      island.position.set(x, -9, z)
      island.scale.set(size, height, size * 0.7)
      scene.add(island)
    })
    scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x8a7a66, 0.9))
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6)
    sun.position.set(-7, 10, -13)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 })
    sun.shadow.bias = -0.0006
    scene.add(sun)

    /* ---------- building kit: `g` is the group being filled; y is always the base of a part ---------- */
    let g = null
    let shadows = true
    const mesh = (geometry, material, x, y, z) => {
      const m = new THREE.Mesh(geometry, material)
      m.position.set(x, y, z)
      m.castShadow = shadows && !seeThrough.has(material)
      m.receiveShadow = true
      g.add(m)
      return m
    }
    const box = (w, h, d, material, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z)
    const cone = (top, bottom, h, material, x = 0, y = 0, z = 0, segments = 20) => mesh(new THREE.CylinderGeometry(top, bottom, h, segments), material, x, y + h / 2, z)
    const cyl = (r, h, material, x = 0, y = 0, z = 0, segments = 28) => cone(r, r, h, material, x, y, z, segments)
    const ball = (r, material, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), material, x, y, z)
    const hoop = (r, tube, material, x, y, z) => {
      const ring = mesh(new THREE.TorusGeometry(r, tube, 8, 40), material, x, y, z)
      ring.rotation.x = Math.PI / 2
      return ring
    }
    // Small decorative parts skip the shadow pass.
    const small = build => {
      shadows = false
      build()
      shadows = true
    }
    const lamp = (x, y, z, intensity = 7, color = 0xffd9a8) => {
      const light = new THREE.PointLight(color, intensity, 9, 2)
      light.position.set(x, y, z)
      g.add(light)
    }
    // Places a piece of furniture: its local +z is the side people face it from.
    const place = (x, z, turn, build) => {
      const parent = g
      g = new THREE.Group()
      g.position.set(x, 0, z)
      g.rotation.y = turn
      parent.add(g)
      build()
      g = parent
    }

    function shell({ w, d, h, floor, tile = 1.5, wall = M.wall, ceiling = true, N, S, W, E }) {
      const slab = box(w, T, d, floor, 0, -T, 0)
      const uv = slab.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile)
      if (ceiling) {
        box(w, T, d, M.ceiling, 0, h, 0)
        // dropped ceiling panel with a lit edge and downlights
        const tw = w - 1.1
        const td = d - 1.1
        box(tw, 0.05, td, M.ceiling, 0, h - 0.05, 0)
        small(() => {
          ;[-1, 1].forEach(side => {
            box(tw + 0.1, 0.02, 0.05, M.strip, 0, h - 0.03, side * (td / 2 + 0.03))
            box(0.05, 0.02, td + 0.1, M.strip, side * (tw / 2 + 0.03), h - 0.03, 0)
          })
          const nx = Math.max(1, Math.round(tw / 1.7))
          const nz = Math.max(1, Math.round(td / 1.7))
          for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
            cyl(0.05, 0.012, M.strip, -tw / 2 + tw * (i + 0.5) / nx, h - 0.062, -td / 2 + td * (k + 0.5) / nz, 12)
          }
        })
      }
      const segment = (side, a, b, y0, y1, material) => {
        if (b - a < 0.02 || y1 - y0 < 0.02) return
        if (side === 'N' || side === 'S') box(b - a, y1 - y0, T, material, (a + b) / 2, y0, side === 'N' ? -d / 2 : d / 2)
        else box(T, y1 - y0, b - a, material, side === 'W' ? -w / 2 : w / 2, y0, (a + b) / 2)
      }
      // skirting, wainscot and brass rails on unbroken walls
      const trim = (side, y, height, depth, material) => {
        const along = side === 'N' || side === 'S'
        const length = (along ? w : d) - T
        const offset = (along ? d : w) / 2 - T / 2 - depth / 2
        if (along) box(length, height, depth, material, 0, y, side === 'N' ? -offset : offset)
        else box(depth, height, length, material, side === 'W' ? -offset : offset, y, 0)
      }
      Object.entries({ N, S, W, E }).forEach(([side, spec]) => {
        const half = (side === 'N' || side === 'S' ? w : d) / 2
        if (spec === 'none') return
        if (!spec) {
          segment(side, -half, half, 0, h, wall)
          small(() => {
            trim(side, 0, 0.12, 0.03, M.walnut)
            trim(side, 0.12, 0.8, 0.015, M.panel)
            trim(side, 0.92, 0.03, 0.035, M.brass)
            trim(side, h - 0.14, 0.03, 0.03, M.brass)
          })
          return
        }
        const { a, b, bottom = 0, top = h - 0.25, glass = true } = spec
        segment(side, -half, a, 0, h, wall)
        segment(side, b, half, 0, h, wall)
        segment(side, a, b, 0, bottom, wall)
        segment(side, a, b, top, h, wall)
        if (glass) segment(side, a, b, bottom, top, M.glass)
      })
    }
    // Open-air strip beyond the north wall, with a glass rail.
    function terrace(w, d, depth, h) {
      const z = -d / 2 - depth / 2
      box(w, T, depth, M.deck, 0, -T, z)
      box(w, 1, 0.03, M.glass, 0, 0, -d / 2 - depth)
      box(w, 0.04, 0.07, M.steel, 0, 1, -d / 2 - depth)
      box(0.06, h, depth, M.white, -w / 2, 0, z)
      box(0.06, h, depth, M.white, w / 2, 0, z)
    }
    const rail = (length, x, z, alongX) => {
      box(alongX ? length : 0.03, 1.05, alongX ? 0.03 : length, M.glass, x, 0, z)
      box(alongX ? length : 0.07, 0.04, alongX ? 0.07 : length, M.steel, x, 1.05, z)
    }

    const rug = (w, d, x, z, material = M.sand) => {
      box(w, 0.012, d, M.cream, x, 0, z)
      box(w - 0.3, 0.018, d - 0.3, material, x, 0, z)
    }
    const flowers = (x, y, z, size = 1) => small(() => {
      cone(0.07 * size, 0.045 * size, 0.2 * size, M.brass, x, y, z, 14)
      ball(0.09 * size, M.leaf, x, y + 0.22 * size, z)
      ;[[0, 0.32, 0], [0.08, 0.27, 0.03], [-0.07, 0.28, -0.04], [0.01, 0.26, 0.09], [-0.03, 0.25, -0.09]].forEach(([dx, dy, dz], i) => {
        ball(0.055 * size, i % 2 ? M.white : M.blush, x + dx * size, y + dy * size, z + dz * size)
      })
    })
    const champagne = (x, y, z) => small(() => {
      box(0.5, 0.015, 0.3, M.brass, x + 0.08, y, z)
      cone(0.1, 0.075, 0.19, M.steel, x, y + 0.015, z, 18)
      const bottle = cyl(0.032, 0.26, M.bottle, x + 0.02, y + 0.08, z, 10)
      bottle.rotation.z = -0.3
      ;[0.2, 0.27].forEach((dx, i) => {
        cyl(0.004, 0.08, M.glass, x + dx, y + 0.015, z + (i ? 0.06 : -0.04), 6)
        cone(0.022, 0.012, 0.09, M.glass, x + dx, y + 0.095, z + (i ? 0.06 : -0.04), 10)
      })
    })
    // Framed piece hung flat against a wall; `turn` faces it into the room.
    const art = (x, z, turn, y, w, h, material = M.art) => place(x, z, turn, () => small(() => {
      box(w + 0.1, h + 0.1, 0.03, M.brass, 0, y - 0.05, 0)
      box(w, h, 0.04, material, 0, y, 0)
    }))
    const tv = (x, z, turn, y = 1.15, w = 0.95) => place(x, z, turn, () => small(() => box(w, w * 0.56, 0.04, M.tv, 0, y, 0)))
    const drape = (x, z, h, alongX = true) => {
      ;[[-0.1, 0.02], [0, -0.01], [0.1, 0.02]].forEach(([along, across]) => {
        if (alongX) box(0.11, h - 0.16, 0.1, M.velvet, x + along, 0, z + across)
        else box(0.1, h - 0.16, 0.11, M.velvet, x + across, 0, z + along)
      })
      small(() => box(alongX ? 0.36 : 0.13, 0.04, alongX ? 0.13 : 0.36, M.brass, x, 1.1, z))
    }
    const chandelier = (x, z, h, r = 0.5, lit = true) => {
      small(() => {
        cyl(0.012, 0.78, M.brass, x, h - 0.78, z, 6)
        hoop(r, 0.02, M.brass, x, h - 0.55, z)
        hoop(r * 0.55, 0.018, M.brass, x, h - 0.78, z)
        box(r * 2, 0.012, 0.012, M.brass, x, h - 0.556, z)
        box(0.012, 0.012, r * 2, M.brass, x, h - 0.556, z)
        for (let i = 0; i < 10; i++) {
          const angle = i / 10 * Math.PI * 2
          ball(0.05, M.warm, x + Math.cos(angle) * r, h - 0.61, z + Math.sin(angle) * r)
        }
        for (let i = 0; i < 6; i++) {
          const angle = i / 6 * Math.PI * 2
          ball(0.045, M.warm, x + Math.cos(angle) * r * 0.55, h - 0.84, z + Math.sin(angle) * r * 0.55)
        }
      })
      if (lit) lamp(x, h - 1, z, 10)
    }

    const bed = (w = 1.6, accent = M.sage, bench = false) => {
      box(w + 0.1, 0.1, 2.06, M.walnut)
      box(w, 0.2, 2, M.wood, 0, 0.1)
      box(w - 0.06, 0.24, 1.94, M.linen, 0, 0.3)
      box(w + 0.02, 0.05, 1.3, M.white, 0, 0.54, 0.34)
      box(w + 0.04, 0.03, 0.5, accent, 0, 0.59, 0.72)
      ;[-1, 1].forEach(side => {
        box(w * 0.42, 0.16, 0.42, M.white, side * w / 4, 0.54, -0.72)
        box(w * 0.3, 0.14, 0.3, accent, side * w / 4, 0.56, -0.4)
      })
      box(0.34, 0.12, 0.2, M.brass, 0, 0.56, -0.2)
      // channelled headboard
      box(w + 0.5, 1.45, 0.1, M.sand, 0, 0, -1.05)
      box(w + 0.54, 0.03, 0.12, M.brass, 0, 1.45, -1.05)
      const channels = Math.round((w + 0.4) / 0.3)
      const each = (w + 0.4) / channels
      small(() => {
        for (let i = 0; i < channels; i++) box(each - 0.03, 0.85, 0.04, M.cream, -(w + 0.4) / 2 + each * (i + 0.5), 0.55, -0.99)
      })
      if (bench) {
        box(w * 0.7, 0.14, 0.4, accent, 0, 0.3, 1.3)
        small(() => [-1, 1].forEach(side => [1.15, 1.45].forEach(z => cyl(0.015, 0.3, M.brass, side * (w * 0.35 - 0.04), 0, z, 6))))
      }
    }
    const nightstand = (x, z, lit = true) => {
      box(0.45, 0.48, 0.4, M.walnut, x, 0, z)
      box(0.47, 0.03, 0.42, M.marble, x, 0.48, z)
      small(() => {
        box(0.3, 0.012, 0.012, M.brass, x, 0.3, z + 0.205)
        cyl(0.05, 0.015, M.brass, x, 0.51, z, 12)
        cyl(0.012, 0.2, M.brass, x, 0.52, z, 8)
        cone(0.08, 0.13, 0.17, M.warm, x, 0.72, z, 16)
      })
      if (lit) lamp(x, 1.05, z, 4)
    }
    const sofa = (w = 2, material = M.cushion) => {
      box(w + 0.02, 0.06, 0.87, M.brass)
      box(w, 0.36, 0.85, material, 0, 0.06)
      box(w, 0.42, 0.2, material, 0, 0.42, -0.33)
      box(0.18, 0.2, 0.85, material, -w / 2 + 0.09, 0.42)
      box(0.18, 0.2, 0.85, material, w / 2 - 0.09, 0.42)
      const pillow = material === M.velvet ? M.cream : M.velvet
      if (w >= 1.4) [-1, 1].forEach(side => box(0.36, 0.3, 0.12, pillow, side * (w / 2 - 0.42), 0.42, -0.17))
      else box(0.34, 0.28, 0.12, pillow, 0, 0.42, -0.17)
    }
    const chair = (material = M.cushion) => {
      small(() => [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([x, z]) => cyl(0.015, 0.4, M.brass, x, 0, z, 6)))
      box(0.48, 0.09, 0.48, material, 0, 0.4)
      box(0.48, 0.5, 0.07, material, 0, 0.49, -0.21)
      small(() => [-1, 1].forEach(side => box(0.05, 0.18, 0.4, material, side * 0.215, 0.49, 0.02)))
    }
    const roundTable = (r = 0.6, h = 0.75, top = M.wood) => {
      cyl(0.05, h, M.brass, 0, 0, 0, 10)
      cyl(r * 0.45, 0.03, M.brass)
      cyl(r, 0.04, top, 0, h)
    }
    const lowTable = (w, d, x, z, h = 0.38) => {
      box(w, 0.05, d, M.marble, x, h, z)
      box(w - 0.2, h, d - 0.2, M.brass, x, 0, z)
    }
    const stool = (x, z) => {
      cyl(0.16, 0.02, M.brass, x, 0, z, 18)
      cyl(0.03, 0.72, M.brass, x, 0, z, 8)
      cyl(0.19, 0.08, M.velvet, x, 0.72, z, 18)
    }
    const lounger = (material = M.cushion) => {
      box(0.66, 0.28, 1.9, M.white)
      box(0.6, 0.08, 1.25, material, 0, 0.28, 0.3)
      const back = box(0.6, 0.08, 0.72, material, 0, 0.5, -0.62)
      back.rotation.x = 0.6
      const towel = cyl(0.07, 0.5, M.white, 0, 0.36, 0.78, 12)
      towel.rotation.z = Math.PI / 2
      towel.position.y = 0.43
    }
    const plant = (x, z, size = 1) => {
      cone(0.22 * size, 0.16 * size, 0.4 * size, M.white, x, 0, z, 14)
      small(() => hoop(0.215 * size, 0.012, M.brass, x, 0.38 * size, z))
      ;[[0, 0.9, 0, 0.4], [0.2, 0.7, 0.1, 0.26], [-0.18, 0.72, -0.12, 0.28]].forEach(([dx, y, dz, r]) => {
        const leaves = mesh(new THREE.IcosahedronGeometry(r * size, 0), M.leaf, x + dx * size, y * size, z + dz * size)
        leaves.scale.y = 1.35
      })
    }
    const pendant = (x, z, h, lit = true) => {
      small(() => {
        cyl(0.008, 0.6, M.brass, x, h - 0.6, z, 6)
        cone(0.03, 0.14, 0.12, M.brass, x, h - 0.66, z, 16)
      })
      ball(0.1, M.warm, x, h - 0.72, z)
      if (lit) lamp(x, h - 0.9, z, 9)
    }
    const door = (x, z) => {
      box(1.04, 2.12, 0.04, M.walnut, x, 0, z)
      box(0.9, 2.05, 0.05, M.wood, x, 0, z)
      small(() => {
        box(0.6, 0.7, 0.06, M.walnut, x, 1.15, z)
        box(0.6, 0.7, 0.06, M.walnut, x, 0.25, z)
        box(0.12, 0.025, 0.09, M.brass, x + 0.33, 1, z)
      })
    }
    const diningSet = (x, z) => place(x, z, 0, () => {
      roundTable(0.6, 0.75, M.white)
      small(() => {
        cyl(0.035, 0.12, M.brass, 0, 0.79, 0, 10)
        ball(0.03, M.warm, 0, 0.94, 0)
        ball(0.05, M.blush, 0.09, 0.83, 0.05)
        ball(0.05, M.white, -0.08, 0.83, -0.06)
      })
      for (let i = 0; i < 4; i++) {
        const angle = Math.PI / 4 + i * Math.PI / 2
        const cx = Math.cos(angle)
        const cz = Math.sin(angle)
        small(() => {
          cyl(0.12, 0.008, M.brass, cx * 0.4, 0.79, cz * 0.4, 20)
          cyl(0.095, 0.012, M.white, cx * 0.4, 0.795, cz * 0.4, 20)
          cone(0.03, 0.018, 0.1, M.glass, cx * 0.3 - cz * 0.16, 0.79, cz * 0.3 + cx * 0.16, 10)
        })
        place(cx, cz, Math.atan2(-cx, -cz), () => chair(M.velvet))
      }
    })
    const cabinBasics = (w, d, doorX) => {
      door(doorX, d / 2 - 0.08)
      box(0.6, 2.1, 1.3, M.walnut, w / 2 - 0.35, 0, d / 2 - 0.75)
      small(() => {
        box(0.02, 1.9, 0.02, M.brass, w / 2 - 0.655, 0.1, d / 2 - 0.75)
        ;[-0.06, 0.06].forEach(offset => box(0.02, 0.5, 0.02, M.brass, w / 2 - 0.66, 0.8, d / 2 - 0.75 + offset))
      })
    }
    const cabana = () => {
      ;[[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([x, z]) => box(0.08, 2.3, 0.08, M.white, x, 0, z))
      box(2.5, 0.08, 2.5, M.white, 0, 2.3, 0)
      box(2.2, 2.2, 0.03, M.linen, 0, 0.06, -1.1)
      ;[-1, 1].forEach(side => box(0.26, 2.2, 0.06, M.linen, side * 0.95, 0.06, 1.1))
      box(1.9, 0.3, 1.7, M.white, 0, 0, -0.15)
      box(1.8, 0.14, 1.6, M.cushion, 0, 0.3, -0.15)
      ;[-0.55, 0, 0.55].forEach((x, i) => box(0.42, 0.32, 0.14, i === 1 ? M.cream : M.velvet, x, 0.44, -0.82))
      small(() => {
        box(0.16, 0.03, 0.16, M.dark, 0.9, 2.02, 0.9)
        box(0.11, 0.2, 0.11, M.warm, 0.9, 1.82, 0.9)
        cyl(0.006, 0.26, M.dark, 0.9, 2.05, 0.9, 6)
      })
    }
    const piano = () => {
      ;[[-0.6, 0.5], [0.6, 0.5], [0, -0.55]].forEach(([x, z]) => cyl(0.04, 0.62, M.piano, x, 0, z, 10))
      box(1.5, 0.3, 1.4, M.piano, 0, 0.62, 0)
      box(1.5, 0.12, 0.24, M.piano, 0, 0.62, 0.8)
      small(() => {
        box(1.3, 0.02, 0.16, M.white, 0, 0.74, 0.8)
        cyl(0.01, 0.64, M.brass, 0.4, 0.92, 0.3, 6)
      })
      const lid = box(1.5, 0.03, 1.4, M.piano, 0, 0, 0)
      lid.rotation.z = 0.5
      lid.position.set(-0.09, 1.29, 0)
      box(0.7, 0.08, 0.35, M.velvet, 0, 0.42, 1.3)
      small(() => [[-0.3, 1.17], [0.3, 1.17], [-0.3, 1.43], [0.3, 1.43]].forEach(([x, z]) => cyl(0.015, 0.42, M.brass, x, 0, z, 6)))
    }

    /* ---------- the nine areas ---------- */
    const BUILD = {
      interior() {
        shell({ w: 3.6, d: 4.8, h: 2.4, floor: M.carpet, tile: 1 })
        place(0, -1.3, 0, () => bed(1.6, M.sage, true))
        nightstand(-1.15, -2.1)
        nightstand(1.15, -2.1)
        box(2.1, 0.04, 0.04, M.strip, 0, 1.5, -2.33)
        art(0, -2.33, 0, 1.68, 1.1, 0.48)
        box(0.5, 0.04, 1.2, M.marble, -1.5, 0.74, 0.9)
        box(0.42, 0.74, 0.06, M.walnut, -1.5, 0, 0.36)
        box(0.42, 0.74, 0.06, M.walnut, -1.5, 0, 1.44)
        box(0.03, 0.88, 0.68, M.brass, -1.745, 1.01, 0.9)
        box(0.03, 0.8, 0.6, M.mirror, -1.735, 1.05, 0.9)
        flowers(-1.5, 0.78, 1.3, 0.8)
        place(-1, 0.9, -Math.PI / 2, () => chair(M.velvet))
        rug(1.9, 1.3, 0, 0.95)
        tv(1.72, 0.2, -Math.PI / 2)
        cabinBasics(3.6, 4.8, -0.9)
        lamp(0, 2.1, 0.6, 8)
      },
      ocean() {
        shell({ w: 3.8, d: 5, h: 2.4, floor: M.carpet, tile: 1, N: { a: -1.2, b: 1.2, bottom: 0.8, top: 2 } })
        place(-0.8, -0.3, Math.PI / 2, () => bed())
        nightstand(-1.6, -1.45)
        nightstand(-1.6, 0.85, false)
        box(0.04, 0.04, 2.1, M.strip, -1.83, 1.5, -0.3)
        art(-1.83, -0.3, Math.PI / 2, 1.68, 1.1, 0.48)
        drape(-1.38, -2.38, 2.4)
        drape(1.38, -2.38, 2.4)
        place(1.15, -1.7, -Math.PI / 4, () => sofa(0.9, M.velvet))
        place(0.35, -2.05, 0, () => roundTable(0.28, 0.5, M.marble))
        flowers(0.35, 0.54, -2.05, 0.7)
        box(0.5, 0.04, 1.1, M.marble, 1.6, 0.74, 0.4)
        box(0.42, 0.74, 0.06, M.walnut, 1.6, 0, -0.1)
        place(1.15, 0.4, Math.PI / 2, () => chair(M.velvet))
        tv(1.83, -0.85, -Math.PI / 2, 1.15, 0.9)
        cabinBasics(3.8, 5, -0.9)
        lamp(0.4, 2.1, 0.8, 8)
      },
      balcony() {
        shell({ w: 4, d: 5.2, h: 2.4, floor: M.carpet, tile: 1, N: { a: -1.6, b: 1.6, top: 2.2, glass: false } })
        box(1.4, 2.2, 0.03, M.glass, 0.9, 0, -2.6)
        terrace(4, 5.2, 1.6, 2.4)
        drape(-1.8, -2.47, 2.4)
        drape(1.8, -2.47, 2.4)
        place(0.6, -3.4, Math.PI, () => chair(M.sand))
        place(1.5, -3.4, Math.PI, () => chair(M.sand))
        place(1.05, -3.85, 0, () => roundTable(0.25, 0.5, M.teak))
        champagne(0.98, 0.54, -3.85)
        plant(-1.7, -3.9, 0.8)
        place(0.9, -0.2, -Math.PI / 2, () => bed())
        nightstand(1.7, -1.35)
        nightstand(1.7, 0.95, false)
        box(0.04, 0.04, 2.1, M.strip, 1.93, 1.5, -0.2)
        art(1.93, -0.2, -Math.PI / 2, 1.68, 1.1, 0.48)
        place(-1.55, -0.9, Math.PI / 2, () => sofa(1.4, M.velvet))
        art(-1.93, -0.9, Math.PI / 2, 1.3, 1.2, 0.6)
        rug(1.7, 1.6, -0.7, -0.9)
        cabinBasics(4, 5.2, -0.6)
        lamp(-0.4, 2.1, 0.6, 8)
      },
      suite() {
        shell({ w: 7.5, d: 6.4, h: 2.7, floor: M.parquet, N: { a: -3.2, b: 3.2, top: 2.4, glass: false } })
        box(2, 2.4, 0.03, M.glass, -2.2, 0, -3.2)
        box(2, 2.4, 0.03, M.glass, 2.2, 0, -3.2)
        terrace(7.5, 6.4, 2, 2.7)
        drape(-3.47, -3.08, 2.7)
        drape(3.47, -3.08, 2.7)
        place(-2.2, -4.2, Math.PI, () => lounger())
        place(2.2, -4.2, Math.PI, () => lounger())
        place(0, -4.7, 0, () => roundTable(0.3, 0.5, M.teak))
        flowers(0, 0.54, -4.7, 0.7)
        plant(-3.4, -4.9, 0.9)
        plant(3.4, -4.9, 0.9)
        rug(2.8, 3.2, 2.3, 0.2, M.sage)
        place(2.6, 0.2, -Math.PI / 2, () => bed(1.9, M.navy, true))
        nightstand(3.45, -1.22)
        nightstand(3.45, 1.62)
        box(0.05, 0.5, 2.4, M.strip, 3.69, 1.6, 0.2)
        rug(3.4, 2.8, -1.9, -0.6)
        place(-3.2, -0.6, Math.PI / 2, () => sofa(2.3, M.cream))
        art(-3.68, -0.6, Math.PI / 2, 1.3, 1.8, 0.8)
        lowTable(1.2, 0.7, -1.9, -0.6)
        champagne(-2.15, 0.43, -0.6)
        place(-1.9, 1.05, Math.PI, () => sofa(0.9, M.velvet))
        place(-1.9, -2.25, 0, () => sofa(0.9, M.velvet))
        box(2, 0.87, 0.45, M.walnut, -2.2, 0, 2.9)
        box(2.04, 0.03, 0.49, M.marble, -2.2, 0.87, 2.9)
        cone(0.08, 0.13, 0.3, M.warm, -2.9, 0.9, 2.9, 16)
        flowers(-1.5, 0.9, 2.9)
        art(-2.2, 3.13, Math.PI, 1.1, 1.3, 0.8, M.mirror)
        place(1.8, 2.1, 0, () => {
          roundTable(0.45, 0.75, M.marble)
          flowers(0, 0.79, 0, 0.7)
          place(-0.8, 0, Math.PI / 2, () => chair(M.velvet))
          place(0.8, 0, -Math.PI / 2, () => chair(M.velvet))
        })
        door(0.2, 3.12)
        box(0.6, 2.3, 1.3, M.walnut, 3.4, 0, 2.5)
        small(() => box(0.02, 2.1, 0.02, M.brass, 3.095, 0.1, 2.5))
        plant(-3.3, 2.6)
        plant(0.9, -2.7, 0.9)
        chandelier(-1.9, -0.6, 2.7)
        lamp(2, 2.4, 0.2, 8)
        lamp(-2.9, 1.6, 2.6, 4)
      },
      pool() {
        shell({ w: 12, d: 18, h: 3, floor: M.deck, tile: 1.6, ceiling: false, N: 'none', S: 'none', W: 'none', E: 'none' })
        rail(18, -6, 0, false)
        rail(18, 6, 0, false)
        rail(12, 0, -9, true)
        box(12, 3.2, 0.2, M.white, 0, 0, 9.1)
        door(4.6, 8.97)
        // raised pool with a marble coping
        box(4.8, 0.45, 0.25, M.white, 0, 0, -6.1)
        box(4.8, 0.45, 0.25, M.white, 0, 0, 2.1)
        box(0.25, 0.45, 8, M.white, -2.28, 0, -2)
        box(0.25, 0.45, 8, M.white, 2.28, 0, -2)
        box(4.92, 0.04, 0.35, M.marble, 0, 0.45, -6.1)
        box(4.92, 0.04, 0.35, M.marble, 0, 0.45, 2.1)
        box(0.35, 0.04, 7.9, M.marble, -2.28, 0.45, -2)
        box(0.35, 0.04, 7.9, M.marble, 2.28, 0.45, -2)
        box(4.3, 0.02, 7.95, M.tile, 0, 0.01, -2)
        const surface = box(4.3, 0.04, 7.95, M.water, 0, 0.34, -2)
        surface.userData.bob = 0.36
        ;[-5, -3, -1, 1].forEach(z => {
          place(-4.3, z, Math.PI / 2, () => lounger())
          place(4.3, z, -Math.PI / 2, () => lounger())
        })
        ;[[-4.3, -4], [-4.3, 0], [4.3, -4], [4.3, 0]].forEach(([x, z]) => place(x, z, 0, () => {
          roundTable(0.2, 0.42, M.teak)
          small(() => cone(0.035, 0.025, 0.11, M.glass, 0.05, 0.46, 0, 10))
        }))
        ;[[-4.9, -2], [4.9, -2]].forEach(([x, z]) => {
          cyl(0.03, 2.3, M.steel, x, 0, z, 8)
          mesh(new THREE.ConeGeometry(1.4, 0.45, 8), M.linen, x, 2.5, z)
        })
        place(-4.2, 3.9, Math.PI / 2, cabana)
        // whirlpool and a round daybed by the forward rail
        cyl(1, 0.5, M.white, -3.8, 0, -7.6, 36)
        small(() => hoop(0.93, 0.02, M.brass, -3.8, 0.5, -7.6))
        const whirl = cyl(0.86, 0.04, M.water, -3.8, 0.45, -7.6, 36)
        whirl.userData.bob = 0.47
        cyl(0.95, 0.32, M.white, 3.8, 0, -7.6, 36)
        cyl(0.9, 0.12, M.cushion, 3.8, 0.32, -7.6, 36)
        ;[-0.4, 0, 0.4].forEach((x, i) => box(0.36, 0.28, 0.14, i === 1 ? M.cream : M.velvet, 3.8 + x, 0.44, -8.15))
        small(() => [-6, -2, 2, 6].forEach(z => [-5.75, 5.75].forEach(x => {
          box(0.16, 0.03, 0.16, M.dark, x, 0, z)
          box(0.12, 0.22, 0.12, M.warm, x, 0.03, z)
          box(0.16, 0.03, 0.16, M.dark, x, 0.25, z)
        })))
        // pool bar
        box(4, 1.05, 0.6, M.walnut, 0, 0, 6.5)
        box(4.2, 0.05, 0.8, M.marble, 0, 1.05, 6.5)
        small(() => {
          box(4, 0.03, 0.03, M.brass, 0, 0.2, 6.14)
          ;[-1.75, -1.25, -0.75, -0.25, 0.25, 0.75, 1.25, 1.75].forEach(x => box(0.02, 0.9, 0.012, M.brass, x, 0.08, 6.196))
          ;[-1.2, 0, 1.2].forEach(x => {
            cyl(0.006, 0.4, M.brass, x, 2.2, 6.5, 6)
            ball(0.09, M.warm, x, 2.14, 6.5)
          })
        })
        ;[-1.5, -0.5, 0.5, 1.5].forEach(x => stool(x, 5.85))
        box(4, 1.8, 0.35, M.white, 0, 0, 8.6)
        box(3.8, 0.04, 0.03, M.strip, 0, 1.4, 8.4)
        box(3.6, 0.55, 0.02, M.mirror, 0, 1.95, 8.98)
        small(() => [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6].forEach((x, i) => {
          cyl(0.04, 0.26, [M.bottle, M.brass, M.water][i % 3], x, 1.8, 8.6, 10)
          cyl(0.015, 0.08, [M.bottle, M.brass, M.water][i % 3], x, 2.06, 8.6, 8)
        }))
        box(5, 0.12, 3.4, M.white, 0, 2.6, 7.2)
        ;[[-2.4, 5.6], [2.4, 5.6]].forEach(([x, z]) => cyl(0.05, 2.6, M.steel, x, 0, z, 8))
        plant(-5.3, 8.3, 1.3)
        plant(-5.3, -8.3, 1.1)
        plant(5.3, -8.3, 1.1)
        plant(5.3, 8.3, 1.2)
      },
      dining() {
        const windows = { a: -5, b: 5, bottom: 0.9, top: 2.5 }
        shell({ w: 11, d: 12, h: 3, floor: M.marble, tile: 2, W: windows, E: windows, S: { a: -1, b: 1, top: 2.3, glass: false } })
        ;[-3.6, 3.6].forEach(x => [-3.4, 0, 3.4].forEach(z => diningSet(x, z)))
        diningSet(0, -1.2)
        diningSet(0, 2.2)
        ;[-5.2, -1.7, 1.7].forEach(z => {
          drape(-5.38, z, 3, false)
          drape(5.38, z, 3, false)
        })
        // buffet
        box(6, 0.95, 0.7, M.walnut, 0, 0, -5.45)
        box(6.2, 0.05, 0.8, M.marble, 0, 0.95, -5.45)
        small(() => {
          ;[-2.75, -2.25, -1.75, -1.25, -0.75, -0.25, 0.25, 0.75, 1.25, 1.75, 2.25, 2.75].forEach(x => box(0.02, 0.8, 0.012, M.brass, x, 0.08, -5.096))
          cyl(0.02, 0.42, M.brass, 0, 1, -5.45, 8)
          cyl(0.3, 0.015, M.brass, 0, 1.12, -5.45, 24)
          cyl(0.2, 0.015, M.brass, 0, 1.34, -5.45, 24)
          for (let i = 0; i < 8; i++) {
            const angle = i / 8 * Math.PI * 2
            ball(0.06, [M.blush, M.warm, M.leaf][i % 3], Math.cos(angle) * 0.2, 1.195, -5.45 + Math.sin(angle) * 0.2)
            if (i % 2) ball(0.05, [M.warm, M.blush][i % 4 > 1 ? 1 : 0], Math.cos(angle) * 0.11, 1.405, -5.45 + Math.sin(angle) * 0.11)
          }
        })
        ;[-2.2, -0.8, 0.8, 2.2].forEach(x => {
          mesh(new THREE.SphereGeometry(0.26, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.steel, x, 1, -5.45)
          small(() => ball(0.03, M.brass, x, 1.27, -5.45))
        })
        flowers(-2.85, 1, -5.45, 1.2)
        flowers(2.85, 1, -5.45, 1.2)
        box(5.6, 0.05, 0.04, M.strip, 0, 2.3, -5.9)
        art(0, -5.93, 0, 1.38, 3.2, 0.75)
        // wine wall
        place(-3.4, 5.72, Math.PI, () => {
          box(2.4, 2.3, 0.08, M.dark, 0, 0, -0.16)
          box(0.06, 2.3, 0.4, M.walnut, -1.2, 0, 0)
          box(0.06, 2.3, 0.4, M.walnut, 1.2, 0, 0)
          box(2.46, 0.06, 0.42, M.walnut, 0, 2.3, 0)
          small(() => [0.4, 0.88, 1.36, 1.84].forEach(y => {
            box(2.34, 0.03, 0.36, M.walnut, 0, y, 0)
            box(2.3, 0.02, 0.02, M.strip, 0, y + 0.4, -0.11)
            for (let i = 0; i < 11; i++) cyl(0.04, 0.26, i % 4 === 2 ? M.brass : M.bottle, -1 + i * 0.2, y + 0.03, 0.02, 10)
          }))
        })
        box(0.5, 1.1, 0.4, M.walnut, 1.7, 0, 5.2)
        small(() => {
          box(0.54, 0.03, 0.44, M.marble, 1.7, 1.1, 5.2)
          cone(0.05, 0.08, 0.12, M.warm, 1.7, 1.13, 5.2, 12)
        })
        chandelier(0, -1.2, 3, 0.7)
        chandelier(-3.6, 0, 3)
        chandelier(3.6, 0, 3)
        chandelier(0, 2.2, 3, 0.5, false)
        ;[-3.6, 3.6].forEach(x => [-3.4, 3.4].forEach(z => chandelier(x, z, 3, 0.4, false)))
        plant(-5, 5.4, 1.2)
        plant(5, 5.4, 1.2)
      },
      bridge() {
        const side = { a: -2, b: 1, bottom: 1, top: 2.2 }
        shell({ w: 8, d: 5, h: 2.5, floor: M.navy, N: { a: -3.7, b: 3.7, bottom: 1, top: 2.2 }, W: side, E: side })
        box(6.6, 0.95, 0.9, M.dark, 0, 0, -1.95)
        box(6.7, 0.03, 0.96, M.walnut, 0, 0.95, -1.95)
        box(6.6, 0.22, 0.5, M.dark, 0, 2.2, -2.1)
        small(() => {
          box(6.6, 0.03, 0.03, M.brass, 0, 0.8, -1.49)
          ;[-2, -1, 0, 1, 2].forEach(x => box(0.6, 0.12, 0.02, M.screen, x, 2.25, -1.84))
          ;[0.55, 0.75].forEach(x => {
            cyl(0.015, 0.16, M.brass, x, 0.98, -1.62, 8)
            ball(0.03, M.dark, x, 1.16, -1.62)
          })
          cyl(0.09, 0.06, M.brass, -0.6, 0.98, -1.65, 20)
          ball(0.07, M.glass, -0.6, 1.04, -1.65)
        })
        ;[-2.4, -1.2, 0, 1.2, 2.4].forEach(x => {
          const display = box(0.95, 0.5, 0.04, M.screen, x, 0.98, -2.05)
          display.rotation.x = -0.55
        })
        const wheel = mesh(new THREE.TorusGeometry(0.26, 0.03, 10, 28), M.wood, 0, 1.2, -1.42)
        wheel.userData.spin = true
        cyl(0.04, 0.3, M.brass, 0, 0.95, -1.45, 10)
        ;[-0.95, 0.95].forEach(x => place(x, -0.7, Math.PI, () => {
          cyl(0.22, 0.03, M.brass, 0, 0, 0, 20)
          cyl(0.05, 0.55, M.steel, 0, 0, 0, 10)
          box(0.58, 0.12, 0.56, M.cream, 0, 0.55)
          box(0.58, 0.8, 0.12, M.cream, 0, 0.62, -0.26)
          box(0.4, 0.16, 0.1, M.cream, 0, 1.44, -0.26)
          small(() => [-1, 1].forEach(arm => {
            box(0.07, 0.05, 0.45, M.walnut, arm * 0.32, 0.85, 0)
            box(0.04, 0.2, 0.04, M.brass, arm * 0.32, 0.66, 0.15)
          }))
        }))
        rug(3.4, 1.5, 0, 0.75, M.sage)
        // chart table
        box(1.2, 0.9, 1.5, M.walnut, -3, 0, 1.2)
        box(0.9, 0.01, 1.2, M.linen, -3, 0.9, 1.2)
        small(() => {
          cyl(0.07, 0.02, M.brass, -3, 0.9, 1.78, 14)
          cyl(0.012, 0.12, M.brass, -3, 0.92, 1.78, 6)
          ball(0.13, M.navy, -3, 1.16, 1.78)
          hoop(0.14, 0.008, M.brass, -3, 1.16, 1.78)
          cyl(0.012, 0.3, M.brass, -3.42, 0.9, 0.62, 6)
          cone(0.05, 0.09, 0.1, M.warm, -3.42, 1.2, 0.62, 12)
        })
        place(2.4, 1.95, Math.PI, () => sofa(2.2, M.cream))
        art(-1.85, 2.43, Math.PI, 1.3, 1.3, 0.7)
        door(0, 2.42)
        lamp(0, 2.2, 0.6, 6, 0xdff3ff)
        lamp(-3, 1.8, 1.2, 3)
      },
      lounge() {
        shell({ w: 10, d: 8, h: 2.7, floor: M.parquet, N: { a: -4.6, b: 4.6, bottom: 0.5, top: 2.4 }, W: { a: -3, b: 3, bottom: 0.5, top: 2.4 }, S: { a: 0.6, b: 2.2, top: 2.2, glass: false } })
        drape(-4.78, -3.88, 2.7)
        drape(4.78, -3.88, 2.7)
        drape(-4.88, 3.25, 2.7, false)
        // bar
        box(0.7, 1.05, 4.4, M.walnut, 3.2, 0, 0)
        box(0.9, 0.05, 4.6, M.marble, 3.2, 1.05, 0)
        small(() => {
          box(0.03, 0.03, 4.4, M.brass, 2.79, 0.2, 0)
          ;[-1.9, -1.4, -0.9, -0.4, 0.1, 0.6, 1.1, 1.6, 2.1].forEach(z => box(0.012, 0.9, 0.02, M.brass, 2.846, 0.08, z - 0.1))
        })
        ;[-1.5, -0.5, 0.5, 1.5].forEach(z => stool(2.5, z))
        box(0.35, 2.1, 4.4, M.dark, 4.75, 0, 0)
        small(() => [1.1, 1.56].forEach((y, row) => {
          box(0.18, 0.03, 4.2, M.walnut, 4.49, y, 0)
          box(0.02, 0.03, 4.2, M.strip, 4.56, y - 0.05, 0)
          ;[-1.8, -1.3, -0.8, -0.3, 0.2, 0.7, 1.2, 1.7].forEach((z, i) => {
            cyl(0.045, 0.28, [M.brass, M.bottle, M.warm, M.steel][(i + row) % 4], 4.49, y + 0.03, z + row * 0.2, 10)
          })
        }))
        // seating
        rug(3.9, 3.3, -2.5, -2.2)
        place(-2.5, -1.3, Math.PI, () => sofa(2.3, M.cream))
        lowTable(1.2, 0.7, -2.5, -2.5)
        champagne(-2.75, 0.43, -2.5)
        place(-4.1, -2.5, Math.PI / 2, () => sofa(0.9, M.velvet))
        place(-0.9, -2.5, -Math.PI / 2, () => sofa(0.9, M.velvet))
        ;[[-3.2, 1.9], [-0.8, 2.4]].forEach(([x, z]) => place(x, z, 0, () => {
          roundTable(0.4, 0.7, M.marble)
          flowers(0, 0.74, 0, 0.6)
          place(-0.75, 0, Math.PI / 2, () => chair(M.velvet))
          place(0.75, 0, -Math.PI / 2, () => chair(M.velvet))
        }))
        place(-2.2, 0.35, Math.PI / 2, piano)
        art(-3, 3.93, Math.PI, 1.3, 2, 0.9)
        chandelier(-2.5, -2.5, 2.7, 0.55)
        chandelier(-2.2, 0.35, 2.7, 0.4, false)
        pendant(3.2, 0, 2.7)
        pendant(3.2, -1.4, 2.7, false)
        pendant(3.2, 1.4, 2.7, false)
        pendant(-2, 2.2, 2.7, false)
        plant(-4.5, 3.5, 1.2)
        plant(4.4, -3.5, 1.1)
      },
      spa() {
        shell({ w: 8, d: 7, h: 2.6, floor: M.marble, tile: 2, N: { a: -3.6, b: 3.6, bottom: 0.6, top: 2.3 } })
        // thermal pool
        cyl(1.3, 0.5, M.white, -2.2, 0, -1.7, 36)
        small(() => hoop(1.22, 0.025, M.brass, -2.2, 0.5, -1.7))
        const surface = cyl(1.14, 0.04, M.water, -2.2, 0.47, -1.7, 36)
        surface.userData.bob = 0.49
        box(0.7, 0.25, 0.4, M.marble, -2.2, 0, -0.22)
        ;[[-2.7, -2.1], [-1.8, -1.3], [-2.2, -2]].forEach(([x, z]) => pendant(x, z, 2.6, false))
        // lit stone wall
        box(0.04, 2.45, 4.6, M.marbleDark, -3.93, 0, -0.8)
        small(() => [-2.6, -1.7, -0.8, 0.1, 1].forEach(z => box(0.02, 1.9, 0.05, M.strip, -3.905, 0.3, z)))
        ;[1.5, 3.1].forEach(x => {
          box(0.6, 0.68, 1.6, M.walnut, x, 0, -1.5)
          box(0.75, 0.12, 1.95, M.linen, x, 0.68, -1.5)
          box(0.4, 0.06, 0.5, M.sage, x, 0.8, -1)
          const towel = cyl(0.09, 0.5, M.white, x, 0.8, -2.2, 12)
          towel.rotation.z = Math.PI / 2
          towel.position.y = 0.89
        })
        for (let i = 0; i < 9; i++) box(0.05, 1.9, 0.1, M.teak, 2.3, 0, -2.5 + i * 0.25)
        box(1.2, 0.4, 0.4, M.teak, 0, 0, -3.2)
        ;[-0.3, 0, 0.3].forEach(x => {
          const roll = cyl(0.09, 0.36, M.white, x, 0, -3.2, 12)
          roll.rotation.x = Math.PI / 2
          roll.position.y = 0.49
        })
        place(-2.7, 2, Math.PI, () => lounger(M.sage))
        place(-1.5, 2, Math.PI, () => lounger(M.sage))
        art(-2.1, 3.43, Math.PI, 1.3, 1.6, 0.8)
        box(1.8, 1, 0.6, M.walnut, 2.6, 0, 2.6)
        box(1.9, 0.04, 0.7, M.marble, 2.6, 1, 2.6)
        flowers(2.1, 1.04, 2.6)
        box(0.35, 1.8, 2, M.walnut, 3.75, 0, 0.6)
        ;[0.5, 1, 1.5].forEach(y => box(0.3, 0.14, 0.5, M.white, 3.72, y, 0.6))
        small(() => [[-3.5, -0.2], [-0.8, -2.9], [0.4, -0.9], [-0.9, -0.3], [-3.3, -2.9]].forEach(([x, z]) => {
          cyl(0.06, 0.02, M.brass, x, 0, z, 12)
          cyl(0.045, 0.12, M.warm, x, 0.02, z, 10)
        }))
        door(0.2, 3.42)
        plant(-3.5, -3, 1.2)
        plant(3.5, -3, 1.1)
        plant(-3.6, 3, 1)
        lamp(-2.2, 2.2, -1.7, 6)
        lamp(2.3, 2.2, -1, 6)
        lamp(1.5, 2.2, 2.4, 5)
      },
    }

    /* ---------- state ---------- */
    let area = null
    let group = null
    let viewId = null
    let spots = []
    let animated = []
    let yaw = 0, pitch = 0, yawGoal = 0, pitchGoal = 0
    let move = null
    const ringGeo = new THREE.RingGeometry(0.2, 0.3, 32)
    ringGeo.rotateX(-Math.PI / 2)
    const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]))
    const shortest = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

    function clearArea() {
      if (!group) return
      scene.remove(group)
      group.traverse(object => {
        if (object.geometry && object.geometry !== ringGeo) object.geometry.dispose()
      })
      labels.replaceChildren()
      group = null
    }

    function buildArea(id) {
      clearArea()
      area = getArea(id)
      group = g = new THREE.Group()
      BUILD[id]()
      animated = []
      group.traverse(object => {
        if (object.userData.bob || object.userData.spin) animated.push(object)
      })
      spots = area.views.map((view, index) => {
        const ring = new THREE.Mesh(ringGeo, M.marker)
        ring.position.set(view.p[0], 0.02, view.p[1])
        group.add(ring)
        const button = document.createElement('button')
        button.type = 'button'
        button.tabIndex = -1
        button.className = 'hotspot walk-spot'
        button.innerHTML = '<span class="dot"></span><span class="txt"></span>'
        button.lastChild.textContent = view.label
        button.setAttribute('aria-label', `Walk to ${view.label}`)
        button.addEventListener('click', () => goTo(view.id))
        labels.appendChild(button)
        return { view, index, ring, button, at: new THREE.Vector3(view.p[0], 0.25, view.p[1]) }
      })
      scene.add(group)
      g = null
      goTo(area.views[0].id, true)
    }

    function goTo(id, instant = false) {
      const view = area.views.find(item => item.id === id)
      if (!view) return
      viewId = id
      const target = new THREE.Vector3(view.p[0], EYE, view.p[1])
      const heading = facing(view.p, view.look)
      pitchGoal = 0
      if (instant || reduce) {
        camera.position.copy(target)
        yaw = yawGoal = heading
        if (instant) pitch = 0
        move = null
      } else {
        yawGoal = yaw + shortest(heading - yaw)
        const distance = camera.position.distanceTo(target)
        move = { from: camera.position.clone(), to: target, t: 0, duration: THREE.MathUtils.clamp(distance * 0.42, 0.6, 1.9), steps: distance / 0.75 }
      }
      spots.forEach(spot => { spot.ring.visible = spot.view.id !== id })
      onView(id)
    }

    let wanted = pendingArea
    function setArea(id, instant) {
      wanted = id
      if (reduce || instant) return buildArea(id)
      wrap.classList.add('switching')
      timers.push(setTimeout(() => {
        if (area.id !== wanted) buildArea(wanted)
        wrap.classList.remove('switching')
      }, 280))
    }

    /* ---------- look controls ---------- */
    let drag = null
    const touched = () => hint.classList.add('gone')
    listen(canvas, 'pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY }
      canvas.setPointerCapture(e.pointerId)
      wrap.classList.add('grabbing')
      touched()
    })
    listen(canvas, 'pointermove', e => {
      if (!drag) return
      yawGoal += (e.clientX - drag.x) * 0.005
      pitchGoal = THREE.MathUtils.clamp(pitchGoal + (e.clientY - drag.y) * 0.004, -1.1, 1.1)
      drag = { x: e.clientX, y: e.clientY }
    })
    const release = () => {
      drag = null
      wrap.classList.remove('grabbing')
    }
    listen(canvas, 'pointerup', release)
    listen(canvas, 'pointercancel', release)
    listen(canvas, 'keydown', e => {
      const digit = Number(e.key)
      if (e.key === 'ArrowLeft') yawGoal += 0.25
      else if (e.key === 'ArrowRight') yawGoal -= 0.25
      else if (e.key === 'ArrowUp') pitchGoal = Math.min(1.1, pitchGoal + 0.15)
      else if (e.key === 'ArrowDown') pitchGoal = Math.max(-1.1, pitchGoal - 0.15)
      else if (e.key === '0' || e.key === 'Home') goTo(area.views[0].id)
      else if (digit >= 1 && digit <= area.views.length) goTo(area.views[digit - 1].id)
      else return
      e.preventDefault()
      touched()
    })
    listen(find('reset'), 'click', () => goTo(area.views[0].id))
    listen(find('full'), 'click', () => {
      const frame = wrap.closest('.tour') || wrap
      if (document.fullscreenElement) document.exitFullscreen()
      else if (frame.requestFullscreen) frame.requestFullscreen().catch(() => {})
    })

    /* ---------- resize & visibility ---------- */
    let width = 1, height = 1
    function resize() {
      const rect = wrap.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.fov = width < 600 ? 82 : 68
      camera.updateProjectionMatrix()
    }
    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(wrap)
    resize()
    let onScreen = true
    const visibilityObserver = new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting })
    visibilityObserver.observe(wrap)

    /* ---------- loop ---------- */
    const clock = new THREE.Clock()
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
    const projected = new THREE.Vector3()
    let first = true
    buildArea(pendingArea)
    renderer.setAnimationLoop(() => {
      if (!first && (!onScreen || document.hidden || wrap.offsetParent === null)) {
        clock.getDelta()
        return
      }
      const dt = Math.min(clock.getDelta(), 0.05)
      const time = clock.elapsedTime
      if (move) {
        move.t = Math.min(1, move.t + dt / move.duration)
        camera.position.lerpVectors(move.from, move.to, ease(move.t))
        camera.position.y += Math.abs(Math.sin(move.t * Math.PI * move.steps)) * 0.025
        if (move.t >= 1) move = null
      }
      const follow = Math.min(1, dt * 9)
      yaw += (yawGoal - yaw) * follow
      pitch += (pitchGoal - pitch) * follow
      camera.rotation.set(pitch, yaw, 0)
      if (!reduce) animated.forEach(object => {
        if (object.userData.bob) object.position.y = object.userData.bob + Math.sin(time * 1.4) * 0.012
        if (object.userData.spin) object.rotation.z = Math.sin(time * 0.5) * 0.35
      })
      M.marker.opacity = reduce ? 0.75 : 0.55 + Math.sin(time * 3) * 0.25
      renderer.render(scene, camera)
      spots.forEach(spot => {
        projected.copy(spot.at).project(camera)
        const visible = spot.view.id !== viewId && projected.z < 1 && Math.abs(projected.x) < 0.96 && Math.abs(projected.y) < 0.96
        spot.button.style.transform = `translate(${(projected.x * 0.5 + 0.5) * width}px, ${(-projected.y * 0.5 + 0.5) * height}px)`
        spot.button.classList.toggle('off', !visible)
      })
      if (first) {
        first = false
        loading.classList.add('done')
        timers.push(setTimeout(() => loading.classList.add('hidden'), 600))
        wrap.dataset.ready = 'true'
      }
    })

    dispose.push(() => {
      renderer.setAnimationLoop(null)
      sizeObserver.disconnect()
      visibilityObserver.disconnect()
      clearArea()
      scene.traverse(object => object.geometry?.dispose())
      Object.values(M).forEach(material => material.dispose())
      textures.forEach(texture => texture.dispose())
      sky.material.dispose()
      islandMat.dispose()
      sea.material.dispose()
      ringGeo.dispose()
      environment.dispose()
      renderer.dispose()
    })
    return { setArea, goTo }
  }

  return {
    setArea(id, instant) {
      pendingArea = id
      engine?.setArea(id, instant)
    },
    goTo(id) {
      engine?.goTo(id)
    },
    dispose() {
      events.abort()
      timers.forEach(clearTimeout)
      dispose.reverse().forEach(cleanup => cleanup())
    },
  }
}
