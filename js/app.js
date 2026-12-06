/* ==========================================================================
   EcoBusiness AI - Aplicación (pantallas y datos)
   Los datos se guardan en el navegador (localStorage).
   ========================================================================== */
(function () {
  'use strict';

  const E = window.Engine;
  const C = window.Charts;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));

  /* ------------------------------------------------------------------ *
   *  Utilidades
   * ------------------------------------------------------------------ */
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Formato boliviano: coma decimal y punto de miles (1.000,00).
  function fmt(n, d) {
    d = d === undefined ? 2 : d;
    if (!Number.isFinite(n)) return '—';
    const abs = Math.abs(n);
    const s = abs.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    const out = s.replace(/,/g, '§').replace('.', ',').replace(/§/g, '.');
    const isZero = Number(s.replace(/,/g, '')) === 0;
    return (n < 0 && !isZero ? '−' : '') + out;
  }
  const fmtAuto = (n) => (Number.isInteger(n) ? fmt(n, 0) : fmt(n, 1));
  const fmtPct = (x, d) => fmt(x * 100, d === undefined ? 1 : d) + ' %';
  const fmtSignedPct = (x, d) => (x > 0 ? '+' : '') + fmt(x * 100, d === undefined ? 1 : d) + ' %';
  const num = (el) => (el.value.trim() === '' ? NaN : Number(el.value));
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setVal(el, v) {
    if (!el || document.activeElement === el) return;
    el.value = v === null || v === undefined || Number.isNaN(v) ? '' : String(v);
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ------------------------------------------------------------------ *
   *  Datos: productos de ejemplo (hipotéticos) y almacenamiento
   * ------------------------------------------------------------------ */
  const KEY = 'ecobusiness-ai:v1';
  const mkSales = (arr, flags) =>
    arr.map((u, i) => {
      const w = { units: u, stockout: !!(flags && flags.stockout && flags.stockout.includes(i + 1)), promo: !!(flags && flags.promo && flags.promo.includes(i + 1)) };
      if (flags && flags.prices) w.price = flags.prices[i];
      return w;
    });
  const newSim = () => ({ q0: null, mode: 'assumed', E: 1, p1: null, q1: null, range: 30, cf: 0 });

  function demoProducts() {
    return [
      {
        id: 'demo-a', name: 'Producto A (ejemplo del informe)',
        price: 10, cost: 6, stock: 25, pending: 0, lead: 3, review: 7, reserve: 10,
        sales: mkSales([42, 45, 39, 47, 44, 48, 41, 46, 50, 43, 47, 45]), sim: newSim(),
      },
      {
        id: 'demo-b', name: 'Gaseosa 2 L (ejemplo)',
        price: 8, cost: 5.5, stock: 40, pending: 0, lead: 2, review: 7, reserve: 20,
        sales: mkSales([80, 84, 78, 90, 86, 61, 92, 88, 118, 85, 89, 91, 87, 94], { stockout: [6], promo: [9] }), sim: newSim(),
      },
      {
        id: 'demo-c', name: 'Funda de celular (ejemplo)',
        price: 25, cost: 15, stock: 6, pending: 0, lead: 5, review: 14, reserve: 4,
        sales: mkSales([3, 0, 5, 2, 0, 4, 6, 1, 0, 3, 5, 2, 4]), sim: newSim(),
      },
      {
        id: 'demo-d', name: 'Jugo de caja (precios variados, ejemplo)',
        price: 8, cost: 5, stock: 30, pending: 0, lead: 3, review: 7, reserve: 8,
        sales: mkSales([58, 60, 63, 53, 50, 57, 68, 59, 48, 54, 64, 56, 49, 66],
          { prices: [8, 8, 7.5, 8.5, 9, 8, 7, 8, 9, 8.5, 7.5, 8, 9, 7] }), sim: newSim(),
      },
    ];
  }
  const defaultEco = () => ({ alpha: 0.3, ma: 4, test: 8, adjust: true, method: 'ses' });

  function freshState() {
    return { products: demoProducts(), currentId: 'demo-a', eco: defaultEco() };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || !Array.isArray(s.products) || !s.products.length) return null;
      s.eco = Object.assign(defaultEco(), s.eco || {});
      s.products.forEach((p) => { p.sim = Object.assign(newSim(), p.sim || {}); p.sales = p.sales || []; });
      if (!s.products.find((p) => p.id === s.currentId)) s.currentId = s.products[0].id;
      return s;
    } catch (e) { return null; }
  }
  let state = load() || freshState();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento: la app sigue funcionando */ }
  }
  const cur = () => state.products.find((p) => p.id === state.currentId) || state.products[0];

  /* ------------------------------------------------------------------ *
   *  Pronóstico del producto actual (lo usan EcoPredict y PrecioSmart)
   * ------------------------------------------------------------------ */
  const methodName = (k, r, alpha) => ({
    naive: 'El método ingenuo',
    ma: `El promedio móvil de ${r.n} semanas`,
    ses: `El suavizamiento exponencial (α = ${fmt(alpha, 2)})`,
  }[k]);

  function forecastOf(p) {
    const s = state.eco;
    const r = E.runForecast(p.sales, { alpha: s.alpha, maN: s.ma, test: s.test, adjust: s.adjust });
    if (!r.ok) return { r, ok: false };
    let method = s.method === 'auto' ? r.best : s.method;
    let q = r.next[method];
    if (!Number.isFinite(q)) { method = 'ses'; q = r.next.ses; }
    return { r, ok: true, method, q };
  }

  /* Datos que usa el gráfico 3D de la portada (js/hero3d.js) */
  window.EcoHero = function () {
    const p = cur();
    const f = forecastOf(p);
    if (!f.ok || !Number.isFinite(f.q)) return null;   // con pocos datos se muestra el ejemplo
    return { name: p.name, units: p.sales.slice(-12).map((w) => w.units), q: f.q, price: p.price };
  };

  /* ------------------------------------------------------------------ *
   *  Navegación
   * ------------------------------------------------------------------ */
  const VIEWS = ['inicio', 'registro', 'ecopredict', 'riesgo', 'preciosmart', 'inferencia', 'distribuciones', 'muestreo', 'proyecto'];
  const refreshers = {};
  let activeView = 'inicio';

  function route() {
    const hash = location.hash.replace(/^#/, '') || 'inicio';
    const parts = hash.split('/');
    const view = VIEWS.includes(parts[0]) ? parts[0] : 'inicio';
    const sub = parts[1];
    activeView = view;
    VIEWS.forEach((v) => { $('#view-' + v).hidden = v !== view; });
    $$('#nav a').forEach((a) => {
      if (a.dataset.nav === view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#productbar').hidden = !['registro', 'ecopredict', 'preciosmart', 'riesgo', 'inferencia'].includes(view);
    if (refreshers[view]) refreshers[view]();
    const target = sub && document.getElementById('p-' + sub);
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    } else {
      window.scrollTo(0, 0);
      const h1 = $('#view-' + view + ' h1');
      if (h1) h1.focus({ preventScroll: true });
    }
    if (view === 'proyecto') markToc(sub);
  }

  function markToc(sub) {
    $$('.toc a').forEach((a) => {
      if (sub && a.getAttribute('href') === '#proyecto/' + sub) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  function refreshActive() { if (refreshers[activeView]) refreshers[activeView](); }

  /* ------------------------------------------------------------------ *
   *  Barra de producto
   * ------------------------------------------------------------------ */
  function fillProductSelect() {
    const sel = $('#product-select');
    sel.innerHTML = state.products.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    sel.value = state.currentId;
  }

  function initProductBar() {
    fillProductSelect();
    $('#product-select').addEventListener('change', (e) => {
      state.currentId = e.target.value;
      save();
      refreshActive();
    });
    const dlg = $('#dlg-new');
    $('#btn-new-product').addEventListener('click', () => {
      $('#form-new').reset();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      $('#new-name').focus();
    });
    $('#new-cancel').addEventListener('click', () => dlg.close());
    $('#form-new').addEventListener('submit', () => {
      const name = $('#new-name').value.trim();
      if (!name) return;
      const p = { id: uid(), name, price: 10, cost: 6, stock: 0, pending: 0, lead: 3, review: 7, reserve: 0, sales: [], sim: newSim() };
      state.products.push(p);
      state.currentId = p.id;
      save();
      fillProductSelect();
      toast('Producto creado. Agrega sus ventas semanales.');
      if (location.hash !== '#registro') location.hash = '#registro'; else refreshActive();
    });
  }

  /* ------------------------------------------------------------------ *
   *  INICIO: demostración en vivo
   * ------------------------------------------------------------------ */
  function initHero() {
    const slider = $('#hero-price');
    const host = $('#hero-chart');
    const d = { a: 200, b: 10 };
    const cost = 6;
    const base = E.scenario(d, 10, cost, 0);
    const opt = E.optimalPrices(d, cost);
    const BLUE = '#0050C5';
    const YEL = '#E8801A';
    const YEL_TXT = '#A84F00';
    let P = 10;

    function insight(sc) {
      let s = `A Bs ${fmt(sc.P, 2)} ingresas Bs ${fmt(sc.IT, 0)} y te quedan Bs ${fmt(sc.margin, 0)} después de pagar la mercadería.`;
      if (Math.abs(sc.P - 10) < 1e-9) return s + ' Este es el precio del ejemplo.';
      const dI = sc.IT / base.IT - 1;
      const dM = sc.margin / base.margin - 1;
      s += ` Frente a Bs 10, el ingreso ${dI < 0 ? 'baja' : 'sube'} ${fmt(Math.abs(dI) * 100, 1)} % y el margen ${dM < 0 ? 'baja' : 'sube'} ${fmt(Math.abs(dM) * 100, 1)} %.`;
      if (Math.abs(sc.P - opt.pU) < 1e-9) s += ' Aquí el margen es el más alto.';
      return s;
    }

    function draw() {
      const sc = E.scenario(d, P, cost, 0);
      $('#hero-price-out').textContent = fmt(P, 2);
      $('#r-qty').textContent = fmt(sc.Q, 0);
      $('#r-it').textContent = fmt(sc.IT, 0);
      $('#r-mg').textContent = fmt(sc.margin, 0);
      $('#hero-insight').textContent = Math.abs(P - 10) < 1e-9
        ? 'A Bs 10 el ingreso es el más alto (Bs 1.000), pero el margen todavía puede subir: sigue creciendo hasta Bs 13.'
        : insight(sc);
      const inc = [];
      const mar = [];
      for (let x = 7; x <= 16.001; x += 0.25) {
        const s = E.scenario(d, x, cost, 0);
        inc.push([x, s.IT]);
        mar.push([x, s.margin]);
      }
      C.lineChart(host, {
        theme: 'light', height: 250, xInt: true, yDomain: [0, 1100],
        label: 'Ingreso y margen según el precio de venta, con datos hipotéticos',
        xLabel: 'Precio de venta (Bs)', xFormat: (v) => String(v), yFormat: (v) => fmt(v, 0),
        series: [
          { name: 'Ingreso', color: BLUE, data: inc },
          { name: 'Margen', color: YEL, data: mar },
        ],
        markers: [
          { x: opt.pIT, y: E.scenario(d, opt.pIT, cost, 0).IT, label: 'Ingreso máximo', color: BLUE },
          { x: opt.pU, y: E.scenario(d, opt.pU, cost, 0).margin, label: 'Margen máximo', color: YEL, labelColor: YEL_TXT },
        ],
        cursor: { x: P, color: '#0B2A52', dots: [{ y: sc.IT, color: BLUE }, { y: sc.margin, color: YEL }] },
      });
    }

    let raf = null;
    const stopSweep = () => { if (raf) cancelAnimationFrame(raf); raf = null; };
    slider.addEventListener('input', () => { stopSweep(); P = Number(slider.value); draw(); });
    slider.addEventListener('pointerdown', stopSweep);
    draw();
    initHero.redraw = draw;

    // Un solo movimiento al cargar: el precio sube de Bs 10 a Bs 13 para mostrar el punto del margen.
    if (!reducedMotion()) {
      const from = 10, to = 13, dur = 2200;
      let t0 = null;
      const step = (t) => {
        if (t0 === null) t0 = t + 900; // pequeña pausa inicial
        const k = Math.min(1, Math.max(0, (t - t0) / dur));
        const e = 1 - Math.pow(1 - k, 3);
        P = Math.round((from + (to - from) * e) * 4) / 4;
        slider.value = P;
        draw();
        raf = k < 1 ? requestAnimationFrame(step) : null;
      };
      raf = requestAnimationFrame(step);
    }
  }

  /* ------------------------------------------------------------------ *
   *  REGISTRO
   * ------------------------------------------------------------------ */
  function mountRegistro() {
    const el = $('#view-registro');
    el.innerHTML = `
    <div class="wrap">
      <div class="page-head">
        <h1 tabindex="-1">Registro</h1>
        <p>Anota las ventas de cada semana y los datos de compra del producto. EcoPredict y PrecioSmart usan esta información.</p>
      </div>

      <div class="reg-grid">
        <section class="panel" aria-labelledby="h-ventas">
          <h2 id="h-ventas">Ventas por semana</h2>
          <p class="hint">Marca «Se agotó» si el producto se terminó antes de cerrar la semana, y «Promoción» si bajaste el precio u ofreciste un descuento. Esas semanas no reflejan lo que los clientes querían comprar.</p>
          <div class="table-wrap">
            <table class="ledger" id="ledger">
              <thead><tr><th scope="col">Semana</th><th scope="col">Unidades vendidas</th><th scope="col">Se agotó</th><th scope="col">Promoción</th><th scope="col">Precio (Bs) <span class="badge badge-soft">opcional</span></th><th scope="col"><span class="sr-only">Quitar</span></th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <p id="ledger-summary" class="summary"></p>

          <form id="addweek" class="addweek" autocomplete="off">
            <div class="field">
              <label for="aw-units">Unidades vendidas en la semana nueva</label>
              <input id="aw-units" type="number" min="0" step="any" inputmode="decimal" required>
            </div>
            <label class="check"><input type="checkbox" id="aw-stockout"> Se agotó</label>
            <label class="check"><input type="checkbox" id="aw-promo"> Promoción</label>
            <div class="field">
              <label for="aw-price">Precio de la semana (Bs, opcional)</label>
              <input id="aw-price" type="number" min="0" step="any" inputmode="decimal">
            </div>
            <button class="btn btn-dark" type="submit">Agregar semana</button>
          </form>
          <p class="hint">El precio por semana es opcional. Si lo anotas, la ventana <a href="#inferencia">Inferencia</a> puede comparar semanas y estimar cómo cambian las ventas con el precio.</p>

          <details class="more">
            <summary>Ingresar las ventas día por día</summary>
            <p class="hint">Escribe lo que vendiste cada día. El total pasa solo al formulario de arriba.</p>
            <div class="days">
              ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d, i) => `<div class="field"><label for="day-${i}">${d}</label><input id="day-${i}" class="day" type="number" min="0" step="any" inputmode="decimal"></div>`).join('')}
            </div>
            <p class="summary">Total de la semana: <strong id="days-total">0</strong> unidades</p>
          </details>

          <details class="more">
            <summary>Pegar varias semanas de una vez</summary>
            <p class="hint">Pega una columna de tu planilla o escribe los números separados por comas, espacios o saltos de línea. Cada número será una semana.</p>
            <label for="paste-box" class="sr-only">Ventas semanales separadas por comas o saltos de línea</label>
            <textarea id="paste-box" rows="3" placeholder="42, 45, 39, 47, 44"></textarea>
            <button type="button" class="btn btn-ghost btn-sm" id="paste-add">Agregar estas semanas</button>
          </details>
        </section>

        <div class="reg-side">
          <section class="panel" aria-labelledby="h-datos">
            <h2 id="h-datos">Datos del producto</h2>
            <form id="pform" autocomplete="off" onsubmit="return false">
              <div class="field"><label for="f-name">Nombre</label><input id="f-name" type="text" maxlength="60"></div>
              <div class="field-row">
                <div class="field"><label for="f-price">Precio de venta (Bs)</label><input id="f-price" type="number" min="0" step="any" inputmode="decimal"></div>
                <div class="field"><label for="f-cost">Costo de compra (Bs)</label><input id="f-cost" type="number" min="0" step="any" inputmode="decimal"></div>
              </div>
              <div class="field-row">
                <div class="field"><label for="f-stock">Existencias ahora</label><input id="f-stock" type="number" min="0" step="any" inputmode="decimal"></div>
                <div class="field"><label for="f-pending">Pedidos en camino</label><input id="f-pending" type="number" min="0" step="any" inputmode="decimal"></div>
              </div>
              <div class="field-row">
                <div class="field"><label for="f-lead">Días que tarda el proveedor</label><input id="f-lead" type="number" min="0" step="any" inputmode="decimal"></div>
                <div class="field"><label for="f-review">Cada cuántos días compras</label><input id="f-review" type="number" min="1" step="any" inputmode="decimal"></div>
              </div>
              <div class="field"><label for="f-reserve">Reserva de seguridad (unidades)</label><input id="f-reserve" type="number" min="0" step="any" inputmode="decimal"><p class="hint">Unidades extra que prefieres tener por si vendes más de lo esperado.</p></div>
            </form>
            <button type="button" class="btn btn-danger btn-sm" id="btn-del-product">Eliminar este producto</button>
          </section>

          <section class="panel" aria-labelledby="h-backup">
            <h2 id="h-backup">Copia de seguridad</h2>
            <p class="hint">Tus datos se guardan solo en este navegador. Para verlos en otro dispositivo, descarga una copia y cárgala allá.</p>
            <div class="btn-stack">
              <button type="button" class="btn btn-ghost btn-sm" id="bk-export">Descargar copia (JSON)</button>
              <button type="button" class="btn btn-ghost btn-sm" id="bk-import">Cargar una copia</button>
              <button type="button" class="btn btn-ghost btn-sm" id="bk-csv">Descargar ventas (CSV)</button>
              <button type="button" class="btn btn-ghost btn-sm" id="bk-reset">Volver a los ejemplos</button>
            </div>
            <input type="file" id="bk-file" accept="application/json,.json" hidden>
          </section>
        </div>
      </div>
    </div>`;

    // --- tabla de ventas ---
    const tb = $('#ledger tbody');
    tb.addEventListener('change', (e) => {
      const tr = e.target.closest('tr[data-i]');
      if (!tr) return;
      const s = cur().sales[Number(tr.dataset.i)];
      const f = e.target.dataset.f;
      if (f === 'units') {
        const v = num(e.target);
        if (Number.isFinite(v) && v >= 0) s.units = v; else e.target.value = s.units;
      } else if (f === 'price') {
        const v = num(e.target);
        if (Number.isFinite(v) && v > 0) s.price = v; else { delete s.price; e.target.value = ''; }
      } else s[f] = e.target.checked;
      save();
      renderSummary();
    });
    tb.addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]');
      if (!b) return;
      cur().sales.splice(Number(b.dataset.del), 1);
      save();
      renderLedger();
    });

    $('#addweek').addEventListener('submit', (e) => {
      e.preventDefault();
      const u = num($('#aw-units'));
      if (!Number.isFinite(u) || u < 0) { toast('Escribe un número de unidades igual o mayor que 0.'); return; }
      const wk = { units: u, stockout: $('#aw-stockout').checked, promo: $('#aw-promo').checked };
      const pw = num($('#aw-price'));
      if (Number.isFinite(pw) && pw > 0) wk.price = pw;
      cur().sales.push(wk);
      save();
      e.target.reset();
      $$('.day').forEach((d) => { d.value = ''; });
      $('#days-total').textContent = '0';
      renderLedger();
      $('#aw-units').focus();
    });

    $$('.day').forEach((inp) => inp.addEventListener('input', () => {
      const total = $$('.day').reduce((s, d) => s + (Number(d.value) || 0), 0);
      $('#days-total').textContent = fmtAuto(total);
      $('#aw-units').value = total;
    }));

    $('#paste-add').addEventListener('click', () => {
      const nums = ($('#paste-box').value.match(/\d+(?:[.,]\d+)?/g) || []).map((t) => Number(t.replace(',', '.')));
      if (!nums.length) { toast('No encontré números. Escríbelos separados por comas o saltos de línea.'); return; }
      nums.forEach((u) => cur().sales.push({ units: u, stockout: false, promo: false }));
      $('#paste-box').value = '';
      save();
      renderLedger();
      toast(`Se agregaron ${nums.length} semanas.`);
    });

    // --- datos del producto ---
    const map = { 'f-price': 'price', 'f-cost': 'cost', 'f-stock': 'stock', 'f-pending': 'pending', 'f-lead': 'lead', 'f-review': 'review', 'f-reserve': 'reserve' };
    Object.keys(map).forEach((id) => {
      $('#' + id).addEventListener('change', (e) => {
        const v = num(e.target);
        if (Number.isFinite(v) && v >= 0) { cur()[map[id]] = v; save(); } else e.target.value = cur()[map[id]];
      });
    });
    $('#f-name').addEventListener('change', (e) => {
      const n = e.target.value.trim();
      if (n) { cur().name = n; save(); fillProductSelect(); } else e.target.value = cur().name;
    });

    $('#btn-del-product').addEventListener('click', () => {
      if (state.products.length <= 1) { toast('Debe quedar al menos un producto.'); return; }
      if (!confirm(`¿Eliminar «${cur().name}» y todas sus ventas?`)) return;
      state.products = state.products.filter((p) => p.id !== state.currentId);
      state.currentId = state.products[0].id;
      save();
      fillProductSelect();
      refreshActive();
      toast('Producto eliminado.');
    });

    // --- copias de seguridad ---
    const download = (name, text, type) => {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    $('#bk-export').addEventListener('click', () => {
      download('ecobusiness-ai-copia.json', JSON.stringify(state, null, 2), 'application/json');
      toast('Copia descargada.');
    });
    $('#bk-csv').addEventListener('click', () => {
      const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
      const rows = ['producto,semana,unidades,se_agoto,promocion'];
      state.products.forEach((p) => p.sales.forEach((s, i) => rows.push([q(p.name), i + 1, s.units, s.stockout ? 1 : 0, s.promo ? 1 : 0].join(','))));
      download('ecobusiness-ai-ventas.csv', rows.join('\n'), 'text/csv;charset=utf-8');
    });
    $('#bk-import').addEventListener('click', () => $('#bk-file').click());
    $('#bk-file').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const s = JSON.parse(rd.result);
          if (!s || !Array.isArray(s.products) || !s.products.length) throw new Error('formato');
          s.products.forEach((p) => {
            if (!p.id || typeof p.name !== 'string' || !Array.isArray(p.sales)) throw new Error('formato');
            p.sim = Object.assign(newSim(), p.sim || {});
          });
          s.eco = Object.assign(defaultEco(), s.eco || {});
          if (!s.products.find((p) => p.id === s.currentId)) s.currentId = s.products[0].id;
          state = s;
          save();
          fillProductSelect();
          refreshActive();
          toast('Copia cargada.');
        } catch (err) {
          toast('Ese archivo no es una copia válida de EcoBusiness AI.');
        }
        e.target.value = '';
      };
      rd.readAsText(f);
    });
    $('#bk-reset').addEventListener('click', () => {
      if (!confirm('Esto reemplaza todos tus productos por los tres ejemplos. ¿Continuar?')) return;
      state = freshState();
      save();
      fillProductSelect();
      refreshActive();
      toast('Se restauraron los ejemplos.');
    });
  }

  function renderSummary() {
    const p = cur();
    const n = p.sales.length;
    const el = $('#ledger-summary');
    if (!n) { el.textContent = ''; return; }
    const avg = E.mean(p.sales.map((s) => s.units));
    const so = p.sales.filter((s) => s.stockout).length;
    const pr = p.sales.filter((s) => s.promo).length;
    let t = `Tienes ${n} ${n === 1 ? 'semana registrada' : 'semanas registradas'}. Promedio: ${fmtAuto(avg)} unidades por semana. Semanas en que se agotó: ${so}. Semanas con promoción: ${pr}.`;
    if (n < 10) t += ` Para pronosticar con más confianza se recomiendan entre 10 y 15 semanas. La ventana <a href="#muestreo">Muestreo</a> calcula cuántas hacen falta según el error que aceptes.`;
    el.innerHTML = t;
  }

  function renderLedger() {
    const p = cur();
    const tb = $('#ledger tbody');
    tb.innerHTML = p.sales.length
      ? p.sales.map((s, i) => `
        <tr data-i="${i}">
          <th scope="row">${i + 1}</th>
          <td><input class="cell" type="number" min="0" step="any" inputmode="decimal" value="${s.units}" data-f="units" aria-label="Unidades vendidas en la semana ${i + 1}"></td>
          <td><input type="checkbox" data-f="stockout" ${s.stockout ? 'checked' : ''} aria-label="Semana ${i + 1}: se agotó el producto"></td>
          <td><input type="checkbox" data-f="promo" ${s.promo ? 'checked' : ''} aria-label="Semana ${i + 1}: hubo promoción"></td>
          <td><input class="cell" type="number" min="0" step="any" inputmode="decimal" value="${Number.isFinite(s.price) ? s.price : ''}" data-f="price" placeholder="—" aria-label="Precio de venta de la semana ${i + 1} (opcional)"></td>
          <td><button type="button" class="link-btn" data-del="${i}" aria-label="Quitar la semana ${i + 1}">Quitar</button></td>
        </tr>`).join('')
      : '<tr><td colspan="6" class="empty">Aún no hay semanas. Agrega la primera con el formulario de abajo.</td></tr>';
    renderSummary();
  }

  function refreshRegistro() {
    const p = cur();
    $('#product-select').value = state.currentId;
    setVal($('#f-name'), p.name);
    setVal($('#f-price'), p.price);
    setVal($('#f-cost'), p.cost);
    setVal($('#f-stock'), p.stock);
    setVal($('#f-pending'), p.pending);
    setVal($('#f-lead'), p.lead);
    setVal($('#f-review'), p.review);
    setVal($('#f-reserve'), p.reserve);
    renderLedger();
  }

  /* ------------------------------------------------------------------ *
   *  ECOPREDICT
   * ------------------------------------------------------------------ */
  const COL = { sales: '#0B2A52', naive: '#8A9AB0', ma: '#1A9E7C', ses: '#0050C5', alert: '#C7351F', tag: '#E8801A' };

  function mountEco() {
    const el = $('#view-ecopredict');
    el.innerHTML = `
    <div class="wrap">
      <div class="page-head">
        <h1 tabindex="-1">EcoPredict</h1>
        <p>Calcula cuántas unidades venderás la próxima semana y cuánto te conviene comprar.</p>
      </div>
      <div id="eco-empty" class="panel empty-state" hidden>
        <h2>Faltan ventas para pronosticar</h2>
        <p>Necesitas al menos 2 semanas registradas para este producto.</p>
        <a class="btn btn-dark" href="#registro">Ir al Registro</a>
      </div>

      <div id="eco-body">
        <div class="eco-top">
          <section class="panel forecast-panel" aria-labelledby="h-forecast">
            <h2 id="h-forecast">Ventas esperadas la próxima semana</h2>
            <div class="forecast-row">
              <div class="pricetag pricetag-lg" id="eco-tag" aria-live="polite"><span id="eco-q">0</span><span class="cur">unidades</span></div>
              <p id="eco-verdict" class="verdict"></p>
            </div>
            <p id="eco-range" class="range-note"></p>
            <fieldset class="seg">
              <legend>Método que usas para el pronóstico</legend>
              <label><input type="radio" name="eco-method" value="ses"><span>Suavizamiento exponencial</span></label>
              <label><input type="radio" name="eco-method" value="ma"><span>Promedio móvil</span></label>
              <label><input type="radio" name="eco-method" value="naive"><span>Ingenuo</span></label>
              <label><input type="radio" name="eco-method" value="auto"><span>El de menor error</span></label>
            </fieldset>
            <ul id="eco-alerts" class="alerts"></ul>
          </section>

          <section class="panel" aria-labelledby="h-controls">
            <h2 id="h-controls">Ajustes del cálculo</h2>
            <div class="field">
              <label for="eco-alpha">Peso de lo reciente (α): <output id="eco-alpha-out"></output></label>
              <input id="eco-alpha" class="range range-light" type="range" min="0.05" max="0.95" step="0.05">
              <p class="hint">Más alto: el pronóstico reacciona rápido a las últimas semanas. Más bajo: es más estable.</p>
            </div>
            <div class="field-row">
              <div class="field"><label for="eco-ma">Semanas del promedio móvil</label><input id="eco-ma" type="number" min="2" max="8" step="1" inputmode="numeric"></div>
              <div class="field"><label for="eco-test">Semanas de prueba</label><input id="eco-test" type="number" min="3" max="12" step="1" inputmode="numeric"></div>
            </div>
            <p class="hint">Las semanas de prueba son las últimas semanas, que se usan para medir cuánto se equivoca cada método.</p>
            <label class="check"><input type="checkbox" id="eco-adjust"> Corregir semanas con faltante o promoción</label>
            <p class="hint">Si el producto se agotó o estuvo en promoción, esa semana se reemplaza por el promedio de semanas normales anteriores.</p>
          </section>
        </div>

        <section class="panel" aria-labelledby="h-chart">
          <h2 id="h-chart">Ventas y pronósticos semana a semana</h2>
          <ul class="legend" id="eco-legend"></ul>
          <div id="eco-chart" class="chart" style="min-height:320px"></div>
        </section>

        <div class="eco-bottom">
          <section class="panel" aria-labelledby="h-errors">
            <h2 id="h-errors">¿Cuánto se equivoca cada método?</h2>
            <div class="table-wrap">
              <table class="ledger" id="eco-errors">
                <thead><tr><th scope="col">Método</th><th scope="col" class="num">MAE</th><th scope="col" class="num">Sesgo</th><th scope="col" class="num">WAPE</th><th scope="col" class="num">MASE</th></tr></thead>
                <tbody></tbody>
              </table>
            </div>
            <p id="eco-errors-note" class="summary"></p>
            <dl class="gloss">
              <div><dt>MAE</dt><dd>Cuántas unidades te equivocas por semana, en promedio.</dd></div>
              <div><dt>Sesgo</dt><dd>Si es positivo, el método se queda corto: pronostica menos de lo que vendes.</dd></div>
              <div><dt>WAPE</dt><dd>El error como porcentaje de lo vendido.</dd></div>
              <div><dt>MASE</dt><dd>Si es menor que 1, el método supera al ingenuo.</dd></div>
            </dl>
          </section>

          <section class="panel" aria-labelledby="h-buy">
            <h2 id="h-buy">Cuánto comprar</h2>
            <div class="field-row field-row-3">
              <div class="field"><label for="b-lead">Días que tarda el proveedor</label><input id="b-lead" type="number" min="0" step="any" inputmode="decimal"></div>
              <div class="field"><label for="b-review">Cada cuántos días compras</label><input id="b-review" type="number" min="1" step="any" inputmode="decimal"></div>
              <div class="field"><label for="b-reserve">Reserva (unidades)</label><input id="b-reserve" type="number" min="0" step="any" inputmode="decimal"></div>
            </div>
            <div class="field-row">
              <div class="field"><label for="b-stock">Existencias ahora</label><input id="b-stock" type="number" min="0" step="any" inputmode="decimal"></div>
              <div class="field"><label for="b-pending">Pedidos en camino</label><input id="b-pending" type="number" min="0" step="any" inputmode="decimal"></div>
            </div>
            <div class="buy-result">
              <div class="pricetag" id="buy-tag"><span class="tag-label">Compra sugerida</span><span id="buy-units">0</span><span class="cur">unidades</span></div>
              <ul class="buy-lines" id="buy-lines"></ul>
            </div>
            <p class="hint">Es una referencia: tú conservas la decisión final sobre la compra.</p>
            <a class="btn btn-dark" href="#preciosmart" id="to-price">Simular precios con este pronóstico</a>
          </section>
        </div>
      </div>
    </div>`;

    const s = state.eco;
    $('#eco-alpha').addEventListener('input', (e) => { s.alpha = Number(e.target.value); save(); refreshEco(); });
    $('#eco-ma').addEventListener('change', (e) => {
      const v = Math.round(num(e.target));
      s.ma = Number.isFinite(v) ? Math.min(8, Math.max(2, v)) : s.ma; save(); refreshEco();
    });
    $('#eco-test').addEventListener('change', (e) => {
      const v = Math.round(num(e.target));
      s.test = Number.isFinite(v) ? Math.min(12, Math.max(3, v)) : s.test; save(); refreshEco();
    });
    $('#eco-adjust').addEventListener('change', (e) => { s.adjust = e.target.checked; save(); refreshEco(); });
    $$('input[name="eco-method"]').forEach((r) => r.addEventListener('change', () => { s.method = r.value; save(); refreshEco(); }));

    const bmap = { 'b-lead': 'lead', 'b-review': 'review', 'b-reserve': 'reserve', 'b-stock': 'stock', 'b-pending': 'pending' };
    Object.keys(bmap).forEach((id) => $('#' + id).addEventListener('input', (e) => {
      const v = num(e.target);
      if (Number.isFinite(v) && v >= 0) { cur()[bmap[id]] = v; save(); refreshEco(); }
    }));
    $('#to-price').addEventListener('click', () => { cur().sim.q0 = null; save(); });
  }

  function refreshEco() {
    const p = cur();
    const s = state.eco;
    $('#product-select').value = state.currentId;
    const fc = forecastOf(p);
    $('#eco-empty').hidden = fc.ok;
    $('#eco-body').hidden = !fc.ok;
    if (!fc.ok) return;
    const { r, method, q } = fc;

    // ajustes
    setVal($('#eco-alpha'), s.alpha);
    $('#eco-alpha-out').textContent = fmt(s.alpha, 2);
    setVal($('#eco-ma'), s.ma);
    setVal($('#eco-test'), s.test);
    $('#eco-adjust').checked = s.adjust;
    $$('input[name="eco-method"]').forEach((x) => { x.checked = x.value === s.method; });
    setVal($('#b-lead'), p.lead); setVal($('#b-review'), p.review); setVal($('#b-reserve'), p.reserve);
    setVal($('#b-stock'), p.stock); setVal($('#b-pending'), p.pending);

    // pronóstico y veredicto
    $('#eco-q').textContent = fmt(Math.round(q), 0);
    const er = r.errors[method];
    let v = '';
    if (Number.isFinite(er.mae)) {
      v += `${methodName(method, r, s.alpha)} se equivoca en promedio ${fmt(er.mae, 1)} unidades por semana (${fmtPct(er.wape)} de lo vendido) en las últimas ${r.testWeeks} semanas evaluadas. `;
      if (method !== 'naive') {
        v += er.mase < 1
          ? `Supera al método ingenuo, que se equivoca ${fmt(r.errors.naive.mae, 1)}. `
          : 'No supera al método ingenuo en estas semanas, así que por ahora no aporta valor extra. ';
      }
      if (r.best !== method) {
        v += `El de menor error es ${methodName(r.best, r, s.alpha).toLowerCase()}${r.nearTie ? ', pero la diferencia es pequeña y con tan pocas semanas no es concluyente' : ''}.`;
      } else if (r.nearTie) {
        v += 'La diferencia con el segundo método es pequeña; con tan pocas semanas no es concluyente.';
      }
    } else {
      v = 'No hay semanas suficientes para medir el error. Agrega más ventas o reduce las semanas de prueba.';
    }
    $('#eco-verdict').textContent = v.trim();
    (function () {
      const S = window.Stats;
      const em = r.idx.map((i) => r.raw[i] - r.f[method][i]);
      const el = $('#eco-range');
      if (em.length >= 3 && S) {
        const sig = S.sd(em);
        const z = S.zCrit(0.8);
        el.innerHTML = `Rango probable (cerca de 8 de cada 10 veces): entre <strong>${fmt(Math.max(0, q - z * sig), 0)}</strong> y <strong>${fmt(q + z * sig, 0)}</strong> unidades. Sale del error que tuvo el método en las semanas de prueba. <a href="#riesgo">Calcular la reserva en Riesgo</a>`;
      } else el.textContent = '';
    })();

    // avisos
    const al = [];
    const N = r.N;
    if (N < 10) al.push(`Tienes ${N} semanas. Para estos métodos se recomiendan entre 10 y 15 por producto; el pronóstico es menos confiable.`);
    if (r.testWeeks > 0 && r.testWeeks < 3) al.push(`Solo se pudieron evaluar ${r.testWeeks} semanas. Agrega más historial o sube las semanas de prueba.`);
    const flagged = p.sales.filter((x) => x.stockout || x.promo).length;
    if (flagged && s.adjust) al.push(`Se corrigieron ${flagged} semanas con faltante o promoción para calcular el nivel habitual. Esas semanas no se usan para medir el error.`);
    if (flagged && !s.adjust) al.push('Hay semanas con faltante o promoción sin corregir. Sus ventas pueden confundir al pronóstico.');
    const zeros = p.sales.filter((x) => x.units === 0).length;
    if (zeros / N >= 0.3) al.push('Más de la tercera parte de las semanas tienen cero ventas. Con ventas esporádicas el pronóstico semanal es poco fiable; el informe propone, para versiones futuras, métodos para demanda intermitente.');
    $('#eco-alerts').innerHTML = al.map((t) => `<li>${esc(t)}</li>`).join('');

    // gráfico
    const toData = (arr, nextVal) => {
      const d = arr.map((y, i) => (y === null || !Number.isFinite(y) ? null : [i + 1, y]));
      if (Number.isFinite(nextVal)) d.push([N + 1, nextVal]);
      return d;
    };
    const lw = (k) => (k === method ? 3.2 : 1.8);
    const allVals = r.raw.concat(['naive', 'ma', 'ses'].flatMap((k) => r.f[k].filter((v) => Number.isFinite(v))));
    const lo = Math.min(...allVals);
    const hi = Math.max(...allVals);
    const weekTicks = N + 1 <= 15 ? Array.from({ length: N + 1 }, (_, i) => i + 1) : undefined;
    C.lineChart($('#eco-chart'), {
      height: 320, xInt: true, xLabel: 'Semana', yLabel: 'Unidades',
      label: `Ventas semanales de ${p.name} y pronósticos de tres métodos`,
      xFormat: (x) => String(x), yFormat: (x) => fmt(x, 0),
      xDomain: [1, N + 1], xTicks: weekTicks,
      yDomain: [Math.max(0, Math.floor(lo * 0.75)), hi * 1.08],
      series: [
        { name: 'Ingenuo', color: COL.naive, width: lw('naive'), dash: '5 4', data: toData(r.f.naive, r.next.naive) },
        { name: 'Promedio móvil', color: COL.ma, width: lw('ma'), data: toData(r.f.ma, r.next.ma) },
        { name: 'Suavizamiento', color: COL.ses, width: lw('ses'), data: toData(r.f.ses, r.next.ses) },
        {
          name: 'Ventas reales', color: COL.sales, width: 2.4, dots: true,
          data: r.raw.map((y, i) => [i + 1, y]),
          dotStyle: (pt, i) => {
            const sl = p.sales[i];
            if (sl.stockout) return { fill: COL.alert, r: 5.5, stroke: '#fff' };
            if (sl.promo) return { fill: COL.tag, r: 5.5, stroke: COL.sales, sw: 1.8 };
            return { fill: COL.sales, r: 3.5, stroke: '#fff' };
          },
        },
        { name: 'Pronóstico elegido', color: COL.tag, dots: true, data: [[N + 1, q]], dotStyle: () => ({ r: 8, fill: COL.tag, stroke: COL.sales, sw: 2.5 }) },
      ],
      markers: r.testWeeks ? [{ x: r.start + 0.5, label: 'Semanas de prueba', color: '#51647F', bottom: true }] : [],
      hoverTitle: (x) => (x > N ? `Semana ${x} (pronóstico)` : `Semana ${x}`),
      hoverValue: (name, y) => fmt(y, 1) + ' u.',
    });
    $('#eco-legend').innerHTML = `
      <li><i style="background:${COL.sales}"></i>Ventas reales</li>
      <li><i class="dot-red"></i>Se agotó</li>
      <li><i class="dot-yellow"></i>Promoción</li>
      <li><i style="background:${COL.naive}"></i>Ingenuo</li>
      <li><i style="background:${COL.ma}"></i>Promedio móvil de ${r.n} semanas</li>
      <li><i style="background:${COL.ses}"></i>Suavizamiento (α = ${fmt(s.alpha, 2)})</li>`;

    // tabla de errores
    const names = { naive: 'Ingenuo', ma: `Promedio móvil (${r.n})`, ses: `Suavizamiento (α = ${fmt(s.alpha, 2)})` };
    $('#eco-errors tbody').innerHTML = ['naive', 'ma', 'ses'].map((k) => {
      const e = r.errors[k];
      return `<tr${k === r.best ? ' class="best"' : ''}>
        <th scope="row">${esc(names[k])}${k === r.best ? ' <span class="badge">menor error</span>' : ''}</th>
        <td class="num">${fmt(e.mae, 2)}</td><td class="num">${fmt(e.bias, 2)}</td>
        <td class="num">${Number.isFinite(e.wape) ? fmtPct(e.wape) : '—'}</td><td class="num">${fmt(e.mase, 2)}</td></tr>`;
    }).join('');
    $('#eco-errors-note').textContent = r.testWeeks
      ? `Se midió el error en ${r.testWeeks} semanas (desde la semana ${r.idx[0] + 1}). Los tres métodos se comparan en las mismas semanas. MAE y sesgo van en unidades.`
      : '';

    // compra sugerida
    const pu = E.purchase({ q, L: p.lead, T: p.review, R: p.reserve, I: p.stock, O: p.pending });
    $('#buy-units').textContent = fmt(pu.units, 0);
    const dailyRate = q / 7;
    const cover = dailyRate > 0 ? p.stock / dailyRate : Infinity;
    const lines = [
      `<li><span>Demanda a cubrir</span><span>${fmt(q, 1)} × (${fmtAuto(p.lead)} + ${fmtAuto(p.review)}) ÷ 7 = <strong>${fmt(pu.Dc, 1)}</strong></span></li>`,
      `<li><span>Compra</span><span>máx(0; ${fmt(pu.Dc, 1)} + ${fmtAuto(p.reserve)} − ${fmtAuto(p.stock)} − ${fmtAuto(p.pending)}) = <strong>${fmt(pu.C, 1)}</strong>, redondeado a ${fmt(pu.units, 0)}</span></li>`,
      `<li><span>Inversión estimada</span><span><strong>Bs ${fmt(pu.units * p.cost, 2)}</strong> al costo de Bs ${fmt(p.cost, 2)} por unidad</span></li>`,
    ];
    if (Number.isFinite(cover)) lines.push(`<li><span>Existencias actuales</span><span>Alcanzan para unos <strong>${fmt(cover, 1)} días</strong> al ritmo esperado</span></li>`);
    if (pu.units === 0) lines.push('<li><span>Resultado</span><span>Con lo que tienes y lo que viene en camino, no necesitas comprar por ahora.</span></li>');
    $('#buy-lines').innerHTML = lines.join('');
  }

  /* ------------------------------------------------------------------ *
   *  PRECIOSMART
   * ------------------------------------------------------------------ */
  const PC = { it: '#0050C5', mg: '#E8801A' };

  function mountSim() {
    const el = $('#view-preciosmart');
    el.innerHTML = `
    <div class="wrap">
      <div class="page-head">
        <h1 tabindex="-1">PrecioSmart</h1>
        <p>Prueba precios distintos y mira cuánto ingresas y cuánto te queda. Son simulaciones, no predicciones.</p>
      </div>

      <div class="sim-grid">
        <section class="panel sim-inputs" aria-labelledby="h-sim-in">
          <h2 id="h-sim-in">Tus datos</h2>
          <div class="field-row">
            <div class="field"><label for="s-price">Precio actual (Bs)</label><input id="s-price" type="number" min="0.01" step="any" inputmode="decimal"></div>
            <div class="field"><label for="s-cost">Costo por unidad (Bs)</label><input id="s-cost" type="number" min="0" step="any" inputmode="decimal"></div>
          </div>
          <div class="field">
            <label for="s-q0">Unidades que vendes por semana al precio actual</label>
            <input id="s-q0" type="number" min="1" step="any" inputmode="decimal">
            <p class="hint" id="s-q0-hint"></p>
            <button type="button" class="link-btn" id="s-q0-auto">Usar el pronóstico de EcoPredict</button>
          </div>
          <div class="field">
            <label for="s-cf">Costos fijos por semana (Bs, opcional)</label>
            <input id="s-cf" type="number" min="0" step="any" inputmode="decimal">
            <p class="hint">Alquiler, luz, sueldos. Si lo dejas en 0, verás el margen sobre el costo directo, que no es la utilidad final.</p>
          </div>

          <fieldset class="seg seg-col">
            <legend>¿Cuánto reaccionan tus clientes al precio?</legend>
            <label><input type="radio" name="s-mode" value="assumed"><span>Supongo un valor de elasticidad</span></label>
            <label><input type="radio" name="s-mode" value="observed"><span>Lo calculo con otro precio que usé antes</span></label>
          </fieldset>
          <div id="s-assumed" class="field">
            <label for="s-e">Elasticidad |E|: <output id="s-e-out"></output></label>
            <input id="s-e" class="range range-light" type="range" min="0.2" max="3" step="0.1">
            <p class="hint">Menor que 1: tus clientes casi no notan el cambio. Mayor que 1: se van si subes el precio. Con 1, el ingreso no cambia.</p>
          </div>
          <div id="s-observed" hidden>
            <div class="field-row">
              <div class="field"><label for="s-p1">Otro precio que usaste (Bs)</label><input id="s-p1" type="number" min="0.01" step="any" inputmode="decimal"></div>
              <div class="field"><label for="s-q1">Unidades que vendías con ese precio</label><input id="s-q1" type="number" min="0" step="any" inputmode="decimal"></div>
            </div>
            <p class="hint" id="s-obs-result"></p>
          </div>

          <div class="field">
            <label for="s-range">Rango de precios: ±<output id="s-range-out"></output> % del precio actual</label>
            <input id="s-range" class="range range-light" type="range" min="10" max="40" step="5">
            <p class="hint">La demanda lineal solo es confiable cerca del precio actual. Mantén el rango razonable.</p>
          </div>
        </section>

        <div class="sim-results">
          <div id="sim-error" class="panel alert-panel" hidden></div>
          <div id="sim-body">
            <div class="keyprices">
              <div class="keyprice">
                <h3>Precio con más ingreso</h3>
                <p class="kp-price">Bs <span id="kp-it-p"></span></p>
                <p class="kp-sub" id="kp-it-s"></p>
              </div>
              <div class="keyprice keyprice-tag">
                <h3>Precio con más margen</h3>
                <p class="kp-price">Bs <span id="kp-u-p"></span></p>
                <p class="kp-sub" id="kp-u-s"></p>
              </div>
            </div>

            <section class="panel" aria-labelledby="h-sim-chart">
              <h2 id="h-sim-chart">Ingreso y margen según el precio</h2>
              <ul class="legend">
                <li><i style="background:${PC.it}"></i>Ingreso: lo que entra a caja</li>
                <li><i style="background:${PC.mg}"></i>Margen: lo que queda después de pagar la mercadería</li>
              </ul>
              <div id="sim-chart" class="chart" style="min-height:300px"></div>
            </section>

            <section class="panel" aria-labelledby="h-sim-table">
              <h2 id="h-sim-table">Escenarios de precio</h2>
              <div class="table-wrap">
                <table class="ledger" id="sim-table">
                  <thead></thead>
                  <tbody></tbody>
                </table>
              </div>
              <p class="summary" id="sim-table-note"></p>
            </section>

            <section class="panel" aria-labelledby="h-sim-int">
              <h2 id="h-sim-int">Qué significa</h2>
              <ul class="interp" id="sim-interp"></ul>
              <details class="more">
                <summary>Ver el cálculo paso a paso</summary>
                <ol class="calc-steps" id="sim-steps"></ol>
              </details>
            </section>
          </div>
        </div>
      </div>
    </div>`;

    const sim = () => cur().sim;
    const bind = (id, fn) => $('#' + id).addEventListener('input', (e) => { const v = num(e.target); if (Number.isFinite(v)) { fn(v, e.target); save(); refreshSim(); } });
    bind('s-price', (v) => { if (v > 0) cur().price = v; });
    bind('s-cost', (v) => { if (v >= 0) cur().cost = v; });
    bind('s-q0', (v) => { if (v > 0) sim().q0 = v; });
    bind('s-cf', (v) => { if (v >= 0) sim().cf = v; });
    bind('s-e', (v) => { sim().E = v; });
    bind('s-p1', (v) => { sim().p1 = v; });
    bind('s-q1', (v) => { sim().q1 = v; });
    bind('s-range', (v) => { sim().range = v; });
    $('#s-q0-auto').addEventListener('click', () => { sim().q0 = null; save(); refreshSim(); });
    $$('input[name="s-mode"]').forEach((r) => r.addEventListener('change', () => { sim().mode = r.value; save(); refreshSim(); }));
  }

  function refreshSim() {
    const p = cur();
    const sim = p.sim;
    $('#product-select').value = state.currentId;

    // cantidad base: pronóstico de EcoPredict o valor escrito a mano
    const fc = forecastOf(p);
    const auto = fc.ok ? Math.max(1, Math.round(fc.q)) : p.sales.length ? Math.max(1, Math.round(p.sales[p.sales.length - 1].units)) : 100;
    const Q0 = sim.q0 !== null ? sim.q0 : auto;
    const P0 = p.price;
    const c = p.cost;
    const CF = sim.cf;

    setVal($('#s-price'), P0); setVal($('#s-cost'), c); setVal($('#s-q0'), Q0); setVal($('#s-cf'), CF);
    $('#s-q0-hint').textContent = sim.q0 === null
      ? (fc.ok ? 'Viene del pronóstico de EcoPredict para la próxima semana. Puedes escribir otro número.' : 'No hay pronóstico todavía: se usa la última semana registrada. Puedes escribir otro número.')
      : `Escribiste este valor. El pronóstico de EcoPredict es ${fmt(auto, 0)}.`;
    $('#s-q0-auto').hidden = sim.q0 === null;
    $$('input[name="s-mode"]').forEach((x) => { x.checked = x.value === sim.mode; });
    $('#s-assumed').hidden = sim.mode !== 'assumed';
    $('#s-observed').hidden = sim.mode !== 'observed';
    setVal($('#s-e'), sim.E); $('#s-e-out').textContent = fmt(sim.E, 1);
    setVal($('#s-p1'), sim.p1); setVal($('#s-q1'), sim.q1);
    setVal($('#s-range'), sim.range); $('#s-range-out').textContent = String(sim.range);

    // elasticidad
    let Ev = sim.E;
    let errMsg = '';
    if (sim.mode === 'observed') {
      if (!Number.isFinite(sim.p1) || !Number.isFinite(sim.q1) || sim.p1 === null || sim.q1 === null) {
        errMsg = 'Escribe el otro precio y las unidades que vendías con él para calcular la elasticidad.';
      } else if (sim.p1 === P0) {
        errMsg = 'El otro precio debe ser distinto del precio actual.';
      } else {
        Ev = E.elasticityTwoPoints(P0, Q0, sim.p1, sim.q1);
        $('#s-obs-result').textContent = `Elasticidad calculada: |E| = ${fmt(Ev, 2)}.`;
        if (!(Ev > 0)) errMsg = 'Con esos dos puntos la cantidad no cambia con el precio, así que no se puede simular. Prueba con otros valores.';
      }
      if (errMsg) $('#s-obs-result').textContent = '';
    }
    if (!errMsg && !(P0 > 0 && Q0 > 0)) errMsg = 'El precio y las unidades deben ser mayores que 0.';

    const errBox = $('#sim-error');
    errBox.hidden = !errMsg;
    $('#sim-body').hidden = !!errMsg;
    if (errMsg) { errBox.textContent = errMsg; return; }

    const d = E.demandFromElasticity(P0, Q0, Ev);
    const opt = E.optimalPrices(d, c);
    const R = sim.range / 100;
    const pMin = P0 * (1 - R);
    const pMax = P0 * (1 + R);
    const base = E.scenario(d, P0, c, CF);
    const atIT = E.scenario(d, opt.pIT, c, CF);
    const atU = E.scenario(d, opt.pU, c, CF);

    // precios clave
    $('#kp-it-p').textContent = fmt(opt.pIT, 2);
    $('#kp-it-s').textContent = `Ingreso Bs ${fmt(atIT.IT, 0)}, margen Bs ${fmt(atIT.margin, 0)}`;
    $('#kp-u-p').textContent = fmt(opt.pU, 2);
    $('#kp-u-s').textContent = `Ingreso Bs ${fmt(atU.IT, 0)}, margen Bs ${fmt(atU.margin, 0)}`;

    // gráfico
    const inc = [];
    const mar = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const x = pMin + ((pMax - pMin) * i) / steps;
      const s = E.scenario(d, x, c, CF);
      inc.push([x, s.IT]);
      mar.push([x, s.margin]);
    }
    const span = pMax - pMin;
    const markers = [];
    const inRange = (x) => x >= pMin && x <= pMax;
    if (inRange(opt.pIT)) markers.push({ x: opt.pIT, y: atIT.IT, label: 'Ingreso máximo', color: PC.it });
    if (inRange(opt.pU)) markers.push({ x: opt.pU, y: atU.margin, label: 'Margen máximo', color: PC.mg, labelColor: '#A84F00' });
    if (Math.abs(opt.pIT - P0) > span * 0.06 && Math.abs(opt.pU - P0) > span * 0.06) markers.push({ x: P0, label: 'Precio actual', color: '#51647F' });
    C.lineChart($('#sim-chart'), {
      height: 300, xLabel: 'Precio de venta (Bs)', yLabel: 'Bs por semana',
      label: 'Ingreso y margen semanales según el precio de venta',
      xDomain: [pMin, pMax], xFormat: (v) => fmt(v, v % 1 ? 1 : 0), yFormat: (v) => fmt(v, 0),
      series: [{ name: 'Ingreso', color: PC.it, data: inc }, { name: 'Margen', color: PC.mg, data: mar }],
      markers,
      hoverTitle: (x) => `Precio Bs ${fmt(x, 2)}`,
      hoverValue: (n, y) => `Bs ${fmt(y, 0)}`,
    });

    // tabla de escenarios (7 precios, el del medio es el actual)
    const hasCF = CF > 0;
    $('#sim-table thead').innerHTML = `<tr><th scope="col">Precio (Bs)</th><th scope="col" class="num">Unidades</th><th scope="col" class="num">Ingreso (Bs)</th><th scope="col" class="num">Cambio del ingreso</th><th scope="col" class="num">Margen (Bs)</th>${hasCF ? '<th scope="col" class="num">Utilidad (Bs)</th><th scope="col" class="num">Equilibrio (u.)</th>' : ''}</tr>`;
    const stepP = (2 * R * P0) / 6;
    let rows = '';
    for (let k = 0; k < 7; k++) {
      const P = Math.round((P0 * (1 - R) + k * stepP) * 100) / 100;
      const s = E.scenario(d, P, c, CF);
      const isBase = k === 3;
      const tags = [];
      if (isBase) tags.push('actual');
      if (Math.abs(P - opt.pIT) <= stepP / 2 + 1e-9) tags.push('más ingreso');
      if (Math.abs(P - opt.pU) <= stepP / 2 + 1e-9) tags.push('más margen');
      const dI = base.IT > 0 ? s.IT / base.IT - 1 : NaN;
      rows += `<tr${isBase ? ' class="base"' : ''}>
        <th scope="row">${fmt(P, 2)}${tags.length ? ` <span class="badge">${tags.join(', ')}</span>` : ''}</th>
        <td class="num">${fmt(s.Q, 0)}</td><td class="num">${fmt(s.IT, 2)}</td>
        <td class="num">${isBase ? 'Base' : fmtSignedPct(dI, 1)}</td>
        <td class="num">${fmt(s.margin, 2)}</td>
        ${hasCF ? `<td class="num${s.profit < 0 ? ' neg' : ''}">${fmt(s.profit, 2)}</td><td class="num">${Number.isFinite(s.breakeven) ? fmt(s.breakeven, 0) : '—'}</td>` : ''}</tr>`;
    }
    $('#sim-table tbody').innerHTML = rows;
    $('#sim-table-note').textContent = hasCF
      ? 'Utilidad = margen menos los costos fijos de la semana. Equilibrio = unidades que debes vender para no perder.'
      : 'El margen es sobre el costo directo. No descuenta costos fijos, así que no es la utilidad final.';

    // interpretación
    const items = [];
    const cls = Math.abs(Ev - 1) < 0.005 ? 'unitaria' : Ev > 1 ? 'elástica' : 'inelástica';
    const clsTxt = {
      unitaria: 'Si subes o bajas el precio, el ingreso casi no cambia.',
      elástica: 'Si subes el precio, vendes tanto menos que tu ingreso baja. Si lo bajas, el ingreso sube.',
      inelástica: 'Si subes el precio, pierdes pocos clientes y tu ingreso sube. Si lo bajas, el ingreso baja.',
    }[cls];
    items.push(`<li>Con |E| = ${fmt(Ev, 2)} la demanda es <strong>${cls}</strong> en el precio actual. ${clsTxt}</li>`);
    items.push(`<li>El precio que más ingreso deja es <strong>Bs ${fmt(opt.pIT, 2)}</strong> y el que más margen deja es <strong>Bs ${fmt(opt.pU, 2)}</strong>. Si solo miraras el ingreso, decidirías distinto.</li>`);
    if (Math.abs(opt.pU - P0) > 0.005) {
      const dIu = base.IT > 0 ? atU.IT / base.IT - 1 : NaN;
      const dMu = base.margin !== 0 ? atU.margin / base.margin - 1 : NaN;
      if (Number.isFinite(dIu) && Number.isFinite(dMu)) {
        items.push(`<li>Con Bs ${fmt(opt.pU, 2)}, frente al precio actual, el ingreso ${dIu < 0 ? 'baja' : 'sube'} ${fmt(Math.abs(dIu) * 100, 1)} % y el margen ${dMu < 0 ? 'baja' : 'sube'} ${fmt(Math.abs(dMu) * 100, 1)} %.</li>`);
      }
    }
    if (!inRange(opt.pU) || !inRange(opt.pIT)) items.push('<li class="warn">Alguno de los precios óptimos queda fuera del rango del gráfico. La demanda lineal funciona bien cerca del precio actual; no confíes en precios muy lejanos.</li>');
    if (c >= P0) items.push('<li class="warn">El costo es igual o mayor que el precio actual: cada unidad se vende sin margen o con pérdida.</li>');
    if (!hasCF) items.push('<li>Sin costos fijos, lo que ves es el margen sobre el costo directo, no la utilidad final.</li>');
    items.push('<li>Estos resultados son simulaciones con una demanda en línea recta. No son predicciones.</li>');
    $('#sim-interp').innerHTML = items.join('');

    // paso a paso (secuencia de ocho pasos de la cátedra)
    const chk = E.localElasticity(d, opt.pIT);
    const st = [
      `<strong>Requerimiento.</strong> Saber a qué precio vender «${esc(p.name)}» sin confundir ingreso con ganancia.`,
      '<strong>Tema económico.</strong> Elasticidad-precio, ingreso total y costos.',
      `<strong>Datos.</strong> Precio actual P₀ = Bs ${fmt(P0, 2)}; unidades Q₀ = ${fmt(Q0, 0)}; costo c = Bs ${fmt(c, 2)}; costos fijos CF = Bs ${fmt(CF, 2)}; elasticidad |E| = ${fmt(Ev, 2)}.`,
      '<strong>Fórmulas.</strong> Q = a − b·P · IT = P·Q · margen = (P − c)·Q · P(ingreso máx.) = a / 2b · P(margen máx.) = (a + b·c) / 2b.',
      `<strong>Sustitución.</strong> b = |E|·Q₀ / P₀ = ${fmt(Ev, 2)} × ${fmt(Q0, 0)} ÷ ${fmt(P0, 2)}; a = Q₀ + b·P₀.`,
      `<strong>Operaciones.</strong> b = ${fmt(d.b, 3)}; a = ${fmt(d.a, 2)}. Precio de ingreso máximo = ${fmt(d.a, 2)} ÷ ${fmt(2 * d.b, 3)} = Bs ${fmt(opt.pIT, 2)}. Precio de margen máximo = (${fmt(d.a, 2)} + ${fmt(d.b, 3)} × ${fmt(c, 2)}) ÷ ${fmt(2 * d.b, 3)} = Bs ${fmt(opt.pU, 2)}.`,
      `<strong>Comprobación.</strong> Con el precio actual la fórmula da ${fmt(E.qtyAt(d, P0), 2)} unidades (debe ser ${fmt(Q0, 0)}). En el precio de ingreso máximo la elasticidad es ${fmt(chk, 2)} (debe ser 1,00).`,
      `<strong>Interpretación.</strong> ${cls === 'unitaria' ? 'La demanda es unitaria' : 'La demanda es ' + cls}; el mayor ingreso y el mayor margen se logran con precios distintos, así que conviene decidir mirando el margen y los costos.`,
    ];
    $('#sim-steps').innerHTML = st.map((t) => `<li>${t}</li>`).join('');
  }

  /* ------------------------------------------------------------------ *
   *  Arranque
   * ------------------------------------------------------------------ */
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  function init() {
    window.EcoApp = {
      E, C, S: window.Stats, $, $$, esc, fmt, fmtAuto, fmtPct, fmtSignedPct, num, setVal, toast, save, uid, COL,
      get state() { return state; }, cur, forecastOf, refreshers, refreshActive, debounce, methodName,
    };
    mountRegistro();
    mountEco();
    mountSim();
    if (window.EcoViews) window.EcoViews.mount(window.EcoApp);
    refreshers.inicio = () => { if (initHero.redraw) initHero.redraw(); };
    refreshers.registro = refreshRegistro;
    refreshers.ecopredict = refreshEco;
    refreshers.preciosmart = refreshSim;
    initProductBar();
    initHero();
    window.addEventListener('hashchange', route);
    let lastW = window.innerWidth;
    window.addEventListener('resize', debounce(() => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      refreshActive();
      if (activeView === 'inicio' && initHero.redraw) initHero.redraw();
    }, 150));
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
