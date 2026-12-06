/* ==========================================================================
   EcoBusiness AI - Gráfico de ventas en 3D (portada)
   El gráfico se construye con código (Three.js), usa las ventas del producto
   elegido, se separa en piezas al bajar y se gira con el mouse.

   QUÉ PUEDES CAMBIAR FÁCILMENTE:
     - CUES: ángulo y separación del gráfico en cada parte del recorrido.
     - PIEZAS: los textos de las etiquetas cuando el gráfico se separa.
     - COLORES: los colores de las piezas.
   ========================================================================== */
(function () {
  'use strict';

  const story = document.getElementById('story');
  if (!story) return;
  const canvas = document.getElementById('c3d');
  const labelsBox = document.getElementById('labels3d');
  const holdBtn = document.getElementById('btn-hold');
  const btnBlue = document.getElementById('btn-blueprint');
  const btnSound = document.getElementById('btn-sound');
  const beats = Array.from(story.querySelectorAll('.beat'));
  const T = window.THREE;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORES = { barra: '#0050C5', borde: '#B4CCE4', base: '#B4CCE4', linea: '#0B2A52', pronostico: '#1F6FE0', precio: '#E8801A' };

  /* at = avance del recorrido (0 a 1); giro y alto = ángulos en grados;
     separar = 1 muestra las piezas separadas. El tamaño se calcula solo para
     que el gráfico siempre quepa en la pantalla. */
  const CUES = [
    { at: 0.00, giro: -22, alto: 14, separar: 0 },
    { at: 0.25, giro: -10, alto: 10, separar: 0 },
    { at: 0.50, giro: -16, alto: 12, separar: 1 },
    { at: 0.75, giro: 20,  alto: 16, separar: 1 },
    { at: 1.00, giro: 0,   alto: 10, separar: 0 },
  ];

  const PIEZAS = [
    { id: 'base',  titulo: 'Registro',     texto: 'Las ventas que anotas cada semana', col: 'izq' },
    { id: 'barras', titulo: 'Historial',   texto: 'Una barra por semana vendida',      col: 'der' },
    { id: 'linea', titulo: 'Tendencia',    texto: 'La línea une lo que vendiste',      col: 'izq' },
    { id: 'pron',  titulo: 'EcoPredict',   texto: 'La semana que viene, estimada',     col: 'der' },
    { id: 'tag',   titulo: 'PrecioSmart',  texto: 'El precio con el que simulas',      col: 'izq' },
  ];

  function fail() {
    story.classList.add('no3d');
  }
  if (!T) { fail(); return; }

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) { fail(); return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new T.Scene();
  scene.background = new T.Color('#F5F9FF');   // mismo fondo que la página
  const camera = new T.PerspectiveCamera(30, 1, 0.5, 600);

  /* ---------- Luces ---------- */
  scene.add(new T.HemisphereLight('#ffffff', '#8DA9CF', 2.1));
  const key = new T.DirectionalLight('#ffffff', 1.3);
  key.position.set(-6, 12, 10);
  scene.add(key);
  const back = new T.DirectionalLight('#ffffff', 0.8);
  back.position.set(8, 6, -10);
  scene.add(back);

  /* ---------- Materiales ---------- */
  const mat = (color, extra) => new T.MeshStandardMaterial(Object.assign({ color, metalness: 0.15, roughness: 0.42 }, extra));
  const mats = {
    barFace: mat(COLORES.barra), barEdge: mat(COLORES.borde),
    baseFace: mat(COLORES.base), baseEdge: mat('#8DA9CF'),
    line: mat(COLORES.linea),
    glass: mat(COLORES.pronostico, { transparent: true, opacity: 0.72, roughness: 0.15 }),
    tagFace: mat(COLORES.precio), tagEdge: mat('#A84F00'),
  };
  const wire = new T.LineBasicMaterial({ color: '#0050C5' });

  /* ---------- Geometría ---------- */
  function rounded(w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function extrude(shape, depth) {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    return g;
  }
  function solid(geo, material) {
    const group = new T.Group();
    const mesh = new T.Mesh(geo, material);
    const edges = new T.LineSegments(new T.EdgesGeometry(geo, 25), wire);
    edges.visible = false;
    group.add(mesh, edges);
    group.userData = { mesh, edges };
    return group;
  }
  function rod(a, b, radius, material) {
    const d = new T.Vector3().subVectors(b, a);
    const s = solid(new T.CylinderGeometry(radius, radius, d.length(), 10), material);
    s.position.copy(a).addScaledVector(d, 0.5);
    s.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return s;
  }

  /* ---------- Construir el gráfico con las ventas ---------- */
  let chart = null, parts = [], bars = [], pron = null, pronLink = null, dataKey = '', data = null;

  function readData() {
    const d = window.EcoHero && window.EcoHero();
    return d || { name: 'Producto A (ejemplo del informe)', units: [42, 45, 39, 47, 44, 48, 41, 46, 50, 43, 47, 45], total: 12, q: 45.5, price: 10 };
  }

  function build() {
    const d = readData();
    const k = JSON.stringify(d);
    if (k === dataKey) return;
    dataKey = k; data = d;
    if (chart) {
      scene.remove(chart);
      chart.traverse((o) => o.geometry && o.geometry.dispose());
    }
    chart = new T.Group(); scene.add(chart);
    parts = []; bars = [];
    const part = (id, lift, order, anchor) => {
      const g = new T.Group(); chart.add(g);
      parts.push({ id, obj: g, lift: new T.Vector3(...lift), order, anchor: new T.Vector3(...anchor) });
      return g;
    };

    const n = d.units.length, step = 1.02, total = (n + 1.4) * step;
    const max = Math.max(...d.units, d.q, 1);
    const hOf = (u) => Math.max(0.15, (u / max) * 5.6);
    const xOf = (i) => -total / 2 + step / 2 + i * step;
    const xP = xOf(n) + 0.35;

    const base = part('base', [0, -1.6, 0], 0.1, [-total / 2, -0.3, 1]);
    const slab = solid(extrude(rounded(total + 0.9, 3, 0.5), 0.35), [mats.baseFace, mats.baseEdge]);
    slab.rotation.x = Math.PI / 2; slab.position.y = -0.25;
    base.add(slab);

    const barG = part('barras', [0, 1.2, 0], 0.35, [xOf(n - 1), hOf(d.units[n - 1]) * 0.55, 0.5]);
    d.units.forEach((u, i) => {
      const h = hOf(u);
      const b = solid(extrude(rounded(0.7, h, 0.14), 0.7), [mats.barFace, mats.barEdge]);
      b.position.set(xOf(i), h / 2, 0);
      b.userData.h = h;
      barG.add(b); bars.push(b);
    });

    const lineG = part('linea', [0, 3, 0], 0.65, [xOf(0), hOf(d.units[0]) + 0.55, 0]);
    const pts = d.units.map((u, i) => new T.Vector3(xOf(i), hOf(u) + 0.55, 0));
    pts.forEach((p, i) => {
      const s = solid(new T.SphereGeometry(0.16, 20, 14), mats.line);
      s.position.copy(p); lineG.add(s);
      if (i) lineG.add(rod(pts[i - 1], p, 0.055, mats.line));
    });

    const ph = hOf(d.q);
    const pronG = part('pron', [1.9, 2.3, 0], 0.85, [xP, ph * 0.6, 0.5]);
    pron = solid(extrude(rounded(0.82, ph, 0.16), 0.82), mats.glass);
    pron.userData.h = ph; pron.userData.x = xP;
    pronG.add(pron);
    const end = new T.Vector3(xP, ph + 0.55, 0);
    pronLink = new T.Group();
    const from = pts[n - 1];
    for (let i = 0; i < 5; i++) {              // línea punteada hacia el pronóstico
      pronLink.add(rod(from.clone().lerp(end, i / 5 + 0.03), from.clone().lerp(end, i / 5 + 0.13), 0.05, mats.glass));
    }
    const dot = solid(new T.SphereGeometry(0.24, 24, 16), mats.glass);
    dot.position.copy(end); pronLink.add(dot);
    pronG.add(pronLink);

    const tagG = part('tag', [0, 2.6, 0], 1, [-total / 2 + 1.4, 7.1, 0.3]);
    const s = new T.Shape();
    s.moveTo(-1.35, 0); s.lineTo(-0.55, 0.75); s.lineTo(1.35, 0.75); s.lineTo(1.35, -0.75); s.lineTo(-0.55, -0.75); s.closePath();
    const hole = new T.Path(); hole.absarc(-0.62, 0, 0.17, 0, Math.PI * 2, true); s.holes.push(hole);
    const tag = solid(extrude(s, 0.25), [mats.tagFace, mats.tagEdge]);
    const txt = document.createElement('canvas');
    txt.width = 256; txt.height = 128;
    const g = txt.getContext('2d');
    g.fillStyle = '#fff'; g.font = '800 58px "Plus Jakarta Sans", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Bs ' + String(+d.price.toFixed(2)).replace('.', ','), 128, 66, 240);
    const tex = new T.CanvasTexture(txt); tex.colorSpace = T.SRGBColorSpace;
    for (const side of [1, -1]) {               // se lee por delante y por detrás
      const sign = new T.Mesh(new T.PlaneGeometry(1.8, 0.9), new T.MeshBasicMaterial({ map: tex, transparent: true }));
      sign.position.set(0.35, 0, 0.2 * side);
      if (side < 0) sign.rotation.y = Math.PI;
      tag.add(sign);
    }
    tag.position.set(-total / 2 + 1.8, 7.1, 0);
    tagG.add(tag);

    // tamaño de cada pieza, para saber cuánto debe alejarse la cámara
    parts.forEach((q) => { q.box = new T.Box3().setFromObject(q.obj); });
    pron.scale.y = 1;
    parts.find((q) => q.id === 'pron').box.max.y = ph + 0.8;
    setBlueprint(blueprint);
    document.getElementById('pron-value').textContent = String(Math.round(d.q));
    document.getElementById('pron-name').textContent = d.name;
    document.getElementById('pron-weeks').textContent = String(n);
    canvas.setAttribute('aria-label', `Gráfico 3D de las ventas de ${d.name}. Últimas ${n} semanas: ${d.units.join(', ')} unidades. Pronóstico: ${Math.round(d.q)} unidades.`);
  }

  /* ---------- Vista de plano (solo bordes) ---------- */
  let blueprint = false;
  function setBlueprint(on) {
    blueprint = on;
    if (!chart) return;
    chart.traverse((o) => {
      if (o.userData && o.userData.mesh) {
        o.userData.mesh.visible = !on;
        o.userData.edges.visible = on;
      }
    });
  }
  btnBlue.addEventListener('click', () => {
    setBlueprint(!blueprint);
    btnBlue.setAttribute('aria-pressed', String(blueprint));
  });

  /* ---------- Sonido (se crea con código, sin archivos) ---------- */
  let audio = null, soundOn = false;
  function tone(freq, dur, vol) {
    if (!soundOn || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + dur);
  }
  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    if (soundOn) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { audio = audio || new AC(); audio.resume(); }
      tone(660, 0.18, 0.08);
    }
    btnSound.setAttribute('aria-pressed', String(soundOn));
  });

  /* ---------- Mantener presionado para predecir ---------- */
  let holding = false, hold = 0, done = false, lastNotch = 0;
  const start = (e) => {
    if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (holding) return;
    if (done) { hold = 0; done = false; lastNotch = 0; }
    holding = true;
  };
  const stop = () => { holding = false; };
  holdBtn.addEventListener('pointerdown', start);
  holdBtn.addEventListener('keydown', start);
  ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach((ev) => holdBtn.addEventListener(ev, stop));
  holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- Girar y acercar (mouse, botones, flechas, W y S) ---------- */
  const view = { yaw: 0, pitch: 0, zoom: 1 };
  let screenBox = null;   // dónde está dibujado el gráfico
  const orbit = window.Orbit(canvas, view, {
    min: 0.6, max: 2.2,
    isOver: (x, y) => screenBox && x >= screenBox.x0 && x <= screenBox.x1 && y >= screenBox.y0 && y <= screenBox.y1,
  });
  document.getElementById('btn-in').addEventListener('click', () => orbit.zoom(1.2));
  document.getElementById('btn-out').addEventListener('click', () => orbit.zoom(1 / 1.2));
  document.getElementById('btn-center').addEventListener('click', () => orbit.reset());

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  /* ---------- Etiquetas en dos columnas ---------- */
  const svg = labelsBox.querySelector('svg');
  const tags = PIEZAS.map((p) => {
    const el = document.createElement('div');
    el.className = 'tag3d tag3d-' + p.col;
    el.innerHTML = `<b>${p.titulo}</b><span>${p.texto}</span>`;
    labelsBox.appendChild(el);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    svg.appendChild(line);
    return { p, el, line };
  });
  const v = new T.Vector3();
  function placeLabels(alpha) {
    labelsBox.style.opacity = alpha.toFixed(2);
    labelsBox.style.visibility = alpha < 0.02 ? 'hidden' : 'visible';
    if (alpha < 0.02) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const cols = { izq: [], der: [] };
    tags.forEach((t) => {
      const part = parts.find((q) => q.id === t.p.id);
      v.copy(part.anchor).add(part.obj.position).project(camera);
      v.x = Math.max(-0.96, Math.min(0.96, v.x));
      v.y = Math.max(-0.96, Math.min(0.96, v.y));
      cols[t.p.col].push({ t, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h });
    });
    Object.keys(cols).forEach((col) => {
      let last = Math.max(56, area.y0);
      cols[col].sort((a, b) => a.y - b.y).forEach((c) => {
        const el = c.t.el;
        const y = Math.max(56, Math.min(h - el.offsetHeight - 10, Math.max(last, c.y - 20)));
        last = y + el.offsetHeight + 12;
        const left = col === 'izq' ? Math.max(12, w * 0.04) : w - Math.max(12, w * 0.04) - el.offsetWidth;
        el.style.transform = `translate(${left}px, ${y}px)`;
        const edge = col === 'izq' ? left + el.offsetWidth + 6 : left - 6;
        c.t.line.setAttribute('points', `${edge},${y + 16} ${edge + (col === 'izq' ? 18 : -18)},${y + 16} ${c.x},${c.y}`);
      });
    });
  }

  /* ---------- Recorrido ---------- */
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;

  function progress() {
    const r = story.getBoundingClientRect();
    const span = r.height - canvas.clientHeight;
    return span > 0 ? clamp(-r.top / span) : 0;
  }
  function shot(p) {
    let i = 0;
    while (i < CUES.length - 2 && p > CUES[i + 1].at) i++;
    const a = CUES[i], b = CUES[i + 1];
    const t = smooth(((p - a.at) / (b.at - a.at) - 0.15) / 0.7);
    const out = {};
    Object.keys(a).forEach((k) => { out[k] = lerp(a[k], b[k], t); });
    return out;
  }

  /* Zona libre de la pantalla (sin texto) donde se dibuja el gráfico */
  function region(p) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const seen = Math.min(h, window.innerHeight - Math.max(0, canvas.getBoundingClientRect().top));
    const i = Math.round(p * (beats.length - 1));
    const beat = beats[i], copy = beat.querySelector('.beat-copy');
    const c = copy.getBoundingClientRect(), t0 = canvas.getBoundingClientRect().top;
    const top = beat.classList.contains('beat-top');
    const mobile = w < 821;
    let x0 = 16, x1 = w - 16, y0 = 60, y1 = seen - 20;
    if (top) {
      y0 = Math.max(60, Math.min(h * 0.5, c.bottom - t0 + 22));
      if (!mobile) { const col = Math.min(250, w * 0.2); x0 = col; x1 = w - col; }
    } else if (mobile) {
      y1 = Math.min(y1, Math.max(h * 0.4, c.top - t0 - 10));
    } else if (beat.classList.contains('beat-right')) {
      x1 = c.left - 24;
    } else {
      x0 = c.right + 24;
    }
    if (y1 - y0 < 110) y1 = y0 + 110;
    return { x0, x1, y0, y1 };
  }

  const now = { giro: CUES[0].giro, alto: CUES[0].alto, separar: 0 };
  let area = null, last = performance.now();
  const box = new T.Box3(), tmp = new T.Box3(), center = new T.Vector3(), corner = new T.Vector3();
  const fwd = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
  const corners = [];

  function frame(ms) {
    const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000));
    last = ms;
    const p = progress();
    const want = shot(p);
    const k = reduced ? 1 : 1 - Math.pow(0.002, dt);
    Object.keys(now).forEach((n) => { now[n] = lerp(now[n], want[n], k); });

    // Mantener presionado
    if (holding && !done) {
      hold = clamp(hold + dt / 1.4);
      const notch = Math.floor(hold * 8);
      if (notch > lastNotch) { lastNotch = notch; tone(280 + notch * 55, 0.09, 0.06); }
      if (hold >= 1) { done = true; tone(880, 0.5, 0.1); tone(1320, 0.7, 0.06); }
    } else if (!done) {
      hold = clamp(hold - dt / 0.6);
      lastNotch = Math.floor(hold * 8);
    }
    holdBtn.style.setProperty('--p', hold.toFixed(3));
    holdBtn.classList.toggle('done', done);
    story.classList.toggle('predicted', done);

    // El pronóstico crece al presionar o al bajar por la página
    const shown = Math.max(smooth(hold), smooth((p - 0.1) / 0.14));
    const grow = Math.max(0.04, shown);
    pron.scale.y = grow;
    pron.position.set(pron.userData.x, pron.userData.h * grow / 2, 0);
    pronLink.visible = shown > 0.96;

    // Piezas: se separan y se vuelven a armar
    box.makeEmpty();
    corners.length = 0;
    parts.forEach((q) => {
      const t = smooth((now.separar - (1 - q.order) * 0.42) / 0.58);
      q.obj.position.set(0, 0, 0).addScaledVector(q.lift, t);
      tmp.copy(q.box).translate(q.obj.position);
      box.union(tmp);
      for (let n = 0; n < 8; n++) {
        corners.push(new T.Vector3(n & 1 ? tmp.max.x : tmp.min.x, n & 2 ? tmp.max.y : tmp.min.y, n & 4 ? tmp.max.z : tmp.min.z));
      }
    });
    box.getCenter(center);

    // Cámara: se aleja justo lo necesario para que todo quepa en la zona libre
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const goal = region(p);
    if (!area || reduced) area = Object.assign({}, goal);
    else Object.keys(goal).forEach((n) => { area[n] = lerp(area[n], goal[n], k); });
    const yaw = (now.giro * Math.PI) / 180 + view.yaw;
    const pitch = Math.max(-1.45, Math.min(1.45, (now.alto * Math.PI) / 180 + view.pitch));
    fwd.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    up.crossVectors(right, fwd);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const tanY = tan * (area.y1 - area.y0) / h * 0.94;
    const tanX = tan * camera.aspect * (area.x1 - area.x0) / w * 0.94;
    let dist = 6;
    corners.forEach((c) => {
      corner.copy(c).sub(center);
      const depth = corner.dot(fwd);
      dist = Math.max(dist, Math.abs(corner.dot(right)) / tanX - depth, Math.abs(corner.dot(up)) / tanY - depth);
    });
    dist /= view.zoom;
    camera.position.copy(center).addScaledVector(fwd, -dist);
    camera.lookAt(center);
    camera.setViewOffset(w, h, w / 2 - (area.x0 + area.x1) / 2, h / 2 - (area.y0 + area.y1) / 2, w, h);
    camera.updateMatrixWorld();

    screenBox = { x0: w, y0: h, x1: 0, y1: 0 };
    corners.forEach((c) => {
      corner.copy(c).project(camera);
      const x = (corner.x + 1) / 2 * w, y = (1 - corner.y) / 2 * h;
      screenBox.x0 = Math.min(screenBox.x0, x); screenBox.x1 = Math.max(screenBox.x1, x);
      screenBox.y0 = Math.min(screenBox.y0, y); screenBox.y1 = Math.max(screenBox.y1, y);
    });

    placeLabels(smooth((now.separar - 0.6) / 0.35));
    beats.forEach((el) => {
      const r = el.getBoundingClientRect();
      const mid = Math.abs(r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      el.classList.toggle('on', mid < 0.52);
    });
    renderer.render(scene, camera);
  }

  /* Solo dibuja cuando la portada está a la vista (ahorra batería) */
  let running = false;
  function check() {
    const visible = !document.getElementById('view-inicio').hidden && !document.hidden &&
      story.getBoundingClientRect().bottom > 0;
    if (visible && !running) {
      build(); resize();
      running = true;
      last = performance.now();
      renderer.setAnimationLoop(frame);
    } else if (!visible && running) {
      running = false; holding = false;
      renderer.setAnimationLoop(null);
    }
  }
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(check, 0));
  document.addEventListener('visibilitychange', check);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); fail(); });

  function boot() { build(); resize(); check(); story.classList.add('ready'); }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();
