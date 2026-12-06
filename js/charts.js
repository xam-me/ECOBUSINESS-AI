/* ==========================================================================
   EcoBusiness AI - Gráficos de líneas en SVG (sin librerías externas)
   ========================================================================== */
(function (root) {
  'use strict';

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceTicks(min, max, count) {
    if (!(max > min)) max = min + 1;
    const step0 = (max - min) / count;
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const start = Math.floor(min / step) * step;
    const ticks = [];
    for (let v = start; v <= max + step * 0.999; v += step) ticks.push(+v.toFixed(10));
    return ticks;
  }

  const THEMES = {
    light: { text: '#51647F', grid: '#D5E3F5', axis: '#8DA9CF', ink: '#0B2A52', bg: '#FFFFFF' },
    dark: { text: '#B4CCE4', grid: 'rgba(255,255,255,.14)', axis: 'rgba(255,255,255,.35)', ink: '#FFFFFF', bg: '#0B2A52' },
  };

  /**
   * o = {
   *   height, theme: 'light'|'dark', label (texto para lectores de pantalla),
   *   xLabel, yLabel, xInt (solo enteros en x), yFormat(v), xFormat(v),
   *   xDomain:[min,max], yDomain:[min,max],
   *   series: [{ name, color, width, dash, dots, dotStyle(pt, i), data:[[x,y]|null,...] }],
   *   markers: [{ x, y, label, color }],
   *   cursor: { x, color },
   *   hoverTitle(x), hoverValue(seriesName, y)
   * }
   */
  function lineChart(host, o) {
    const th = THEMES[o.theme || 'light'];
    const W = Math.max(280, Math.round(host.clientWidth || 600));
    const H = o.height || 300;
    const m = { t: 22, r: 18, b: o.xLabel ? 50 : 32, l: o.yLabel ? 66 : 56 };
    const iw = W - m.l - m.r;
    const ih = H - m.t - m.b;

    const pts = [];
    o.series.forEach((s) => s.data.forEach((p) => p && Number.isFinite(p[1]) && pts.push(p)));
    if (!pts.length) {
      host.innerHTML = '<p class="chart-empty">No hay datos para dibujar.</p>';
      return;
    }
    let x0 = Math.min(...pts.map((p) => p[0]));
    let x1 = Math.max(...pts.map((p) => p[0]));
    if (o.xDomain) [x0, x1] = o.xDomain;
    if (x1 === x0) x1 = x0 + 1;
    const yTicks = niceTicks(o.yDomain ? o.yDomain[0] : Math.min(0, Math.min(...pts.map((p) => p[1]))),
      o.yDomain ? o.yDomain[1] : Math.max(...pts.map((p) => p[1])), 5);
    const y0 = yTicks[0];
    const y1 = yTicks[yTicks.length - 1];

    let xTicks = o.xTicks;
    if (!xTicks) {
      xTicks = niceTicks(x0, x1, Math.max(3, Math.min(8, Math.floor(iw / 70)))).filter((v) => v >= x0 - 1e-9 && v <= x1 + 1e-9);
      if (o.xInt) xTicks = xTicks.filter((v) => Number.isInteger(v));
    }

    const sx = (x) => m.l + ((x - x0) / (x1 - x0)) * iw;
    const sy = (y) => m.t + ih - ((y - y0) / (y1 - y0)) * ih;
    const yf = o.yFormat || ((v) => String(v));
    const xf = o.xFormat || ((v) => String(v));

    let g = '';
    // cuadrícula horizontal + etiquetas del eje y
    yTicks.forEach((v) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="${v === 0 ? th.axis : th.grid}" stroke-width="1"/>`;
      g += `<text x="${m.l - 8}" y="${sy(v) + 4}" text-anchor="end" fill="${th.text}" font-size="12">${esc(yf(v))}</text>`;
    });
    xTicks.forEach((v) => {
      g += `<line x1="${sx(v)}" x2="${sx(v)}" y1="${H - m.b}" y2="${H - m.b + 4}" stroke="${th.axis}"/>`;
      g += `<text x="${sx(v)}" y="${H - m.b + 18}" text-anchor="middle" fill="${th.text}" font-size="12">${esc(xf(v))}</text>`;
    });
    if (o.xLabel) g += `<text x="${m.l + iw / 2}" y="${H - 6}" text-anchor="middle" fill="${th.text}" font-size="12.5">${esc(o.xLabel)}</text>`;
    if (o.yLabel) g += `<text transform="translate(14 ${m.t + ih / 2}) rotate(-90)" text-anchor="middle" fill="${th.text}" font-size="12.5">${esc(o.yLabel)}</text>`;

    // marcadores verticales (por ejemplo, los dos precios óptimos)
    const placed = [];
    (o.markers || []).forEach((mk) => {
      const x = sx(mk.x);
      g += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}" stroke="${mk.color}" stroke-width="1.5" stroke-dasharray="3 4" opacity=".9"/>`;
      if (mk.y !== undefined) g += `<circle cx="${x}" cy="${sy(mk.y)}" r="5" fill="${th.bg}" stroke="${mk.color}" stroke-width="2.5"/>`;
      if (mk.label) {
        const right = x > W - m.r - 110;
        const clash = placed.filter((px) => Math.abs(px - x) < 120).length;
        placed.push(x);
        const ly = mk.bottom ? H - m.b - 8 : m.t + 12 + clash * 15;
        g += `<text x="${x + (right ? -6 : 6)}" y="${ly}" text-anchor="${right ? 'end' : 'start'}" fill="${mk.labelColor || mk.color}" font-size="12" font-weight="700">${esc(mk.label)}</text>`;
      }
    });

    // series
    o.series.forEach((s) => {
      let d = '';
      let pen = false;
      s.data.forEach((p) => {
        if (!p || !Number.isFinite(p[1])) { pen = false; return; }
        d += `${pen ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`;
        pen = true;
      });
      if (d && s.area) {
        const pp = s.data.filter((p) => p && Number.isFinite(p[1]));
        g += `<path d="${d}L${sx(pp[pp.length - 1][0]).toFixed(1)} ${sy(Math.max(y0, 0))}L${sx(pp[0][0]).toFixed(1)} ${sy(Math.max(y0, 0))}Z" fill="${s.area}" opacity=".35" stroke="none"/>`;
      }
      if (d && !s.noLine) g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.5}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`;
      if (s.dots) {
        s.data.forEach((p, i) => {
          if (!p || !Number.isFinite(p[1])) return;
          const st = s.dotStyle ? s.dotStyle(p, i) : {};
          g += `<circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="${st.r || 3.5}" fill="${st.fill || s.color}" stroke="${st.stroke || th.bg}" stroke-width="${st.sw || 1.5}"/>`;
        });
      }
    });

    // cursor (el precio que marca el deslizador)
    if (o.cursor) {
      const x = sx(o.cursor.x);
      g += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}" stroke="${o.cursor.color || th.ink}" stroke-width="2"/>`;
      (o.cursor.dots || []).forEach((d) => {
        g += `<circle cx="${x}" cy="${sy(d.y)}" r="6" fill="${d.color}" stroke="${th.bg}" stroke-width="2.5"/>`;
      });
    }

    host.innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label || 'Gráfico')}" font-family="inherit">${g}</svg>` +
      '<div class="chart-tip" hidden></div>';

    // ---- Lectura al pasar el puntero o el dedo ----
    if (o.hoverTitle) {
      const svg = host.querySelector('svg');
      const tip = host.querySelector('.chart-tip');
      const xs = [...new Set(pts.map((p) => p[0]))].sort((a, b) => a - b);
      const show = (ev) => {
        const r = svg.getBoundingClientRect();
        const px = ((ev.clientX - r.left) / r.width) * W;
        const xv = x0 + ((px - m.l) / iw) * (x1 - x0);
        const near = xs.reduce((b, v) => (Math.abs(v - xv) < Math.abs(b - xv) ? v : b), xs[0]);
        let html = `<strong>${esc(o.hoverTitle(near))}</strong>`;
        o.series.forEach((s) => {
          const p = s.data.find((q) => q && q[0] === near);
          if (p && Number.isFinite(p[1])) {
            const val = o.hoverValue ? o.hoverValue(s.name, p[1]) : yf(p[1]);
            html += `<span><i style="background:${s.color}"></i>${esc(s.name)}: ${esc(val)}</span>`;
          }
        });
        tip.innerHTML = html;
        tip.hidden = false;
        const hw = host.clientWidth;
        const left = (sx(near) / W) * hw;
        tip.style.left = `${Math.min(Math.max(left, 70), hw - 70)}px`;
      };
      svg.addEventListener('pointermove', show);
      svg.addEventListener('pointerdown', show);
      svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    }
  }


  /**
   * Gráfico de barras / histograma.
   * o = { height, label, xLabel, yLabel, yFormat, xFormat, xInt, xTicks,
   *       bars:[{x0,x1,v,color}], curve:[[x,y]], curveColor, markers:[{x,label,color}] , yMax }
   */
  function barChart(host, o) {
    const th = THEMES[o.theme || 'light'];
    const W = Math.max(280, Math.round(host.clientWidth || 600));
    const H = o.height || 260;
    const m = { t: 22, r: 18, b: o.xLabel ? 50 : 32, l: o.yLabel ? 66 : 52 };
    const iw = W - m.l - m.r;
    const ih = H - m.t - m.b;
    if (!o.bars || !o.bars.length) { host.innerHTML = '<p class="chart-empty">No hay datos para dibujar.</p>'; return; }
    const x0 = Math.min(...o.bars.map((b) => b.x0));
    const x1 = Math.max(...o.bars.map((b) => b.x1));
    const ymax = o.yMax || Math.max(...o.bars.map((b) => b.v), ...(o.curve || []).map((p) => p[1]), 1e-9);
    const yTicks = niceTicks(0, ymax, 4);
    const y1 = yTicks[yTicks.length - 1];
    const sx = (x) => m.l + ((x - x0) / (x1 - x0)) * iw;
    const sy = (y) => m.t + ih - (y / y1) * ih;
    const yf = o.yFormat || ((v) => String(v));
    const xf = o.xFormat || ((v) => String(v));
    let g = '';
    yTicks.forEach((v) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="${v === 0 ? th.axis : th.grid}"/>`;
      g += `<text x="${m.l - 8}" y="${sy(v) + 4}" text-anchor="end" fill="${th.text}" font-size="12">${esc(yf(v))}</text>`;
    });
    o.bars.forEach((b) => {
      const gap = Math.min(3, (sx(b.x1) - sx(b.x0)) * 0.12);
      const w = Math.max(1, sx(b.x1) - sx(b.x0) - gap);
      g += `<rect x="${(sx(b.x0) + gap / 2).toFixed(1)}" y="${sy(b.v).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(0, m.t + ih - sy(b.v)).toFixed(1)}" rx="2" fill="${b.color || '#0050C5'}"/>`;
    });
    let xt = o.xTicks;
    if (!xt) {
      xt = niceTicks(x0, x1, Math.max(3, Math.min(10, Math.floor(iw / 60)))).filter((v) => v >= x0 - 1e-9 && v <= x1 + 1e-9);
      if (o.xInt) xt = xt.filter((v) => Number.isInteger(v));
    }
    xt.forEach((v) => {
      g += `<line x1="${sx(v)}" x2="${sx(v)}" y1="${H - m.b}" y2="${H - m.b + 4}" stroke="${th.axis}"/>`;
      g += `<text x="${sx(v)}" y="${H - m.b + 18}" text-anchor="middle" fill="${th.text}" font-size="12">${esc(xf(v))}</text>`;
    });
    if (o.curve) {
      const d = o.curve.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join('');
      g += `<path d="${d}" fill="none" stroke="${o.curveColor || '#E8801A'}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    (o.markers || []).forEach((mk, i) => {
      const x = sx(mk.x);
      g += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}" stroke="${mk.color}" stroke-width="2" stroke-dasharray="4 4"/>`;
      if (mk.label) {
        const right = x > W - m.r - 120;
        g += `<text x="${x + (right ? -6 : 6)}" y="${m.t + 12 + i * 15}" text-anchor="${right ? 'end' : 'start'}" fill="${mk.labelColor || mk.color}" font-size="12" font-weight="700">${esc(mk.label)}</text>`;
      }
    });
    if (o.xLabel) g += `<text x="${m.l + iw / 2}" y="${H - 6}" text-anchor="middle" fill="${th.text}" font-size="12.5">${esc(o.xLabel)}</text>`;
    if (o.yLabel) g += `<text transform="translate(14 ${m.t + ih / 2}) rotate(-90)" text-anchor="middle" fill="${th.text}" font-size="12.5">${esc(o.yLabel)}</text>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label || 'Gráfico de barras')}" font-family="inherit">${g}</svg>`;
  }

  /** Vuelve a dibujar el gráfico cuando cambia el ancho de su contenedor. */
  function responsive(host, draw) {
    let last = 0;
    const run = () => {
      const w = host.clientWidth;
      if (w && Math.abs(w - last) > 1) { last = w; draw(); }
    };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(run).observe(host);
    else window.addEventListener('resize', run);
    return () => { last = 0; run(); };
  }

  root.Charts = { lineChart, barChart, responsive };
})(window);
