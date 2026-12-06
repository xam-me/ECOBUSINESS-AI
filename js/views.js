/* ==========================================================================
   EcoBusiness AI - Ventanas nuevas: Riesgo, Inferencia, Distribuciones, Muestreo
   (temas de Probabilidad y Estadística 2). Se monta desde app.js.
   ========================================================================== */
(function () {
  'use strict';

  window.EcoViews = {
    mount(A) {
      const { E, C, S, $, $$, esc, fmt, fmtAuto, fmtPct, num, setVal, toast, save, cur, forecastOf, refreshers } = A;
      const BLUE = '#0050C5', NAVY = '#0B2A52', ORANGE = '#E8801A', SKY = '#B4CCE4', GREEN = '#1A9E7C', ALERT = '#C7351F';
      const f4 = (x) => fmt(x, 4);
      const pct = (x, d) => fmt(x * 100, d === undefined ? 1 : d) + ' %';
      const draw = (id, fn) => { if ($(id)) fn(); };

      /* Estado de pantalla (no se guarda: son simulaciones) */
      const ui = {
        service: 0.95, horizon: 4, pSource: 'data', lmin: null, lmax: null,
        conf: 0.95, cmp: 'promo', cmpMode: 'welch', htest: 'media', mu0: null, alpha: 0.05, tail: 'two', p0: 0.1,
        dist: 'binomial', dkind: 'eq', dvals: {}, dk: null, dk2: null,
        ssMode: 'media', ssConf: 0.95, ssSigma: 15, ssP: 0.5, ssE: 5, ssN: '',
        spType: 'simple', spN: 40, spn: 8, spStrata: '50, 30, 20', spClusters: 12, spTake: 3, spSeed: 11,
        clt: 10,
      };

      /* Datos del producto actual */
      const clean = (p) => p.sales.filter((s) => !s.stockout && !s.promo).map((s) => s.units);
      const allUnits = (p) => p.sales.map((s) => s.units);
      function errorsOf(fc) {
        const { r, method } = fc;
        return r.idx.map((i) => r.raw[i] - r.f[method][i]);
      }
      const emptyMsg = (id, txt) => `<div id="${id}" class="panel empty-state" hidden><h2>Faltan datos</h2><p>${txt} <a href="#registro">Ir a Registro</a></p></div>`;
      const head = (h, t) => `<div class="page-head"><h1 tabindex="-1">${h}</h1><p>${t}</p></div>`;
      const field = (id, label, extra, hint) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" step="any" ${extra || ''}>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
      const seg = (name, legend, opts) => `<fieldset class="seg"><legend>${legend}</legend>${opts.map((o) => `<label><input type="radio" name="${name}" value="${o[0]}"><span>${o[1]}</span></label>`).join('')}</fieldset>`;
      const formulaBox = (lines) => `<details class="more"><summary>Ver la fórmula</summary><div class="formula-box">${lines.map((l) => `<p>${l}</p>`).join('')}</div></details>`;
      const radioVal = (name) => { const x = $(`input[name="${name}"]:checked`); return x ? x.value : null; };
      const setRadio = (name, v) => $$(`input[name="${name}"]`).forEach((x) => { x.checked = x.value === v; });
      const confSelect = (id) => `<div class="field"><label for="${id}">Nivel de confianza</label><select id="${id}"><option value="0.9">90 %</option><option value="0.95">95 %</option><option value="0.99">99 %</option></select></div>`;

      /* ==================================================================
         RIESGO
         ================================================================== */
      $('#view-riesgo').innerHTML = `
      <div class="wrap">
        ${head('Riesgo', 'Cuánto reservar para no quedarte sin producto. Aquí la estadística convierte «por si acaso» en un porcentaje que tú eliges.')}
        ${emptyMsg('rk-empty', 'Para calcular el riesgo hacen falta ventas semanales suficientes del producto.')}
        <div id="rk-body">

          <section class="panel" aria-labelledby="h-rk1">
            <h2 id="h-rk1">1. Reserva de seguridad con el nivel de servicio que elijas</h2>
            <p class="hint">Nivel de servicio: de cada 100 pedidos que haces, en cuántos quieres tener producto hasta que llegue el siguiente. Más servicio exige más reserva.</p>
            <div class="rk-grid">
              <div>
                <div class="field">
                  <label for="rk-service">Nivel de servicio: <strong id="rk-service-out">95 %</strong></label>
                  <input id="rk-service" class="range" type="range" min="0.8" max="0.995" step="0.005" value="0.95">
                </div>
                <dl class="stat-list" id="rk-stats1"></dl>
                <p id="rk-text1" class="insight"></p>
                <ul id="rk-warn1" class="alerts"></ul>
              </div>
              <div>
                <div id="rk-chart1" class="chart" style="min-height:250px"></div>
                <p class="demo-note">La campana muestra cuánto podrías vender hasta que llegue el pedido. El área azul es la parte que quedas cubierto.</p>
              </div>
            </div>
            ${formulaBox(['Reserva: <b>R = z · σe · √((L + T) / 7)</b>', 'z se busca en la tabla Z según el nivel de servicio (95 % → 1,645). σe es la desviación del error del pronóstico. L es lo que tarda el proveedor y T cada cuánto compras (en días).', 'Compra sugerida: <b>C = máx(0; Dc + R − existencias − pedidos en camino)</b>'])}
          </section>

          <section class="panel" aria-labelledby="h-rk2">
            <h2 id="h-rk2">2. Productos que se venden pocas veces (modelo Poisson)</h2>
            <p class="hint">Cuando vendes 0, 1, 3 o 5 unidades por semana, la campana no sirve. El modelo Poisson cuenta eventos sueltos y encuentra cuántas unidades tener para cubrir el nivel de servicio.</p>
            <div class="rk-grid">
              <div>
                <dl class="stat-list" id="rk-stats2"></dl>
                <p id="rk-text2" class="insight"></p>
                <ul id="rk-warn2" class="alerts"></ul>
              </div>
              <div><div id="rk-chart2" class="chart" style="min-height:240px"></div></div>
            </div>
            ${formulaBox(['<b>P(X = k) = e<sup>−λ</sup> · λ<sup>k</sup> / k!</b>, con λ = ventas promedio por semana × (L + T) / 7', 'Se busca el menor <b>s</b> tal que P(X ≤ s) ≥ nivel de servicio.', 'En Poisson la esperanza y la varianza valen lo mismo: E(X) = Var(X) = λ.'])}
          </section>

          <section class="panel" aria-labelledby="h-rk3">
            <h2 id="h-rk3">3. ¿Qué tan probable es que se agote en las próximas semanas?</h2>
            <p class="hint">Cada semana es un intento: «se agota» o «no se agota». Con la probabilidad de una semana, el modelo binomial calcula cuántas semanas con faltante esperar.</p>
            <div class="rk-grid">
              <div>
                ${seg('rk-psrc', 'Probabilidad de que se agote en una semana', [['data', 'Según mis semanas registradas'], ['service', 'Según el nivel de servicio elegido']])}
                <div class="field">
                  <label for="rk-horizon">Semanas que miro hacia adelante: <strong id="rk-horizon-out">4</strong></label>
                  <input id="rk-horizon" class="range" type="range" min="1" max="12" step="1" value="4">
                </div>
                <dl class="stat-list" id="rk-stats3"></dl>
                <p id="rk-text3" class="insight"></p>
                <ul id="rk-warn3" class="alerts"></ul>
              </div>
              <div><div id="rk-chart3" class="chart" style="min-height:240px"></div></div>
            </div>
            ${formulaBox(['Binomial: <b>P(X = k) = C(n, k) · p<sup>k</sup> · (1 − p)<sup>n − k</sup></b>; E(X) = n·p; Var(X) = n·p·(1 − p)', 'Probabilidad de al menos un faltante en n semanas: <b>1 − (1 − p)<sup>n</sup></b>'])}
          </section>

          <section class="panel" aria-labelledby="h-rk4">
            <h2 id="h-rk4">4. Cuando el proveedor no llega siempre el mismo día (modelo uniforme)</h2>
            <p class="hint">Si el pedido llega «entre 2 y 5 días», todos esos días son igual de posibles. Compara la compra con el plazo esperado y con el peor plazo.</p>
            <div class="rk-grid">
              <div>
                <div class="field-row">
                  ${field('rk-lmin', 'Llega lo más pronto en (días)', 'min="0"')}
                  ${field('rk-lmax', 'Llega lo más tarde en (días)', 'min="0"')}
                </div>
                <dl class="stat-list" id="rk-stats4"></dl>
                <p id="rk-text4" class="insight"></p>
              </div>
              <div><div id="rk-chart4" class="chart" style="min-height:220px"></div></div>
            </div>
            ${formulaBox(['Uniforme entre a y b: <b>E(X) = (a + b) / 2</b>; <b>Var(X) = (b − a)² / 12</b>; <b>P(X ≤ d) = (d − a) / (b − a)</b>', 'Este uso (plazo del proveedor) es una aplicación del tema al comercio: el sistema supone que cada día entre el mínimo y el máximo es igual de probable.'])}
          </section>

        </div>
      </div>`;

      function riskCtx() {
        const p = cur();
        const fc = forecastOf(p);
        if (!fc.ok) return null;
        const em = errorsOf(fc);
        const weekly = fc.r.raw;
        let sigma = em.length >= 3 ? S.sd(em) : S.sd(weekly);
        const fallback = em.length < 3;
        return { p, fc, em, sigma, fallback, q: fc.q };
      }

      function refreshRiesgo() {
        const x = riskCtx();
        $('#rk-empty').hidden = !!x;
        $('#rk-body').hidden = !x;
        if (!x) return;
        const { p, q, sigma, fallback, em } = x;
        const L = p.lead, T = p.review;
        const I = p.stock, O = p.pending;
        const svc = ui.service;
        $('#rk-service').value = svc;
        $('#rk-service-out').textContent = pct(svc, 1);

        /* --- 1. Normal --- */
        const ss = S.safetyStock({ sigmaE: sigma, L, T, service: svc });
        const buyCalc = E.purchase({ q, L, T, R: ss.R, I, O });
        const buyMan = E.purchase({ q, L, T, R: p.reserve, I, O });
        const periodSd = sigma * Math.sqrt((L + T) / 7);
        const eqSvc = periodSd > 0 ? S.normCdf(p.reserve / periodSd) : NaN;
        $('#rk-stats1').innerHTML = `
          <div><dt>Valor z</dt><dd>${fmt(ss.z, 3)}</dd></div>
          <div><dt>Desviación del error semanal (σe)</dt><dd>${fmt(sigma, 1)} u.</dd></div>
          <div><dt>Reserva calculada</dt><dd>${fmt(Math.ceil(ss.R - 1e-9), 0)} u.</dd></div>
          <div><dt>Compra con esa reserva</dt><dd>${fmt(buyCalc.units, 0)} u.</dd></div>
          <div><dt>Tu reserva escrita (${fmt(p.reserve, 0)} u.) equivale a</dt><dd>${Number.isFinite(eqSvc) ? pct(eqSvc, 0) : '—'} de servicio</dd></div>`;
        $('#rk-text1').textContent = `Para cubrir ${pct(svc, 1)} de los pedidos, reserva ${fmt(Math.ceil(ss.R - 1e-9), 0)} unidades además de lo que se espera vender. Con tu reserva actual la compra sugerida sería ${fmt(buyMan.units, 0)} unidades y con la calculada, ${fmt(buyCalc.units, 0)}. La diferencia es ${fmt(buyCalc.units - buyMan.units, 0)} unidades.`;
        const w1 = [];
        if (fallback) w1.push('Hay pocas semanas de prueba. Se usó la variación de las ventas (más alta), así que la reserva sale más prudente.');
        else if (em.length < 8) w1.push(`Solo hay ${em.length} semanas de prueba para medir el error. La reserva es una referencia, no una cifra exacta.`);
        w1.push('Este cálculo supone que los errores se reparten como una campana. Con pocas semanas eso no se puede comprobar bien.');
        $('#rk-warn1').innerHTML = w1.map((t) => `<li>${esc(t)}</li>`).join('');
        draw('#rk-chart1', () => {
          const mu = (q * (L + T)) / 7;
          const target = mu + ss.R;
          if (!(periodSd > 0)) { $('#rk-chart1').innerHTML = '<p class="chart-empty">La variación es cero: no hay campana que dibujar.</p>'; return; }
          const pts = [];
          for (let v = mu - 3.6 * periodSd; v <= mu + 3.6 * periodSd + 1e-9; v += (7.2 * periodSd) / 80) pts.push([v, S.normPdf((v - mu) / periodSd) / periodSd]);
          C.lineChart($('#rk-chart1'), {
            height: 250, label: 'Campana de la demanda hasta que llegue el pedido. Se marca el stock objetivo.',
            xLabel: 'Unidades vendidas hasta que llegue el pedido', xFormat: (v) => fmt(v, 0), yFormat: () => '',
            yDomain: [0, Math.max(...pts.map((a) => a[1])) * 1.1],
            series: [
              { name: 'Cubierto', color: BLUE, area: BLUE, noLine: true, data: pts.filter((a) => a[0] <= target) },
              { name: 'Demanda posible', color: NAVY, width: 2.2, data: pts },
            ],
            markers: [{ x: mu, label: 'Esperado', color: '#51647F', bottom: true }, { x: target, label: 'Stock objetivo', color: ORANGE, labelColor: '#A84F00' }],
          });
        });

        /* --- 2. Poisson --- */
        const cl = clean(p);
        const base = cl.length >= 2 ? cl : allUnits(p);
        const lamW = S.mean(base);
        const ps = S.poissonStock({ lambdaWeek: lamW, L, T, service: svc });
        const buyP = Math.max(0, Math.ceil(ps.s - I - O - 1e-9));
        const disp = S.variance(base) / lamW;
        const zeros = base.filter((v) => v === 0).length;
        $('#rk-stats2').innerHTML = `
          <div><dt>Ventas promedio por semana</dt><dd>${fmt(lamW, 1)} u.</dd></div>
          <div><dt>Esperado hasta que llegue (λ)</dt><dd>${fmt(ps.lam, 1)} u.</dd></div>
          <div><dt>Stock que cubre ${pct(svc, 1)}</dt><dd>${fmt(ps.s, 0)} u.</dd></div>
          <div><dt>Compra con Poisson</dt><dd>${fmt(buyP, 0)} u.</dd></div>
          <div><dt>Compra con la campana</dt><dd>${fmt(buyCalc.units, 0)} u.</dd></div>`;
        $('#rk-text2').textContent = `Poisson indica tener ${fmt(ps.s, 0)} unidades al empezar el periodo de ${fmt(L + T, 0)} días para que la probabilidad de cubrir la demanda sea de al menos ${pct(svc, 1)}. En tu caso se logra ${pct(ps.achieved, 1)}.`;
        const w2 = [];
        if (zeros / base.length >= 0.2 || lamW < 8) w2.push('Tu producto se vende poco o tiene semanas sin ventas: Poisson es una buena opción.');
        else w2.push('Tu producto se vende bastante. En estos casos suele ir mejor el modelo de la campana (sección 1).');
        if (Number.isFinite(disp) && disp > 1.5) w2.push('Tus ventas varían más de lo que Poisson supone (varianza mayor que el promedio). El resultado puede quedarse corto.');
        $('#rk-warn2').innerHTML = w2.map((t) => `<li>${esc(t)}</li>`).join('');
        draw('#rk-chart2', () => {
          const kmax = Math.max(ps.s + 3, Math.ceil(ps.lam + 4 * Math.sqrt(ps.lam)) + 2);
          const bars = [];
          for (let k = 0; k <= kmax; k++) bars.push({ x0: k - 0.45, x1: k + 0.45, v: S.poissonPmf(k, ps.lam), color: k <= ps.s ? BLUE : SKY });
          C.barChart($('#rk-chart2'), { height: 240, label: 'Probabilidad de vender cada cantidad de unidades según Poisson', bars, xInt: true, xLabel: 'Unidades vendidas en el periodo', yFormat: (v) => pct(v, 0) });
        });

        /* --- 3. Binomial --- */
        const wk = p.sales.length;
        const soN = p.sales.filter((s) => s.stockout).length;
        const pData = wk ? soN / wk : 0;
        const pUse = ui.pSource === 'data' ? pData : 1 - svc;
        const n = ui.horizon;
        setRadio('rk-psrc', ui.pSource);
        $('#rk-horizon').value = n;
        $('#rk-horizon-out').textContent = n;
        const risk = S.stockoutRisk(pUse, n);
        const mom = S.moments.binomial(n, pUse);
        const ciP = wk ? S.ciProp({ x: soN, n: wk, conf: 0.95 }) : null;
        $('#rk-stats3').innerHTML = `
          <div><dt>Probabilidad en una semana (p)</dt><dd>${pct(pUse, 1)}</dd></div>
          <div><dt>Al menos un faltante en ${n} ${n === 1 ? 'semana' : 'semanas'}</dt><dd>${pct(risk, 1)}</dd></div>
          <div><dt>Semanas con faltante esperadas</dt><dd>${fmt(mom.E, 2)}</dd></div>
          <div><dt>Variación (desviación)</dt><dd>${fmt(Math.sqrt(mom.V), 2)}</dd></div>`;
        $('#rk-text3').textContent = ui.pSource === 'data'
          ? `En ${wk} semanas registradas se agotó ${soN} ${soN === 1 ? 'vez' : 'veces'}. Con ese ritmo, la probabilidad de que se agote al menos una vez en las próximas ${n} semanas es ${pct(risk, 1)}.`
          : `Si compras para un nivel de servicio de ${pct(svc, 1)}, esperas quedarte sin producto en ${pct(1 - svc, 1)} de los ciclos. En ${n} ciclos, la probabilidad de al menos un faltante es ${pct(risk, 1)}.`;
        const w3 = [];
        if (ui.pSource === 'data') {
          if (wk < 10) w3.push('Con tan pocas semanas la probabilidad estimada es muy incierta.');
          if (ciP) w3.push(`El intervalo de confianza de 95 % para p va de ${pct(ciP.lo, 0)} a ${pct(ciP.hi, 0)}${ciP.enough ? '' : ' (aproximado: la regla pide al menos 30 semanas)'}.`);
          w3.push('Se supone que cada semana es independiente de la anterior.');
        }
        $('#rk-warn3').innerHTML = w3.map((t) => `<li>${esc(t)}</li>`).join('');
        draw('#rk-chart3', () => {
          const bars = [];
          for (let k = 0; k <= n; k++) bars.push({ x0: k - 0.45, x1: k + 0.45, v: S.binomPmf(k, n, pUse), color: k === 0 ? SKY : BLUE });
          C.barChart($('#rk-chart3'), { height: 240, label: 'Probabilidad de cada número de semanas con faltante', bars, xInt: true, xLabel: `Semanas con faltante en ${n}`, yFormat: (v) => pct(v, 0) });
        });

        /* --- 4. Uniforme --- */
        if (ui.lmin === null) { ui.lmin = Math.max(0, L - 1); ui.lmax = L + 2; }
        setVal($('#rk-lmin'), ui.lmin); setVal($('#rk-lmax'), ui.lmax);
        const a = ui.lmin, b = Math.max(ui.lmax, a + 0.01);
        const um = S.moments.uniform(a, b);
        const beyond = 1 - S.uniformCdf(L, a, b);
        const buyE = E.purchase({ q, L: um.E, T, R: ss.R, I, O });
        const buyW = E.purchase({ q, L: b, T, R: ss.R, I, O });
        $('#rk-stats4').innerHTML = `
          <div><dt>Plazo esperado</dt><dd>${fmt(um.E, 1)} días</dd></div>
          <div><dt>Variación (desviación)</dt><dd>${fmt(Math.sqrt(um.V), 2)} días</dd></div>
          <div><dt>Probabilidad de tardar más de ${fmt(L, 0)} días</dt><dd>${pct(beyond, 0)}</dd></div>
          <div><dt>Compra con el plazo esperado</dt><dd>${fmt(buyE.units, 0)} u.</dd></div>
          <div><dt>Compra con el peor plazo (${fmt(b, 0)} días)</dt><dd>${fmt(buyW.units, 0)} u.</dd></div>`;
        $('#rk-text4').textContent = `Tu registro dice que el proveedor tarda ${fmt(L, 0)} días. Si en realidad llega entre ${fmt(a, 0)} y ${fmt(b, 0)} días, hay ${pct(beyond, 0)} de probabilidad de que tarde más que eso. Comprar pensando en el peor plazo cuesta ${fmt(buyW.units - buyE.units, 0)} unidades más que usar el plazo esperado.`;
        draw('#rk-chart4', () => {
          const h = 1 / (b - a);
          C.lineChart($('#rk-chart4'), {
            height: 220, label: 'Todos los días de llegada entre el mínimo y el máximo son igual de probables.',
            xLabel: 'Días hasta que llega el pedido', xFormat: (v) => fmt(v, 0), yFormat: (v) => pct(v, 0), xDomain: [Math.max(0, a - 1), b + 1],
            yDomain: [0, h * 1.3],
            series: [{ name: 'Probabilidad', color: BLUE, area: BLUE, width: 2.5, data: [[Math.max(0, a - 1), 0], [a, 0], [a, h], [b, h], [b, 0], [b + 1, 0]] }],
            markers: [{ x: L, label: 'Lo que tienes anotado', color: ORANGE, labelColor: '#A84F00' }],
          });
        });
      }

      $('#rk-service').addEventListener('input', (e) => { ui.service = Number(e.target.value); refreshRiesgo(); });
      $('#rk-horizon').addEventListener('input', (e) => { ui.horizon = Number(e.target.value); refreshRiesgo(); });
      $$('input[name="rk-psrc"]').forEach((r) => r.addEventListener('change', () => { ui.pSource = radioVal('rk-psrc'); refreshRiesgo(); }));
      ['rk-lmin', 'rk-lmax'].forEach((id) => $('#' + id).addEventListener('change', (e) => {
        const v = num(e.target);
        if (Number.isFinite(v) && v >= 0) ui[id === 'rk-lmin' ? 'lmin' : 'lmax'] = v;
        if (ui.lmax <= ui.lmin) ui.lmax = ui.lmin + 1;
        refreshRiesgo();
      }));
      refreshers.riesgo = refreshRiesgo;

      /* ==================================================================
         INFERENCIA
         ================================================================== */
      $('#view-inferencia').innerHTML = `
      <div class="wrap">
        ${head('Inferencia', 'Con pocas semanas de datos nunca se sabe el valor «verdadero». Aquí se calcula cuánta duda hay y si una diferencia es real o pudo ser casualidad.')}
        ${emptyMsg('in-empty', 'Hacen falta al menos 3 semanas registradas del producto.')}
        <div id="in-body">
          <section class="panel" aria-labelledby="h-in0">
            <h2 id="h-in0">Nivel de confianza</h2>
            <div class="field-row">${confSelect('in-conf')}<p class="hint">Con 95 % de confianza, el método que usas acierta en 95 de cada 100 estimaciones hechas así. Más confianza hace el intervalo más ancho.</p></div>
          </section>

          <section class="panel" aria-labelledby="h-in1">
            <h2 id="h-in1">1. ¿Entre qué valores está la venta semanal normal?</h2>
            <p class="hint">Se usan solo las semanas normales: sin agotarse y sin promoción.</p>
            <div id="in-a"></div>
            ${formulaBox(['Con n ≥ 30 semanas: <b>x̄ ± z · s / √n</b>', 'Con menos de 30 semanas: <b>x̄ ± t · s / √n</b>, con n − 1 grados de libertad (tabla t de Student)', 'Proporción: <b>p̂ ± z · √(p̂ (1 − p̂) / n)</b>, válida con n ≥ 30'])}
          </section>

          <section class="panel" aria-labelledby="h-in2">
            <h2 id="h-in2">2. ¿Dos grupos de semanas venden distinto?</h2>
            <div class="field-row">
              <div class="field"><label for="in-cmp">Qué comparar</label>
                <select id="in-cmp"><option value="promo">Semanas con promoción y sin promoción</option><option value="price">Semanas con precio alto y precio bajo</option></select></div>
              <div class="field"><label for="in-cmpmode">Si hay pocas semanas</label>
                <select id="in-cmpmode"><option value="welch">No suponer varianzas iguales (Welch)</option><option value="pooled">Suponer varianzas iguales (combinada)</option></select></div>
            </div>
            <div id="in-b"></div>
            ${formulaBox(['Diferencia: <b>(x̄₁ − x̄₂) ± crítico · √(s₁²/n₁ + s₂²/n₂)</b>', 'Varianzas iguales: <b>Sc² = ((n₁−1)s₁² + (n₂−1)s₂²) / (n₁ + n₂ − 2)</b>, con gl = n₁ + n₂ − 2', 'Se excluyen las semanas en que se agotó el producto, porque ahí la venta no mide la demanda.'])}
          </section>

          <section class="panel" aria-labelledby="h-in3">
            <h2 id="h-in3">3. Pruebas de hipótesis: ¿lo que veo es real o casualidad?</h2>
            ${seg('in-ht', 'Qué quieres probar', [['media', 'Las ventas medias'], ['prop', 'La frecuencia de faltantes'], ['paired', 'Mi método contra el ingenuo']])}
            <div id="in-c"></div>
            ${formulaBox(['H₀ (nada cambió) contra H₁ (sí cambió). α es el riesgo que aceptas de equivocarte al rechazar H₀.', 'Media: <b>z o t = (x̄ − μ₀) / (s / √n)</b>. Proporción: <b>z = (p̂ − p₀) / √(p₀(1 − p₀)/n)</b>.', 'Método contra ingenuo (prueba pareada, capítulo 9 del libro): <b>t = d̄ / (s_d / √n)</b>, con d = error del ingenuo − error del método (en valor absoluto).', 'Si el valor p es menor que α, se rechaza H₀.'])}
          </section>

          <section class="panel" aria-labelledby="h-in4">
            <h2 id="h-in4">4. Precio y cantidad: ¿se venden menos unidades cuando subes el precio?</h2>
            <div id="in-d"></div>
            ${formulaBox(['Covarianza: <b>Cov(P, Q) = Σ(Pᵢ − P̄)(Qᵢ − Q̄) / (n − 1)</b>', 'Correlación: <b>r = Cov(P, Q) / (s_P · s_Q)</b> (entre −1 y 1)', 'Pendiente: <b>b = Cov(P, Q) / Var(P)</b>. Elasticidad aproximada: <b>|b| · P̄ / Q̄</b>.', 'Es una estimación exploratoria: otras cosas (feriados, competencia) también mueven las ventas.'])}
          </section>
        </div>
      </div>`;

      const ivSvg = (lo, hi, mid, ref, lab) => {
        const W = 600, H = 78, pad = 34;
        const vals = [lo, hi, mid, ref].filter((v) => Number.isFinite(v));
        let mn = Math.min(...vals), mx = Math.max(...vals);
        const sp = (mx - mn) || 1; mn -= sp * 0.25; mx += sp * 0.25;
        const x = (v) => pad + ((v - mn) / (mx - mn)) * (W - 2 * pad);
        let g = `<line x1="${pad}" x2="${W - pad}" y1="52" y2="52" stroke="#CADCF3"/>`;
        g += `<rect x="${x(lo)}" y="40" width="${Math.max(2, x(hi) - x(lo))}" height="24" rx="5" fill="${BLUE}" opacity=".18"/>`;
        g += `<line x1="${x(lo)}" x2="${x(lo)}" y1="36" y2="68" stroke="${BLUE}" stroke-width="3"/><line x1="${x(hi)}" x2="${x(hi)}" y1="36" y2="68" stroke="${BLUE}" stroke-width="3"/>`;
        g += `<circle cx="${x(mid)}" cy="52" r="6" fill="${NAVY}"/>`;
        g += `<text x="${x(lo)}" y="28" text-anchor="middle" font-size="12" fill="#51647F">${fmt(lo, 1)}</text><text x="${x(hi)}" y="28" text-anchor="middle" font-size="12" fill="#51647F">${fmt(hi, 1)}</text>`;
        if (Number.isFinite(ref)) g += `<line x1="${x(ref)}" x2="${x(ref)}" y1="36" y2="68" stroke="${ORANGE}" stroke-width="2.5" stroke-dasharray="4 3"/><text x="${x(ref)}" y="${H - 2}" text-anchor="middle" font-size="12" font-weight="700" fill="#A84F00">${lab}</text>`;
        return `<div class="iv3d" data-iv="${[lo, hi, mid, ref].join(',')}" data-lab="${lab || ''}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Intervalo de confianza de ${fmt(lo, 1)} a ${fmt(hi, 1)}" style="width:100%;height:auto;max-width:640px">${g}</svg></div>`;
      };
      const decide = (r, alpha, what) => r.reject
        ? `Se rechaza H₀ (valor p ${f4(r.p)} es menor que α = ${fmt(alpha, 2)}). ${what.yes}`
        : `No se rechaza H₀ (valor p ${f4(r.p)} no es menor que α = ${fmt(alpha, 2)}). ${what.no}`;
      const testTable = (r, h0, h1) => `
        <div class="table-wrap"><table class="ledger"><tbody>
          <tr><th scope="row">Hipótesis nula H₀</th><td>${h0}</td></tr>
          <tr><th scope="row">Hipótesis alternativa H₁</th><td>${h1}</td></tr>
          <tr><th scope="row">Estadístico (${r.dist})</th><td>${fmt(r.stat, 3)}${r.df ? ` · ${fmt(r.df, r.df % 1 ? 1 : 0)} grados de libertad` : ''}</td></tr>
          <tr><th scope="row">Valor crítico</th><td>${r.tail === 'two' ? '±' : r.tail === 'lt' ? '−' : ''}${fmt(r.crit, 3)}</td></tr>
          <tr><th scope="row">Valor p</th><td>${f4(r.p)}</td></tr>
        </tbody></table></div>`;
      const tailText = { two: ['≠', 'es distinta de'], lt: ['<', 'es menor que'], gt: ['>', 'es mayor que'] };

      function refreshInferencia() {
        const p = cur();
        const ok = p.sales.length >= 3;
        $('#in-empty').hidden = ok;
        $('#in-body').hidden = !ok;
        if (!ok) return;
        $('#in-conf').value = String(ui.conf);
        const conf = ui.conf;
        const alpha = +(1 - conf).toFixed(4);
        const cl = clean(p);

        /* A */
        let a = '';
        if (cl.length >= 2) {
          const xb = S.mean(cl), s = S.sd(cl);
          const ci = S.ciMean({ xbar: xb, s, n: cl.length, conf });
          a += `<div class="iv">${ivSvg(ci.lo, ci.hi, xb, NaN)}</div>
            <dl class="stat-list"><div><dt>Semanas normales (n)</dt><dd>${cl.length}</dd></div><div><dt>Promedio (x̄)</dt><dd>${fmt(xb, 1)}</dd></div><div><dt>Desviación (s)</dt><dd>${fmt(s, 1)}</dd></div>
            <div><dt>Distribución usada</dt><dd>${ci.dist === 't' ? `t de Student (gl = ${ci.df})` : 'Normal (z)'}</dd></div><div><dt>Valor crítico</dt><dd>${fmt(ci.crit, 3)}</dd></div><div><dt>Margen de error</dt><dd>± ${fmt(ci.e, 1)} u.</dd></div></dl>
            <p class="insight">Con ${pct(conf, 0)} de confianza, la venta media de una semana normal está entre <strong>${fmt(ci.lo, 1)}</strong> y <strong>${fmt(ci.hi, 1)}</strong> unidades. Eso no quiere decir que ${pct(conf, 0)} de las semanas caigan ahí; habla del promedio.</p>`;
          const fc = forecastOf(p);
          if (fc.ok) a += `<p class="hint">Tu pronóstico de la próxima semana (${fmt(fc.q, 0)} u.) ${fc.q >= ci.lo && fc.q <= ci.hi ? 'cae dentro de ese intervalo.' : 'queda fuera de ese intervalo: el método está viendo una tendencia reciente.'}</p>`;
          if (cl.length < 10) a += '<p class="hint warn">Hay menos de 10 semanas normales. El intervalo sale ancho: es lo honesto con tan pocos datos.</p>';
        } else a += '<p class="hint warn">Hacen falta al menos 2 semanas normales (sin agotarse ni promoción).</p>';
        const wk = p.sales.length, so = p.sales.filter((s) => s.stockout).length;
        const cp = S.ciProp({ x: so, n: wk, conf });
        a += `<h3>Frecuencia de faltantes</h3>
          <p class="insight">Se agotó ${so} de ${wk} semanas (${pct(cp.ph, 0)}). Con ${pct(conf, 0)} de confianza, la frecuencia verdadera está entre <strong>${pct(cp.lo, 0)}</strong> y <strong>${pct(cp.hi, 0)}</strong>.${cp.enough ? '' : ' Este intervalo es solo aproximado: la fórmula pide al menos 30 semanas y suficientes casos de cada tipo.'}</p>`;
        $('#in-a').innerHTML = a;

        /* B */
        $('#in-cmp').value = ui.cmp; $('#in-cmpmode').value = ui.cmpMode;
        const ok2 = p.sales.filter((s) => !s.stockout);
        let g1 = [], g2 = [], n1 = '', n2 = '', msg = '';
        if (ui.cmp === 'promo') {
          g1 = ok2.filter((s) => s.promo).map((s) => s.units); g2 = ok2.filter((s) => !s.promo).map((s) => s.units);
          n1 = 'Con promoción'; n2 = 'Sin promoción';
        } else {
          const pr = ok2.filter((s) => Number.isFinite(s.price));
          if (pr.length >= 4) {
            const sorted = pr.map((s) => s.price).sort((x, y) => x - y);
            const med = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
            g1 = pr.filter((s) => s.price > med).map((s) => s.units); g2 = pr.filter((s) => s.price <= med).map((s) => s.units);
            n1 = `Precio alto (más de Bs ${fmt(med, 2)})`; n2 = `Precio bajo (hasta Bs ${fmt(med, 2)})`;
          } else msg = 'Para comparar precios anota el precio de al menos 4 semanas en Registro.';
        }
        let b = '';
        if (msg) b = `<p class="hint warn">${msg}</p>`;
        else if (g1.length < 2 || g2.length < 2) b = `<p class="hint warn">Cada grupo necesita al menos 2 semanas. Ahora hay ${g1.length} en «${esc(n1)}» y ${g2.length} en «${esc(n2)}».</p>`;
        else {
          const args = { x1: S.mean(g1), s1: S.sd(g1), n1: g1.length, x2: S.mean(g2), s2: S.sd(g2), n2: g2.length };
          const ci = S.ciDiff(Object.assign({ conf, mode: ui.cmpMode }, args));
          const tr = S.testDiff(Object.assign({ alpha, tail: 'two', mode: ui.cmpMode }, args));
          b = `<div class="table-wrap"><table class="ledger"><thead><tr><th scope="col">Grupo</th><th scope="col" class="num">Semanas</th><th scope="col" class="num">Promedio</th><th scope="col" class="num">Desviación</th></tr></thead><tbody>
            <tr><th scope="row">${esc(n1)}</th><td class="num">${args.n1}</td><td class="num">${fmt(args.x1, 1)}</td><td class="num">${fmt(args.s1, 1)}</td></tr>
            <tr><th scope="row">${esc(n2)}</th><td class="num">${args.n2}</td><td class="num">${fmt(args.x2, 1)}</td><td class="num">${fmt(args.s2, 1)}</td></tr></tbody></table></div>
            <div class="iv">${ivSvg(ci.lo, ci.hi, ci.d, 0, 'sin diferencia')}</div>
            <p class="insight">La diferencia de promedios es <strong>${fmt(ci.d, 1)}</strong> unidades por semana. Con ${pct(conf, 0)} de confianza, la diferencia verdadera está entre ${fmt(ci.lo, 1)} y ${fmt(ci.hi, 1)}. ${ci.lo > 0 || ci.hi < 0 ? 'El intervalo no incluye el cero, así que la diferencia parece real.' : 'El intervalo incluye el cero, así que no se puede afirmar que haya diferencia.'}</p>
            <p class="hint">Prueba: ${tr.dist === 'z' ? 'z' : 't'} = ${fmt(tr.stat, 3)}${tr.df ? ` (gl = ${fmt(tr.df, tr.df % 1 ? 1 : 0)})` : ''}, valor p = ${f4(tr.p)}. ${tr.reject ? 'Se rechaza' : 'No se rechaza'} que ambos grupos vendan igual con α = ${fmt(alpha, 2)}.</p>
            ${Math.min(args.n1, args.n2) < 5 ? '<p class="hint warn">Con tan pocas semanas en un grupo la prueba casi nunca detecta diferencias. «No hay diferencia» puede ser solo falta de datos.</p>' : ''}`;
        }
        $('#in-b').innerHTML = b;

        /* C */
        setRadio('in-ht', ui.htest);
        let c = '';
        const A_ = `<div class="field-row"><div class="field"><label for="in-alpha">Riesgo aceptado (α)</label><select id="in-alpha"><option value="0.01">1 %</option><option value="0.05">5 %</option><option value="0.1">10 %</option></select></div>
          <div class="field"><label for="in-tail">Quiero probar que</label><select id="in-tail"><option value="two">es distinta (≠)</option><option value="lt">es menor (&lt;)</option><option value="gt">es mayor (&gt;)</option></select></div></div>`;
        if (ui.htest === 'media') {
          if (ui.mu0 === null || ui.mu0Product !== p.id) { ui.mu0 = cl.length ? Math.round(S.mean(cl)) : 0; ui.mu0Product = p.id; }
          if (cl.length < 2) c = '<p class="hint warn">Hacen falta al menos 2 semanas normales.</p>';
          else {
            const r = S.testMean({ xbar: S.mean(cl), s: S.sd(cl), n: cl.length, mu0: ui.mu0, alpha: ui.alpha, tail: ui.tail });
            c = `<p class="hint">Ejemplo: «¿de verdad vendo ${fmt(ui.mu0, 0)} unidades por semana, como creo?»</p>
              <div class="field-row">${field('in-mu0', 'Valor que quiero probar (μ₀, unidades por semana)', 'min="0"')}</div>${A_}
              ${testTable(r, `la venta media semanal es ${fmt(ui.mu0, 0)}`, `la venta media semanal ${tailText[ui.tail][1]} ${fmt(ui.mu0, 0)}`)}
              <p class="insight">${decide(r, ui.alpha, { yes: 'Hay evidencia de que la venta media no coincide con ese valor.', no: 'No hay evidencia suficiente en contra. Eso no demuestra que sea exactamente ese valor: con pocas semanas es difícil notar diferencias.' })}</p>`;
          }
        } else if (ui.htest === 'prop') {
          const r = S.testProp({ x: so, n: wk, p0: ui.p0, alpha: ui.alpha, tail: ui.tail === 'two' ? 'gt' : ui.tail });
          c = `<p class="hint">Ejemplo: «¿se agota más seguido de lo que puedo tolerar?»</p>
            <div class="field-row">${field('in-p0', 'Proporción de semanas con faltante que toleras (p₀, de 0 a 1)', 'min="0.01" max="0.99"')}</div>${A_}
            ${testTable(r, `la proporción de semanas con faltante es ${fmt(ui.p0, 2)}`, `la proporción ${tailText[ui.tail === 'two' ? 'gt' : ui.tail][1]} ${fmt(ui.p0, 2)}`)}
            <p class="insight">${decide(r, ui.alpha, { yes: 'Se agota más seguido de lo que toleras.', no: 'No hay evidencia suficiente de que se agote más de lo tolerado.' })}</p>
            ${r.enough ? '' : '<p class="hint warn">La prueba exige n·p₀ y n·(1 − p₀) de al menos 5. Con tan pocas semanas el resultado es solo aproximado.</p>'}`;
        } else {
          const fc = forecastOf(p);
          if (!fc.ok) c = '<p class="hint warn">Necesitas más semanas registradas para evaluar los métodos.</p>';
          else if (fc.method === 'naive') c = '<p class="hint warn">Elegiste el método ingenuo en EcoPredict. Cambia a promedio móvil o suavizamiento para compararlo contra el ingenuo.</p>';
          else if (fc.r.idx.length < 3) c = '<p class="hint warn">Hay menos de 3 semanas de prueba. En EcoPredict, aumenta «semanas de prueba» o agrega más ventas.</p>';
          else {
            const d = fc.r.idx.map((i) => Math.abs(fc.r.raw[i] - fc.r.f.naive[i]) - Math.abs(fc.r.raw[i] - fc.r.f[fc.method][i]));
            const r = S.testPaired({ d, alpha: ui.alpha, tail: 'gt' });
            c = `<p class="hint">Se compara el error del método que elegiste en EcoPredict contra el del método ingenuo, semana por semana, en las ${d.length} semanas de prueba.</p>
              <div class="field-row"><div class="field"><label for="in-alpha">Riesgo aceptado (α)</label><select id="in-alpha"><option value="0.01">1 %</option><option value="0.05">5 %</option><option value="0.1">10 %</option></select></div></div>
              ${testTable(r, 'el método y el ingenuo se equivocan lo mismo (d = 0)', 'el método se equivoca menos que el ingenuo (d > 0)')}
              <p class="insight">El método se equivocó en promedio ${fmt(r.dbar, 1)} unidades menos que el ingenuo por semana. ${decide(r, ui.alpha, { yes: 'Hay evidencia de que el método mejora al ingenuo.', no: 'No hay evidencia suficiente de que sea mejor. Con pocas semanas de prueba la prueba tiene poca fuerza: no se puede concluir que sean iguales.' })}</p>
              <p class="hint">Esta prueba usa las diferencias de error semana a semana (prueba pareada, capítulo 9 del libro de Moya). Supone que esas diferencias son independientes entre semanas.</p>`;
          }
        }
        $('#in-c').innerHTML = c;
        if ($('#in-alpha')) $('#in-alpha').value = String(ui.alpha);
        if ($('#in-tail')) $('#in-tail').value = ui.htest === 'prop' && ui.tail === 'two' ? 'gt' : ui.tail;
        if ($('#in-mu0')) setVal($('#in-mu0'), ui.mu0);
        if ($('#in-p0')) setVal($('#in-p0'), ui.p0);

        /* D */
        const pq = p.sales.filter((s) => !s.stockout && Number.isFinite(s.price));
        const distinct = new Set(pq.map((s) => s.price)).size;
        let d = '';
        if (pq.length < 5 || distinct < 3) {
          d = `<p class="hint warn">Para esta sección hacen falta al menos 5 semanas con precio anotado (sin agotarse) y 3 precios distintos. Ahora hay ${pq.length} semanas y ${distinct} precios distintos. Anota el precio en Registro; el producto de ejemplo «Jugo de caja» ya lo trae.</p>`;
        } else {
          const P = pq.map((s) => s.price), Q = pq.map((s) => s.units);
          const m = S.priceSlope(P, Q);
          const tt = m.r * Math.sqrt((m.n - 2) / Math.max(1e-12, 1 - m.r * m.r));
          const pv = 2 * (1 - S.tCdf(Math.abs(tt), m.n - 2));
          d = `<div id="in-scatter" class="chart" style="min-height:260px"></div>
            <dl class="stat-list"><div><dt>Semanas usadas</dt><dd>${m.n}</dd></div><div><dt>Covarianza Cov(P, Q)</dt><dd>${fmt(S.cov(P, Q), 2)}</dd></div><div><dt>Correlación (r)</dt><dd>${fmt(m.r, 2)}</dd></div>
            <div><dt>Pendiente (b)</dt><dd>${fmt(m.slope, 2)} u. por Bs</dd></div><div><dt>Elasticidad aproximada</dt><dd>${fmt(m.elasticity, 2)}</dd></div><div><dt>Valor p de la correlación</dt><dd>${f4(pv)}</dd></div></dl>
            <p class="insight">${m.slope < 0 ? `Por cada Bs 1 que subió el precio, se vendieron cerca de ${fmt(Math.abs(m.slope), 1)} unidades menos por semana.` : 'En estas semanas no se ve que las ventas bajen cuando sube el precio.'} ${Math.abs(m.r) >= 0.7 && pv < 0.05 ? 'La relación es clara.' : 'La relación es débil o incierta con estos datos.'} ${m.elasticity > 1 ? 'Con elasticidad mayor que 1, subir el precio reduce el ingreso.' : 'Con elasticidad menor que 1, subir el precio suele aumentar el ingreso.'}</p>
            <button type="button" class="btn btn-ghost btn-sm" id="in-useE">Usar esta elasticidad en PrecioSmart</button>
            <p class="hint warn">Es una estimación exploratoria. Otros factores (feriados, competencia, clima) también mueven las ventas y no están en este cálculo.</p>`;
          $('#in-d').innerHTML = d;
          draw('#in-scatter', () => {
            const lo = Math.min(...P), hi = Math.max(...P);
            C.lineChart($('#in-scatter'), {
              height: 260, label: 'Cada punto es una semana: precio y unidades vendidas. La línea es la tendencia.',
              xLabel: 'Precio (Bs)', yLabel: 'Unidades', xFormat: (v) => fmt(v, 1), yFormat: (v) => fmt(v, 0),
              xDomain: [lo - 0.3, hi + 0.3], yDomain: [Math.max(0, Math.min(...Q) * 0.8), Math.max(...Q) * 1.08],
              series: [
                { name: 'Tendencia', color: ORANGE, width: 2.5, data: [[lo - 0.3, m.intercept + m.slope * (lo - 0.3)], [hi + 0.3, m.intercept + m.slope * (hi + 0.3)]] },
                { name: 'Semanas', color: NAVY, noLine: true, dots: true, data: P.map((x, i) => [x, Q[i]]) },
              ],
            });
          });
          $('#in-useE').addEventListener('click', () => {
            p.sim.E = Math.min(5, Math.max(0.1, Math.round(m.elasticity * 10) / 10)); p.sim.mode = 'assumed'; save();
            toast(`Elasticidad ${fmt(p.sim.E, 1)} guardada en PrecioSmart para este producto.`);
          });
          return;
        }
        $('#in-d').innerHTML = d;
      }

      const delegate = (id, ev, fn) => $(id).addEventListener(ev, fn);
      delegate('#in-conf', 'change', (e) => { ui.conf = Number(e.target.value); refreshInferencia(); });
      delegate('#in-cmp', 'change', (e) => { ui.cmp = e.target.value; refreshInferencia(); });
      delegate('#in-cmpmode', 'change', (e) => { ui.cmpMode = e.target.value; refreshInferencia(); });
      $$('input[name="in-ht"]').forEach((r) => r.addEventListener('change', () => { ui.htest = radioVal('in-ht'); refreshInferencia(); }));
      $('#in-c').addEventListener('change', (e) => {
        const t = e.target;
        if (t.id === 'in-alpha') ui.alpha = Number(t.value);
        else if (t.id === 'in-tail') ui.tail = t.value;
        else if (t.id === 'in-mu0') { const v = num(t); if (Number.isFinite(v)) ui.mu0 = v; }
        else if (t.id === 'in-p0') { const v = num(t); if (Number.isFinite(v) && v > 0 && v < 1) ui.p0 = v; }
        else return;
        refreshInferencia();
      });
      refreshers.inferencia = refreshInferencia;

      /* ==================================================================
         DISTRIBUCIONES (calculadora)
         ================================================================== */
      const MODELS = {
        binomial: {
          name: 'Binomial', discrete: true,
          story: 'Cuenta cuántas veces ocurre algo en n intentos, cuando cada intento es «sí» o «no» y siempre tiene la misma probabilidad. Ejemplo: de 10 clientes que entran, cada uno compra con probabilidad 0,3.',
          params: [['n', 'Número de intentos (n)', 10, { min: 1, step: 1 }], ['p', 'Probabilidad de «sí» en cada intento (p)', 0.3, { min: 0, max: 1, step: 0.01 }]],
          what: 'el número de éxitos', def: 3,
          pmf: (k, v) => S.binomPmf(k, v.n, v.p), cdf: (k, v) => S.binomCdf(k, v.n, v.p), max: (v) => v.n,
          mom: (v) => S.moments.binomial(v.n, v.p),
          formula: ['P(X = k) = C(n, k) · p<sup>k</sup> · (1 − p)<sup>n − k</sup>', 'E(X) = n·p ; Var(X) = n·p·(1 − p)'],
        },
        hyper: {
          name: 'Hipergeométrica', discrete: true,
          story: 'Cuenta cuántos «defectuosos» aparecen al revisar una muestra de un lote, sin devolver nada. Ejemplo: llega un lote de 40 unidades con 4 vencidas y revisas 5.',
          params: [['N', 'Tamaño del lote (N)', 40, { min: 2, step: 1 }], ['m', 'Defectuosos en el lote (m)', 4, { min: 0, step: 1 }], ['n', 'Unidades que revisas (n)', 5, { min: 1, step: 1 }]],
          what: 'el número de defectuosos encontrados', def: 1,
          pmf: (k, v) => S.hyperPmf(k, v.N, v.m, v.n), cdf: (k, v) => S.hyperCdf(k, v.N, v.m, v.n), max: (v) => Math.min(v.n, v.m),
          mom: (v) => S.moments.hyper(v.N, v.m, v.n),
          formula: ['P(X = k) = C(m, k) · C(N − m, n − k) / C(N, n)', 'E(X) = n·m / N'],
          note: (v) => `Se revisa el ${fmt((v.n / v.N) * 100, 1)} % del lote. ${v.n / v.N > 0.05 ? 'Como es más del 5 %, no conviene usar la binomial: aquí la hipergeométrica es la correcta.' : 'Como es menos del 5 %, la binomial daría casi lo mismo.'}`,
        },
        poisson: {
          name: 'Poisson', discrete: true,
          story: 'Cuenta eventos sueltos en un tiempo o espacio, cuando ocurren al azar con un promedio conocido. Ejemplo: en promedio entran 4 clientes por hora.',
          params: [['lam', 'Promedio de eventos (λ)', 4, { min: 0.1, step: 0.1 }]],
          what: 'el número de eventos', def: 6,
          pmf: (k, v) => S.poissonPmf(k, v.lam), cdf: (k, v) => S.poissonCdf(k, v.lam), max: (v) => Math.ceil(v.lam + 4.5 * Math.sqrt(v.lam)) + 2,
          mom: (v) => S.moments.poisson(v.lam),
          formula: ['P(X = k) = e<sup>−λ</sup> · λ<sup>k</sup> / k!', 'E(X) = Var(X) = λ'],
        },
        normal: {
          name: 'Normal', discrete: false,
          story: 'La campana: la mayoría de los valores quedan cerca del promedio y pocos en los extremos. Ejemplo: la demanda semanal de un producto de venta constante.',
          params: [['mu', 'Promedio (μ)', 120, { step: 1 }], ['sg', 'Desviación (σ)', 15, { min: 0.1, step: 0.5 }]],
          what: 'la demanda', def: 135, def2: 150,
          cdf: (x, v) => S.normCdf((x - v.mu) / v.sg), pdf: (x, v) => S.normPdf((x - v.mu) / v.sg) / v.sg,
          lo: (v) => v.mu - 3.8 * v.sg, hi: (v) => v.mu + 3.8 * v.sg,
          mom: (v) => S.moments.normal(v.mu, v.sg),
          formula: ['Z = (X − μ) / σ ; se busca Φ(Z) en la tabla Z', 'E(X) = μ ; Var(X) = σ²'],
        },
        uniform: {
          name: 'Uniforme', discrete: false,
          story: 'Todos los valores entre un mínimo y un máximo son igual de probables. Ejemplo: el proveedor entrega entre 2 y 5 días.',
          params: [['a', 'Mínimo (a)', 2, { step: 0.5 }], ['b', 'Máximo (b)', 5, { step: 0.5 }]],
          what: 'los días de entrega', def: 4, def2: 5,
          cdf: (x, v) => S.uniformCdf(x, v.a, v.b), pdf: (x, v) => (x >= v.a && x <= v.b ? 1 / (v.b - v.a) : 0),
          lo: (v) => v.a - (v.b - v.a) * 0.3, hi: (v) => v.b + (v.b - v.a) * 0.3,
          mom: (v) => S.moments.uniform(v.a, v.b),
          formula: ['P(X ≤ d) = (d − a) / (b − a)', 'E(X) = (a + b) / 2 ; Var(X) = (b − a)² / 12'],
        },
      };

      $('#view-distribuciones').innerHTML = `
      <div class="wrap">
        ${head('Distribuciones', 'Una calculadora de probabilidades con ejemplos de comercio. Elige un modelo, cambia los números y mira la probabilidad en el gráfico.')}
        <section class="panel" aria-labelledby="h-ds">
          <h2 id="h-ds" class="sr-only">Calculadora</h2>
          ${seg('ds-model', 'Modelo', Object.keys(MODELS).map((k) => [k, MODELS[k].name]))}
          <p id="ds-story" class="insight"></p>
          <div class="ds-grid">
            <div>
              <div id="ds-params" class="field-row"></div>
              <div class="field"><label for="ds-kind">Qué quieres calcular</label><select id="ds-kind"></select></div>
              <div class="field-row"><div class="field"><label for="ds-k" id="ds-k-lab">Valor</label><input id="ds-k" type="number" step="any" inputmode="decimal"></div>
              <div class="field" id="ds-k2-wrap"><label for="ds-k2">Hasta</label><input id="ds-k2" type="number" step="any" inputmode="decimal"></div></div>
              <ul id="ds-warn" class="alerts"></ul>
            </div>
            <div>
              <div class="pricetag pricetag-lg" aria-live="polite"><span id="ds-prob">0</span></div>
              <p id="ds-text" class="insight"></p>
              <dl class="stat-list" id="ds-mom"></dl>
            </div>
          </div>
          <div id="ds-chart" class="chart" style="min-height:260px"></div>
          <div id="ds-formula"></div>
        </section>
      </div>`;

      function refreshDist() {
        const M = MODELS[ui.dist];
        setRadio('ds-model', ui.dist);
        $('#ds-story').textContent = M.story;
        if (!ui.dvals[ui.dist]) { ui.dvals[ui.dist] = {}; M.params.forEach((q) => { ui.dvals[ui.dist][q[0]] = q[2]; }); }
        const v = ui.dvals[ui.dist];
        const kinds = M.discrete ? [['eq', 'P(X = k): exactamente k'], ['le', 'P(X ≤ k): k o menos'], ['ge', 'P(X ≥ k): k o más']]
          : [['le', 'P(X ≤ x): hasta x'], ['ge', 'P(X ≥ x): desde x'], ['btw', 'P(x₁ ≤ X ≤ x₂): entre dos valores']];
        if (!kinds.find((k) => k[0] === ui.dkind)) ui.dkind = kinds[0][0];
        if (!$('#ds-params').dataset.m || $('#ds-params').dataset.m !== ui.dist) {
          $('#ds-params').dataset.m = ui.dist;
          $('#ds-params').innerHTML = M.params.map((q) => field('dsp-' + q[0], q[1], Object.entries(q[3]).map(([a, b]) => `${a}="${b}"`).join(' '))).join('');
          $$('#ds-params input').forEach((inp) => inp.addEventListener('change', () => {
            const x = num(inp); const key = inp.id.slice(4);
            if (Number.isFinite(x)) ui.dvals[ui.dist][key] = x;
            ui.dk = null; refreshDist();
          }));
          ui.dk = null; ui.dk2 = null;
        }
        M.params.forEach((q) => setVal($('#dsp-' + q[0]), v[q[0]]));
        $('#ds-kind').innerHTML = kinds.map((k) => `<option value="${k[0]}">${k[1]}</option>`).join('');
        $('#ds-kind').value = ui.dkind;
        if (ui.dk === null) { ui.dk = M.def; ui.dk2 = M.def2 !== undefined ? M.def2 : M.def + 1; }
        setVal($('#ds-k'), ui.dk); setVal($('#ds-k2'), ui.dk2);
        $('#ds-k2-wrap').hidden = ui.dkind !== 'btw';
        $('#ds-k-lab').textContent = ui.dkind === 'btw' ? 'Desde (x₁)' : M.discrete ? 'Valor k (número entero)' : 'Valor x';
        const warn = [];
        // validar parámetros
        let invalid = '';
        if (ui.dist === 'binomial') { if (!Number.isInteger(v.n) || v.n < 1) invalid = 'n debe ser un entero positivo.'; else if (v.p < 0 || v.p > 1) invalid = 'p debe estar entre 0 y 1.'; }
        if (ui.dist === 'hyper') { if (![v.N, v.m, v.n].every(Number.isInteger) || v.m > v.N || v.n > v.N || v.m < 0) invalid = 'Usa enteros, con m y n no mayores que N.'; }
        if (ui.dist === 'poisson' && !(v.lam > 0)) invalid = 'λ debe ser mayor que 0.';
        if (ui.dist === 'normal' && !(v.sg > 0)) invalid = 'σ debe ser mayor que 0.';
        if (ui.dist === 'uniform' && !(v.b > v.a)) invalid = 'El máximo debe ser mayor que el mínimo.';
        if (M.discrete && !Number.isInteger(ui.dk)) invalid = invalid || 'k debe ser un número entero.';
        if (invalid) { $('#ds-warn').innerHTML = `<li>${esc(invalid)}</li>`; $('#ds-prob').textContent = '—'; $('#ds-text').textContent = ''; $('#ds-mom').innerHTML = ''; $('#ds-chart').innerHTML = ''; return; }
        // probabilidad
        const k = ui.dk, k2 = Math.max(ui.dk2, ui.dk);
        let P, desc;
        if (M.discrete) {
          if (ui.dkind === 'eq') { P = M.pmf(k, v); desc = `sea exactamente ${fmt(k, 0)}`; }
          else if (ui.dkind === 'le') { P = M.cdf(k, v); desc = `sea ${fmt(k, 0)} o menos`; }
          else { P = 1 - M.cdf(k - 1, v); desc = `sea ${fmt(k, 0)} o más`; }
        } else if (ui.dkind === 'le') { P = M.cdf(k, v); desc = `sea ${fmt(k, 1)} o menos`; }
        else if (ui.dkind === 'ge') { P = 1 - M.cdf(k, v); desc = `sea ${fmt(k, 1)} o más`; }
        else { P = M.cdf(k2, v) - M.cdf(k, v); desc = `esté entre ${fmt(k, 1)} y ${fmt(k2, 1)}`; }
        P = Math.min(1, Math.max(0, P));
        $('#ds-prob').textContent = pct(P, 1);
        $('#ds-text').textContent = `La probabilidad de que ${M.what} ${desc} es ${pct(P, 2)}. En 100 situaciones iguales, pasaría cerca de ${fmt(P * 100, 0)} veces.`;
        const mm = M.mom(v);
        $('#ds-mom').innerHTML = `<div><dt>Esperanza (promedio)</dt><dd>${fmt(mm.E, 2)}</dd></div><div><dt>Varianza</dt><dd>${fmt(mm.V, 2)}</dd></div><div><dt>Desviación</dt><dd>${fmt(Math.sqrt(mm.V), 2)}</dd></div>`;
        if (M.note) warn.push(M.note(v));
        $('#ds-warn').innerHTML = warn.map((t) => `<li>${esc(t)}</li>`).join('');
        $('#ds-formula').innerHTML = formulaBox(M.formula);
        draw('#ds-chart', () => {
          if (M.discrete) {
            const mx = M.max(v);
            const inEv = (i) => (ui.dkind === 'eq' ? i === k : ui.dkind === 'le' ? i <= k : i >= k);
            const bars = [];
            for (let i = 0; i <= mx; i++) bars.push({ x0: i - 0.45, x1: i + 0.45, v: M.pmf(i, v), color: inEv(i) ? BLUE : SKY });
            C.barChart($('#ds-chart'), { height: 260, label: `Probabilidades del modelo ${M.name}. Se marcan las que suman la respuesta.`, bars, xInt: mx <= 40, xLabel: 'Valor de X', yFormat: (y) => pct(y, 0) });
          } else {
            const lo = M.lo(v), hi = M.hi(v), pts = [];
            for (let i = 0; i <= 120; i++) { const x = lo + ((hi - lo) * i) / 120; pts.push([x, M.pdf(x, v)]); }
            const a = ui.dkind === 'le' ? lo : k, b = ui.dkind === 'ge' ? hi : ui.dkind === 'btw' ? k2 : k;
            const sel = pts.filter((q) => q[0] >= a && q[0] <= b);
            if (ui.dist === 'uniform') { pts.splice(0, pts.length, [lo, 0], [v.a, 0], [v.a, 1 / (v.b - v.a)], [v.b, 1 / (v.b - v.a)], [v.b, 0], [hi, 0]); }
            const selU = ui.dist === 'uniform' ? [[Math.max(a, v.a), 0], [Math.max(a, v.a), 1 / (v.b - v.a)], [Math.min(b, v.b), 1 / (v.b - v.a)], [Math.min(b, v.b), 0]].filter(() => Math.min(b, v.b) > Math.max(a, v.a)) : sel;
            C.lineChart($('#ds-chart'), {
              height: 260, label: `Gráfico del modelo ${M.name}. El área azul es la probabilidad pedida.`, xLabel: 'Valor de X', xDomain: [lo, hi], xFormat: (x) => fmt(x, 1), yFormat: () => '',
              yDomain: [0, Math.max(...pts.map((q) => q[1])) * 1.12],
              series: [{ name: 'Probabilidad', color: BLUE, area: BLUE, noLine: true, data: selU }, { name: 'Curva', color: NAVY, width: 2.2, data: pts }],
            });
          }
        });
      }
      $$('input[name="ds-model"]').forEach((r) => r.addEventListener('change', () => { ui.dist = radioVal('ds-model'); ui.dk = null; $('#ds-params').dataset.m = ''; refreshDist(); }));
      $('#ds-kind').addEventListener('change', (e) => { ui.dkind = e.target.value; refreshDist(); });
      $('#ds-k').addEventListener('change', (e) => { const x = num(e.target); if (Number.isFinite(x)) ui.dk = x; refreshDist(); });
      $('#ds-k2').addEventListener('change', (e) => { const x = num(e.target); if (Number.isFinite(x)) ui.dk2 = x; refreshDist(); });
      refreshers.distribuciones = refreshDist;

      /* ==================================================================
         MUESTREO
         ================================================================== */
      $('#view-muestreo').innerHTML = `
      <div class="wrap">
        ${head('Muestreo', 'No siempre puedes revisar todo. Aquí calculas cuántos datos necesitas y cómo elegirlos bien.')}

        <section class="panel" aria-labelledby="h-ms1">
          <h2 id="h-ms1">1. ¿Cuántos datos necesito?</h2>
          <p class="hint">Cuanto menos error aceptes, más datos hacen falta. El informe usaba «10 a 15 semanas» como regla práctica; esta fórmula lo convierte en un cálculo.</p>
          <div class="ds-grid">
            <div>
              ${seg('ms-mode', 'Qué quieres estimar', [['media', 'Un promedio (ventas semanales)'], ['prop', 'Una proporción (semanas con faltante)']])}
              ${confSelect('ms-conf')}
              <div id="ms-fields"></div>
              <button type="button" class="btn btn-ghost btn-sm" id="ms-fill">Usar las ventas del producto actual</button>
            </div>
            <div>
              <div class="pricetag pricetag-lg" aria-live="polite"><span id="ms-n">0</span><span class="cur" id="ms-unit">semanas</span></div>
              <ol id="ms-steps" class="calc-steps"></ol>
              <p id="ms-text" class="insight"></p>
            </div>
          </div>
          <div class="table-wrap"><table class="ledger" id="ms-table"><thead><tr><th scope="col">Error que aceptas</th><th scope="col" class="num">Datos necesarios</th></tr></thead><tbody></tbody></table></div>
          ${formulaBox(['Para un promedio: <b>n = (z · σ / E)²</b>', 'Para una proporción: <b>n = z² · p · (1 − p) / E²</b> (si no sabes p, usa 0,5: es el caso más exigente)', 'Población pequeña (N): <b>n = n₀ / (1 + (n₀ − 1) / N)</b>', 'z viene de la tabla Z: 90 % → 1,645; 95 % → 1,96; 99 % → 2,576.'])}
        </section>

        <section class="panel" aria-labelledby="h-ms2">
          <h2 id="h-ms2">2. ¿Cómo elijo la muestra?</h2>
          <p class="hint">Ejemplo de comercio: tienes 40 productos en el inventario y quieres contar solo 8. Elige el tipo de muestreo y sortea.</p>
          <div class="ds-grid">
            <div>
              ${seg('sp-type', 'Tipo de muestreo', [['simple', 'Simple al azar'], ['sist', 'Sistemático'], ['estr', 'Estratificado'], ['cong', 'Por conglomerados']])}
              <div id="sp-fields"></div>
              <button type="button" class="btn btn-dark btn-sm" id="sp-go">Sortear otra vez</button>
            </div>
            <div>
              <p id="sp-expl" class="insight"></p>
              <ul id="sp-picks" class="chips" aria-live="polite"></ul>
              <p id="sp-detail" class="hint"></p>
            </div>
          </div>
          ${formulaBox(['Sistemático: <b>k = N / n</b>; se elige un inicio al azar entre 1 y k y luego uno cada k.', 'Estratificado (reparto proporcional): <b>nₕ = n · Nₕ / N</b>.', 'Simple: todos tienen la misma probabilidad. Conglomerados: se eligen grupos completos al azar.'])}
        </section>

        <section class="panel" aria-labelledby="h-ms3">
          <h2 id="h-ms3">3. ¿Por qué un promedio de muchas semanas es más estable?</h2>
          <p class="hint">Se toman muchas muestras de las ventas del producto actual y se calcula el promedio de cada una. Mueve el tamaño de la muestra y mira cómo los promedios se juntan alrededor del verdadero.</p>
          <div class="field"><label for="ms-clt">Semanas por muestra: <strong id="ms-clt-out">10</strong></label><input id="ms-clt" class="range" type="range" min="1" max="40" step="1" value="10"></div>
          <div id="ms-clt-chart" class="chart" style="min-height:250px"></div>
          <dl class="stat-list" id="ms-clt-stats"></dl>
          <p id="ms-clt-text" class="insight"></p>
          ${formulaBox(['Media de las medias: <b>μ<sub>x̄</sub> = μ</b>', 'Error estándar: <b>σ<sub>x̄</sub> = σ / √n</b>', 'Teorema del límite central: con n ≥ 30 la media muestral se reparte casi como una campana, aunque los datos originales no lo hagan.'])}
        </section>
      </div>`;

      function msFields() {
        const m = ui.ssMode;
        $('#ms-fields').innerHTML = (m === 'media'
          ? field('ms-sigma', 'Variación esperada (σ, en unidades)', 'min="0.1"', 'Si no la conoces, usa el botón de abajo.')
          : field('ms-p', 'Proporción esperada (p, de 0 a 1)', 'min="0.01" max="0.99"', 'Si no tienes idea, usa 0,5.')) +
          field('ms-e', m === 'media' ? 'Error que aceptas (E, en unidades)' : 'Error que aceptas (E, de 0 a 1)', 'min="0.001"') +
          field('ms-N', 'Total de la población (N, opcional)', 'min="1" step="1"', 'Déjalo vacío si el total es muy grande o no lo conoces.');
        $$('#ms-fields input').forEach((i) => i.addEventListener('change', readMs));
        setVal($('#ms-sigma'), ui.ssSigma); setVal($('#ms-p'), ui.ssP); setVal($('#ms-e'), ui.ssE); setVal($('#ms-N'), ui.ssN);
      }
      function readMs() {
        const g = (id) => $(id) ? num($(id)) : NaN;
        if (Number.isFinite(g('#ms-sigma')) && g('#ms-sigma') > 0) ui.ssSigma = g('#ms-sigma');
        if (Number.isFinite(g('#ms-p')) && g('#ms-p') > 0 && g('#ms-p') < 1) ui.ssP = g('#ms-p');
        if (Number.isFinite(g('#ms-e')) && g('#ms-e') > 0) ui.ssE = g('#ms-e');
        const N = g('#ms-N'); ui.ssN = Number.isFinite(N) && N >= 1 ? Math.round(N) : '';
        refreshMs();
      }
      function refreshMs() {
        setRadio('ms-mode', ui.ssMode);
        $('#ms-conf').value = String(ui.ssConf);
        const m = ui.ssMode, conf = ui.ssConf, z = S.zCrit(conf);
        const calc = (E_) => { const n0 = m === 'media' ? S.nMean(conf, ui.ssSigma, E_) : S.nProp(conf, ui.ssP, E_); return { n0, n: ui.ssN ? Math.min(S.nFinite(n0, ui.ssN), ui.ssN) : n0 }; };
        const r = calc(ui.ssE);
        $('#ms-n').textContent = fmt(r.n, 0);
        $('#ms-unit').textContent = m === 'media' ? 'datos (semanas)' : 'datos (semanas)';
        const steps = [];
        steps.push(`Con ${pct(conf, 0)} de confianza, z = ${fmt(z, 3)}.`);
        steps.push(m === 'media'
          ? `n₀ = (z · σ / E)² = (${fmt(z, 3)} · ${fmt(ui.ssSigma, 2)} / ${fmt(ui.ssE, 2)})² = ${fmt(Math.pow((z * ui.ssSigma) / ui.ssE, 2), 2)}, que se redondea hacia arriba a ${fmt(r.n0, 0)}.`
          : `n₀ = z² · p · (1 − p) / E² = ${fmt(z * z, 3)} · ${fmt(ui.ssP, 2)} · ${fmt(1 - ui.ssP, 2)} / ${fmt(ui.ssE * ui.ssE, 4)} = ${fmt((z * z * ui.ssP * (1 - ui.ssP)) / (ui.ssE * ui.ssE), 2)}, que se redondea hacia arriba a ${fmt(r.n0, 0)}.`);
        if (ui.ssN) steps.push(`Como la población es finita (N = ${fmt(ui.ssN, 0)}): n = n₀ / (1 + (n₀ − 1) / N) = ${fmt(r.n, 0)}.`);
        $('#ms-steps').innerHTML = steps.map((t) => `<li>${t}</li>`).join('');
        const have = cur().sales.length;
        $('#ms-text').textContent = m === 'media'
          ? `Para estimar la venta semanal promedio con un error de ±${fmt(ui.ssE, 1)} unidades necesitas unos ${fmt(r.n, 0)} datos. De «${cur().name}» tienes ${have} semanas. ${have >= r.n ? 'Ya alcanzan.' : 'Todavía faltan ' + fmt(r.n - have, 0) + '.'} La regla de «10 a 15 semanas» solo sirve si la variación es pequeña frente al error que aceptas.`
          : `Para estimar una proporción con un error de ±${fmt(ui.ssE * 100, 1)} puntos necesitas unos ${fmt(r.n, 0)} datos.`;
        const levels = m === 'media' ? [ui.ssE * 0.5, ui.ssE, ui.ssE * 2] : [0.01, 0.05, 0.1];
        $('#ms-table tbody').innerHTML = levels.map((e) => `<tr><td>${m === 'media' ? '± ' + fmt(e, 2) + ' u.' : '± ' + fmt(e * 100, 0) + ' puntos'}</td><td class="num">${fmt(calc(e).n, 0)}</td></tr>`).join('');
      }
      $$('input[name="ms-mode"]').forEach((r) => r.addEventListener('change', () => { ui.ssMode = radioVal('ms-mode'); if (ui.ssMode === 'prop') ui.ssE = 0.05; else if (ui.ssE < 0.5) ui.ssE = 5; msFields(); refreshMs(); }));
      $('#ms-conf').addEventListener('change', (e) => { ui.ssConf = Number(e.target.value); refreshMs(); });
      $('#ms-fill').addEventListener('click', () => {
        const cl = clean(cur()); const base = cl.length >= 2 ? cl : allUnits(cur());
        if (base.length < 2 || ui.ssMode !== 'media') { toast('Cambia a «Un promedio» y usa un producto con al menos 2 semanas.'); return; }
        ui.ssSigma = Math.round(S.sd(base) * 10) / 10 || 1; ui.ssE = Math.max(0.5, Math.round(S.mean(base) * 0.1 * 10) / 10);
        msFields(); refreshMs(); toast('Se usó la variación del producto y un error del 10 % del promedio.');
      });

      const SP_TEXT = {
        simple: 'Muestreo simple al azar: todos tienen la misma probabilidad. Úsalo cuando la población es parecida entre sí.',
        sist: 'Muestreo sistemático: eliges un inicio al azar y luego uno cada k. Es fácil de hacer en un estante o una lista ordenada.',
        estr: 'Muestreo estratificado: separas en grupos distintos (por ejemplo, categorías) y tomas de cada grupo en proporción a su tamaño.',
        cong: 'Muestreo por conglomerados: eliges grupos enteros al azar (por ejemplo, estantes) y revisas todo lo que hay en ellos.',
      };
      function spFields() {
        const t = ui.spType;
        let h = '';
        if (t === 'cong') h = field('sp-nc', 'Número de grupos (estantes, comercios…)', 'min="2" step="1"') + field('sp-take', 'Cuántos grupos eliges', 'min="1" step="1"');
        else if (t === 'estr') h = `<div class="field"><label for="sp-str">Tamaño de cada grupo, separados por comas</label><input id="sp-str" type="text" inputmode="text"><p class="hint">Ejemplo: 50, 30, 20 (tres categorías).</p></div>` + field('sp-n', 'Tamaño de la muestra (n)', 'min="1" step="1"');
        else h = field('sp-N', 'Total de elementos (N)', 'min="2" step="1"') + field('sp-n', 'Tamaño de la muestra (n)', 'min="1" step="1"');
        $('#sp-fields').innerHTML = h;
        setVal($('#sp-N'), ui.spN); setVal($('#sp-n'), ui.spn); setVal($('#sp-nc'), ui.spClusters); setVal($('#sp-take'), ui.spTake);
        if ($('#sp-str')) $('#sp-str').value = ui.spStrata;
        $$('#sp-fields input').forEach((i) => i.addEventListener('change', () => {
          const v = (id) => ($(id) ? num($(id)) : NaN);
          const pos = (x) => Number.isFinite(x) && x >= 1 ? Math.round(x) : null;
          if (pos(v('#sp-N'))) ui.spN = pos(v('#sp-N'));
          if (pos(v('#sp-n'))) ui.spn = pos(v('#sp-n'));
          if (pos(v('#sp-nc'))) ui.spClusters = pos(v('#sp-nc'));
          if (pos(v('#sp-take'))) ui.spTake = pos(v('#sp-take'));
          if ($('#sp-str')) ui.spStrata = $('#sp-str').value;
          refreshSp();
        }));
      }
      function refreshSp() {
        setRadio('sp-type', ui.spType);
        $('#sp-expl').textContent = SP_TEXT[ui.spType];
        const rand = S.rng(ui.spSeed);
        let picks = [], detail = '', err = '';
        const t = ui.spType;
        if (t === 'simple') {
          const n = Math.min(ui.spn, ui.spN); picks = S.simpleSample(ui.spN, n, rand);
          detail = `Se eligieron ${picks.length} de ${ui.spN}. Cada elemento tenía ${pct(n / ui.spN, 1)} de probabilidad.`;
        } else if (t === 'sist') {
          const n = Math.min(ui.spn, ui.spN); const r = S.systematicSample(ui.spN, n, rand); picks = r.picks;
          detail = `k = N / n = ${fmt(ui.spN, 0)} / ${fmt(n, 0)} ≈ ${fmt(r.k, 0)}. Inicio al azar: ${r.start}. Luego se toma uno cada ${fmt(r.k, 0)}.`;
        } else if (t === 'estr') {
          const sizes = ui.spStrata.split(/[,;\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
          if (sizes.length < 2) err = 'Escribe al menos dos grupos con números mayores que 0.';
          else if (ui.spn > sizes.reduce((a, b) => a + b, 0)) err = 'La muestra no puede ser mayor que el total.';
          else {
            const alloc = S.stratifiedAllocation(sizes, ui.spn); const N = sizes.reduce((a, b) => a + b, 0); let off = 0;
            sizes.forEach((sz, i) => { const pk = S.simpleSample(sz, Math.min(alloc[i], sz), rand); picks.push(...pk.map((x) => `G${i + 1}-${x}`)); off += sz; });
            detail = 'Reparto proporcional: ' + sizes.map((sz, i) => `grupo ${i + 1}: ${alloc[i]} de ${sz} (${fmt(ui.spn, 0)} × ${fmt(sz, 0)} / ${fmt(N, 0)})`).join('; ') + '.';
          }
        } else {
          const take = Math.min(ui.spTake, ui.spClusters); picks = S.clusterSample(ui.spClusters, take, rand).map((x) => 'Grupo ' + x);
          detail = `Se eligieron ${take} de ${ui.spClusters} grupos. Se revisa todo lo que hay en ellos.`;
        }
        $('#sp-picks').innerHTML = err ? '' : picks.map((x) => `<li>${esc(String(x))}</li>`).join('');
        $('#sp-detail').textContent = err || detail;
      }
      $$('input[name="sp-type"]').forEach((r) => r.addEventListener('change', () => { ui.spType = radioVal('sp-type'); spFields(); refreshSp(); }));
      $('#sp-go').addEventListener('click', () => { ui.spSeed = Math.floor(Math.random() * 1e9); refreshSp(); });

      function refreshClt() {
        const p = cur(); const cl = clean(p); const data = cl.length >= 3 ? cl : allUnits(p);
        $('#ms-clt').value = ui.clt; $('#ms-clt-out').textContent = ui.clt;
        if (data.length < 3) { $('#ms-clt-chart').innerHTML = '<p class="chart-empty">Este producto necesita al menos 3 semanas registradas.</p>'; $('#ms-clt-stats').innerHTML = ''; $('#ms-clt-text').textContent = ''; return; }
        const mu = S.mean(data), sg = S.sd(data) || 1e-6;
        const n = ui.clt, reps = 1500;
        const means = S.sampleMeans(data, n, reps, S.rng(5));
        const lo = mu - 3.2 * sg, hi = mu + 3.2 * sg, bins = 28;
        const hist = S.histogram(means, bins, lo, hi);
        const se = sg / Math.sqrt(n), bw = (hi - lo) / bins;
        const bars = hist.map((h) => ({ x0: h.x0, x1: h.x1, v: h.n / reps, color: BLUE }));
        const curve = []; for (let i = 0; i <= 100; i++) { const x = lo + ((hi - lo) * i) / 100; curve.push([x, S.normPdf((x - mu) / se) / se * bw]); }
        $('#ms-clt-chart').dataset.ready = '1';
        draw('#ms-clt-chart', () => C.barChart($('#ms-clt-chart'), {
          height: 250, label: `Promedios de ${reps} muestras de ${n} semanas. La curva naranja es la campana que predice la teoría.`,
          bars, curve, markers: [{ x: mu, label: 'Promedio verdadero', color: NAVY }], xLabel: 'Promedio de la muestra (unidades)', xFormat: (v) => fmt(v, 0), yFormat: (v) => pct(v, 0),
        }));
        const obs = S.sd(means);
        $('#ms-clt-stats').innerHTML = `<div><dt>Promedio de los datos (μ)</dt><dd>${fmt(mu, 1)}</dd></div><div><dt>Promedio de los promedios</dt><dd>${fmt(S.mean(means), 1)}</dd></div><div><dt>Variación de los datos (σ)</dt><dd>${fmt(sg, 1)}</dd></div><div><dt>Variación de los promedios</dt><dd>${fmt(obs, 1)}</dd></div><div><dt>Lo que predice σ / √n</dt><dd>${fmt(se, 1)}</dd></div>`;
        $('#ms-clt-text').textContent = `Con ${n} ${n === 1 ? 'semana' : 'semanas'} por muestra, los promedios se mueven ±${fmt(obs, 1)} unidades alrededor del verdadero. Con más semanas se juntan más y la forma se parece a una campana. Esto se simula a partir de las semanas normales registradas de «${p.name}».`;
      }
      $('#ms-clt').addEventListener('input', (e) => { ui.clt = Number(e.target.value); refreshClt(); });

      msFields(); spFields();
      refreshers.muestreo = () => { msFields(); refreshMs(); spFields(); refreshSp(); refreshClt(); };
    },
  };
})();
