/* ==========================================================================
   EcoBusiness AI - Motor de cálculo
   Aquí viven las fórmulas del informe (capa de "servicios").
   No toca la pantalla: solo recibe números y devuelve números.
   Se puede probar en Node:  node tests/engine.test.js
   ========================================================================== */
(function (root) {
  'use strict';

  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const mean = (a) => (a.length ? sum(a) / a.length : NaN);

  /* ---------- EcoPredict: pronóstico ---------- */

  /**
   * Quiebres de stock y promociones distorsionan las ventas (Tabla 4).
   * Si "adjust" está activo, esas semanas se sustituyen por el promedio de
   * hasta 4 semanas normales anteriores (sin mirar el futuro).
   */
  function adjustSeries(sales, adjust) {
    const raw = sales.map((s) => s.units);
    if (!adjust) return raw.slice();
    const out = [];
    const clean = [];
    sales.forEach((s, i) => {
      const flagged = !!(s.stockout || s.promo);
      out.push(flagged && clean.length ? mean(clean.slice(-4)) : raw[i]);
      if (!flagged) clean.push(raw[i]);
    });
    return out;
  }

  // Método ingenuo: la venta de la semana anterior.
  const naiveF = (y) => y.map((_, t) => (t >= 1 ? y[t - 1] : null));

  // Promedio móvil de n semanas.
  const maF = (y, n) => y.map((_, t) => (t >= n ? mean(y.slice(t - n, t)) : null));

  // Suavizamiento exponencial simple (ecuación 8). Nivel inicial = primera venta.
  function sesF(y, alpha) {
    const f = [null];
    let level = y[0];
    for (let t = 1; t < y.length; t++) {
      f.push(level);
      level = alpha * y[t] + (1 - alpha) * level;
    }
    return { f, level };
  }

  function nextForecasts(y, n, alpha) {
    return {
      naive: y[y.length - 1],
      ma: y.length >= n ? mean(y.slice(-n)) : NaN,
      ses: sesF(y, alpha).level,
    };
  }

  /**
   * Corre los tres métodos y mide su error en las últimas "test" semanas.
   * Devuelve pronósticos, errores (MAE, sesgo, WAPE, MASE) y el pronóstico
   * de la semana siguiente.
   */
  function runForecast(sales, opts) {
    const { alpha = 0.3, maN = 4, test = 8, adjust = true } = opts || {};
    const N = sales.length;
    if (N < 2) return { ok: false, reason: 'Se necesitan al menos 2 semanas de ventas.' };

    const raw = sales.map((s) => s.units);
    const y = adjustSeries(sales, adjust);
    const n = Math.max(1, Math.min(maN, N - 1));

    const f = { naive: naiveF(y), ma: maF(y, n), ses: sesF(y, alpha).f };
    const next = nextForecasts(y, n, alpha);

    // Semanas evaluadas: las últimas "test", donde los tres métodos ya existen.
    const start = Math.max(n, N - test, 1);
    const idx = [];
    for (let i = start; i < N; i++) {
      const flagged = sales[i].stockout || sales[i].promo;
      if (adjust && flagged) continue; // no se evalúa donde las ventas no reflejan la demanda
      idx.push(i);
    }

    // Escala del MASE: error medio del método ingenuo en todo el historial.
    const diffs = [];
    for (let t = 1; t < N; t++) diffs.push(Math.abs(y[t] - y[t - 1]));
    const scale = mean(diffs);

    const errors = {};
    ['naive', 'ma', 'ses'].forEach((k) => {
      if (!idx.length) {
        errors[k] = { mae: NaN, bias: NaN, wape: NaN, mase: NaN };
        return;
      }
      const e = idx.map((i) => raw[i] - f[k][i]);
      const mae = mean(e.map(Math.abs));
      const totalSales = sum(idx.map((i) => raw[i]));
      errors[k] = {
        mae,
        bias: mean(e),
        wape: totalSales > 0 ? sum(e.map(Math.abs)) / totalSales : NaN,
        mase: scale > 0 ? mae / scale : NaN,
      };
    });

    // Mejor método = menor WAPE. Si dos quedan muy cerca, no es concluyente.
    const order = ['naive', 'ma', 'ses']
      .filter((k) => Number.isFinite(errors[k].wape))
      .sort((a, b) => errors[a].wape - errors[b].wape);
    const best = order[0] || 'ses';
    const second = order[1];
    const nearTie =
      second !== undefined &&
      errors[best].wape > 0 &&
      Math.abs(errors[second].wape - errors[best].wape) / errors[best].wape < 0.15;
    const beatsNaive = best === 'naive' ? false : errors[best].mase < 1;

    return {
      ok: true, N, n, y, raw, f, next, errors, idx, start, scale,
      best, nearTie, beatsNaive, testWeeks: idx.length,
    };
  }

  /* ---------- EcoPredict: compra sugerida (ecuaciones 11 y 12) ---------- */
  function purchase({ q, L, T, R, I, O }) {
    const Dc = (q * (L + T)) / 7;
    const C = Math.max(0, Dc + R - I - O);
    return { Dc, C, units: Math.ceil(C - 1e-9) };
  }

  /* ---------- PrecioSmart: demanda lineal, elasticidad, ingreso, margen ---------- */

  // Demanda lineal Q = a - bP que pasa por (P0, Q0) con elasticidad |E| en ese punto.
  function demandFromElasticity(P0, Q0, E) {
    const b = (E * Q0) / P0;
    return { a: Q0 + b * P0, b };
  }

  // Ecuación 2: E = (ΔQ/ΔP) × (P0/Q0), en valor absoluto.
  function elasticityTwoPoints(P0, Q0, P1, Q1) {
    return Math.abs(((Q1 - Q0) / (P1 - P0)) * (P0 / Q0));
  }

  const qtyAt = (d, P) => Math.max(0, d.a - d.b * P);

  function scenario(d, P, c, CF) {
    const Q = qtyAt(d, P);
    const IT = P * Q;
    const margin = (P - c) * Q;
    return {
      P, Q, IT, margin,
      profit: margin - CF,
      breakeven: P > c ? CF / (P - c) : Infinity,
    };
  }

  // Ecuaciones 4 y 6.
  function optimalPrices(d, c) {
    return { pIT: d.a / (2 * d.b), pU: (d.a + d.b * c) / (2 * d.b) };
  }

  // Elasticidad local en un precio: bP/Q.
  const localElasticity = (d, P) => {
    const Q = qtyAt(d, P);
    return Q > 0 ? (d.b * P) / Q : Infinity;
  };

  const api = {
    sum, mean, adjustSeries, naiveF, maF, sesF, nextForecasts, runForecast,
    purchase, demandFromElasticity, elasticityTwoPoints, qtyAt, scenario,
    optimalPrices, localElasticity,
  };

  root.Engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
