/* ==========================================================================
   EcoBusiness AI - Todos los gráficos en 3D (con botón para volver a 2D)
   Toma los mismos datos que los gráficos planos de charts.js.
   ========================================================================== */
(function () {
  'use strict';
  const T = window.THREE, C = window.Charts;
  if (!T || !C) return;

  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }

  const W = 10, H = 5.2;
  const box = new T.BoxGeometry(1, 1, 1), ball = new T.SphereGeometry(1, 16, 12), cyl = new T.CylinderGeometry(1, 1, 1, 10);
  const cache = {};
  const mat = (color, opacity) => {
    const k = color + '|' + (opacity || 1);
    return cache[k] || (cache[k] = new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1, transparent: !!opacity, opacity: opacity || 1, side: T.DoubleSide, depthWrite: !opacity }));
  };

  /* ---------- Piezas básicas ---------- */
  function add(g, geo, material, pos, scale) {
    const m = new T.Mesh(geo, material);
    m.position.set(...pos);
    if (scale) m.scale.set(...scale);
    g.add(m);
    return m;
  }
  function rod(g, a, b, r, color) {
    const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), len = d.length();
    if (len < 1e-5) return;
    const m = add(g, cyl, mat(color), [0, 0, 0], [r, len, r]);
    m.position.copy(va).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  }
  function dashed(g, a, b, r, color) {
    const n = 14;
    const at = (t) => a.map((v, i) => v + (b[i] - v) * t);
    for (let i = 0; i < n; i++) rod(g, at(i / n), at((i + 0.55) / n), r, color);
  }
  /* Texto que siempre mira hacia la cámara */
  function text(g, str, pos, color, size, anchor) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const font = '700 44px "Plus Jakarta Sans", Arial, sans-serif';
    x.font = font;
    c.width = Math.ceil(x.measureText(str).width) + 12; c.height = 60;
    x.font = font; x.fillStyle = color; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = '#ffffff'; x.strokeText(str, 6, 31); x.fillText(str, 6, 31);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false }));
    const h = size || 0.36;
    s.scale.set(h * c.width / c.height, h, 1);
    s.center.set(anchor === undefined ? 0.5 : anchor, 0.5);
    s.position.set(...pos);
    s.renderOrder = 5;
    g.add(s);
  }
  function ticks(min, max, n) {
    const raw = (max - min) / n || 1, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const k = raw / mag, step = (k < 1.5 ? 1 : k < 3 ? 2 : k < 7 ? 5 : 10) * mag;
    const out = [];
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  /* Piso, pared del fondo, cuadrícula y ejes */
  function frame(g, o, x0, x1, y0, y1, depth) {
    const sx = (v) => -W / 2 + ((v - x0) / (x1 - x0)) * W;
    const sy = (v) => ((v - y0) / (y1 - y0)) * H;
    const back = -depth / 2 - 0.25, front = depth / 2 + 0.25;
    add(g, box, mat('#B4CCE4', 0.35), [0, -0.1, 0], [W + 0.6, 0.12, depth + 0.5]);
    add(g, box, mat('#EDF4FE', 0.55), [0, H / 2, back - 0.05], [W + 0.6, H + 0.2, 0.06]);
    const yf = o.yFormat || String, xf = o.xFormat || String;
    ticks(y0, y1, 5).forEach((v) => {
      rod(g, [-W / 2, sy(v), back], [W / 2, sy(v), back], 0.012, '#8DA9CF');
      text(g, String(yf(v)), [-W / 2 - 0.4, sy(v), back], '#51647F', 0.34, 1);
    });
    const xt = o.xTicks || ticks(x0, x1, 7).filter((v) => !o.xInt || Number.isInteger(v));
    xt.forEach((v) => text(g, String(xf(v)), [sx(v), -0.45, front], '#51647F', 0.32));
    if (o.xLabel) text(g, o.xLabel, [0, -1.15, front], '#0B2A52', 0.34);
    if (o.yLabel) text(g, o.yLabel, [-W / 2 - 0.3, H + 0.55, back], '#0B2A52', 0.34, 0);
    return { sx, sy, back, front };
  }
  function markers(g, o, a, top) {
    (o.markers || []).forEach((m, i) => {
      const x = a.sx(m.x);
      dashed(g, [x, 0, a.front], [x, H, a.front], 0.022, m.color);
      if (m.y !== undefined) add(g, ball, mat(m.color), [x, a.sy(m.y), a.front], [0.14, 0.14, 0.14]);
      if (m.label) text(g, m.label, [x, top - i * 0.42, a.front], m.labelColor || m.color, 0.34);
    });
  }

  /* ---------- Cada tipo de gráfico ---------- */
  function lines(g, o) {
    const pts = [];
    o.series.forEach((s) => s.data.forEach((p) => p && Number.isFinite(p[1]) && pts.push(p)));
    if (!pts.length) return false;
    let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
    if (o.xDomain) [x0, x1] = o.xDomain;
    if (x1 === x0) x1 = x0 + 1;
    const y0 = o.yDomain ? o.yDomain[0] : Math.min(0, ...pts.map((p) => p[1]));
    let y1 = o.yDomain ? o.yDomain[1] : Math.max(...pts.map((p) => p[1]));
    if (y1 === y0) y1 = y0 + 1;
    const n = o.series.length, gap = 0.7, depth = Math.max(1.4, n * gap);
    const a = frame(g, o, x0, x1, y0, y1, depth);
    o.series.forEach((s, i) => {
      const z = n > 1 ? depth / 2 - 0.35 - i * (depth - 0.7) / (n - 1) : 0;
      const P = s.data.map((p) => (p && Number.isFinite(p[1]) ? [a.sx(p[0]), a.sy(p[1]), z] : null));
      for (let j = 1; j < P.length; j++) {
        if (!P[j] || !P[j - 1]) continue;
        if (!s.noLine) {
          if (s.dash && P.length < 40) dashed(g, P[j - 1], P[j], 0.04, s.color);
          else if (!s.dash || j % 2) rod(g, P[j - 1], P[j], Math.max(0.035, (s.width || 2.5) * 0.02), s.color);
        }
        if (s.area) {   // relleno bajo la curva
          const floor = a.sy(Math.max(y0, 0)), A = P[j - 1], B = P[j];
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.Float32BufferAttribute([A[0], floor, z, B[0], floor, z, B[0], B[1], z, A[0], floor, z, B[0], B[1], z, A[0], A[1], z], 3));
          geo.computeVertexNormals();
          add(g, geo, mat(s.area, 0.5), [0, 0, 0]).userData.own = true;
        }
      }
      if (s.dots) s.data.forEach((p, j) => {
        if (!P[j]) return;
        const st = s.dotStyle ? s.dotStyle(p, j) : {};
        const r = (st.r || 3.5) * 0.03;
        add(g, ball, mat(st.fill || s.color), P[j], [r, r, r]);
      });
    });
    markers(g, o, a, H + 0.15);
    if (o.cursor) {
      const x = a.sx(o.cursor.x);
      rod(g, [x, 0, a.front], [x, H, a.front], 0.03, o.cursor.color || '#0B2A52');
      (o.cursor.dots || []).forEach((d) => add(g, ball, mat(d.color), [x, a.sy(d.y), a.front], [0.18, 0.18, 0.18]));
    }
    return true;
  }
  function columns(g, o) {
    if (!o.bars || !o.bars.length) return false;
    const x0 = Math.min(...o.bars.map((b) => b.x0)), x1 = Math.max(...o.bars.map((b) => b.x1));
    const y1 = o.yMax || Math.max(...o.bars.map((b) => b.v), ...(o.curve || []).map((p) => p[1]), 1e-9);
    const depth = 1.4;
    const a = frame(g, o, x0, x1, 0, y1, depth);
    o.bars.forEach((b) => {
      const w = a.sx(b.x1) - a.sx(b.x0), h = Math.max(0.01, a.sy(b.v));
      add(g, box, mat(b.color || '#0050C5'), [a.sx(b.x0) + w / 2, h / 2, 0], [w * 0.84, h, Math.min(1.1, Math.max(0.35, w * 1.2))]);
    });
    if (o.curve) for (let i = 1; i < o.curve.length; i++) {
      const p = o.curve[i - 1], q = o.curve[i];
      rod(g, [a.sx(p[0]), a.sy(p[1]), a.front], [a.sx(q[0]), a.sy(q[1]), a.front], 0.045, o.curveColor || '#E8801A');
    }
    markers(g, o, a, H + 0.15);
    return true;
  }
  function interval(g, o) {
    const vals = [o.lo, o.hi, o.mid, o.ref].filter(Number.isFinite);
    let mn = Math.min(...vals), mx = Math.max(...vals);
    const sp = (mx - mn) || 1; mn -= sp * 0.25; mx += sp * 0.25;
    const sx = (v) => -W / 2 + ((v - mn) / (mx - mn)) * W;
    const f = (v) => v.toFixed(1).replace('.', ',');
    add(g, box, mat('#B4CCE4'), [0, 0, 0], [W, 0.12, 0.3]);
    add(g, box, mat('#0050C5', 0.4), [(sx(o.lo) + sx(o.hi)) / 2, 0.4, 0], [Math.max(0.05, sx(o.hi) - sx(o.lo)), 0.7, 1]);
    [o.lo, o.hi].forEach((v) => { add(g, box, mat('#0050C5'), [sx(v), 0.45, 0], [0.12, 0.9, 1.1]); text(g, f(v), [sx(v), 1.35, 0], '#51647F', 0.5); });
    add(g, ball, mat('#0B2A52'), [sx(o.mid), 0.45, 0.55], [0.26, 0.26, 0.26]);
    if (Number.isFinite(o.ref)) {
      dashed(g, [sx(o.ref), -0.2, 0.6], [sx(o.ref), 1.7, 0.6], 0.06, '#E8801A');
      text(g, o.lab || f(o.ref), [sx(o.ref), -0.7, 0.6], '#A84F00', 0.5);
    }
    return true;
  }
  const KINDS = { line: lines, bar: columns, iv: interval };

  /* ---------- Escena de cada gráfico ---------- */
  function dispose(g) {
    g.traverse((n) => {
      if (n.isSprite) { n.material.map.dispose(); n.material.dispose(); }
      if (n.userData.own) n.geometry.dispose();
    });
  }
  function draw(st) {
    const cv = st.canvas, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h || !st.group) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    const cam = st.camera, v = st.view;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const dir = new T.Vector3(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
    const fwd = dir.clone().negate(), right = new T.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)), up = new T.Vector3().crossVectors(right, fwd);
    const tanY = Math.tan((cam.fov * Math.PI) / 360) * 0.95, tanX = tanY * cam.aspect;
    const c = st.bounds.getCenter(new T.Vector3()), p = new T.Vector3(), b = st.bounds;
    let dist = 3;
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
      dist = Math.max(dist, Math.abs(p.dot(right)) / tanX - p.dot(fwd), Math.abs(p.dot(up)) / tanY - p.dot(fwd));
    }
    cam.position.copy(c).addScaledVector(dir, dist / v.zoom);
    cam.lookAt(c);
    renderer.render(st.scene, cam);
    if (cv.width !== Math.round(w * ratio) || cv.height !== Math.round(h * ratio)) { cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio); }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(renderer.domElement, 0, 0, cv.width, cv.height);
  }

  function create(host) {
    const wrap = document.createElement('div');
    wrap.className = 'c3';
    wrap.innerHTML = '<div class="c3-bar"><button type="button" data-a="mode">Ver en 2D</button><span class="c3-zoom"><button type="button" data-a="in" aria-label="Acercar">+</button><button type="button" data-a="out" aria-label="Alejar">−</button><button type="button" data-a="home">Centrar</button></span></div><canvas class="c3-canvas" tabindex="0" role="img"></canvas><p class="c3-help">Arrastra para girar · rueda, ↑ ↓ o W S para acercar</p>';
    const st = { wrap, canvas: wrap.querySelector('canvas'), view: { yaw: -0.28, pitch: 0.22, zoom: 1.08 }, is3d: true, camera: new T.PerspectiveCamera(28, 2, 0.1, 300), scene: new T.Scene() };
    st.scene.add(new T.HemisphereLight('#ffffff', '#8DA9CF', 2.2));
    const light = new T.DirectionalLight('#ffffff', 1.2); light.position.set(-4, 8, 9); st.scene.add(light);
    let pending = false;
    st.redraw = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; draw(st); }); };
    st.orbit = window.Orbit(st.canvas, st.view, { onChange: st.redraw });
    wrap.querySelector('.c3-bar').addEventListener('click', (e) => {
      const a = e.target.dataset.a;
      if (a === 'in') st.orbit.zoom(1.2);
      else if (a === 'out') st.orbit.zoom(1 / 1.2);
      else if (a === 'home') st.orbit.reset();
      else if (a === 'mode') {
        st.is3d = !st.is3d;
        e.target.textContent = st.is3d ? 'Ver en 2D' : 'Ver en 3D';
        wrap.parentElement.classList.toggle('mode3d', st.is3d);
        st.redraw();
      }
    });
    if (window.ResizeObserver) new ResizeObserver(st.redraw).observe(st.canvas);
    return st;
  }

  /* Coloca la versión 3D encima del gráfico plano ya dibujado en "host" */
  function mount(host, kind, o, label) {
    const group = new T.Group();
    if (!KINDS[kind](group, o)) { host.classList.remove('mode3d'); return; }
    const st = host._c3 || (host._c3 = create(host));
    if (st.group) { st.scene.remove(st.group); dispose(st.group); }
    st.group = group;
    st.scene.add(group);
    st.bounds = new T.Box3().setFromObject(group);
    if (kind === 'iv') st.wrap.classList.add('c3-short');
    st.canvas.setAttribute('aria-label', label || 'Gráfico en 3D');
    host.appendChild(st.wrap);
    host.classList.add('chart3d');
    host.classList.toggle('mode3d', st.is3d);
    st.redraw();
  }

  const flatLine = C.lineChart, flatBar = C.barChart;
  C.lineChart = (host, o) => { flatLine(host, o); mount(host, 'line', o, o.label); };
  C.barChart = (host, o) => { flatBar(host, o); mount(host, 'bar', o, o.label); };

  /* Intervalos de confianza: se detectan cuando aparecen en la página.
     La vista elegida se recuerda aunque el cálculo cambie. */
  const memory = new WeakMap();
  new MutationObserver(() => {
    document.querySelectorAll('.iv3d:not(.chart3d)').forEach((el) => {
      const [lo, hi, mid, ref] = el.dataset.iv.split(',').map(Number);
      const keep = el.parentElement && memory.get(el.parentElement);
      if (keep) el._c3 = keep;
      mount(el, 'iv', { lo, hi, mid, ref, lab: el.dataset.lab }, el.querySelector('svg').getAttribute('aria-label'));
      if (el._c3 && el.parentElement) memory.set(el.parentElement, el._c3);
    });
  }).observe(document.getElementById('main'), { childList: true, subtree: true });
})();
