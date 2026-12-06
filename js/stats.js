/* ==========================================================================
   EcoBusiness AI - Estadística (Probabilidad y Estadística 2)
   Funciones puras, sin pantalla. Se prueban en tests/stats.test.js.
   ========================================================================== */
(function (root) {
  'use strict';

  /* ---------- Resúmenes básicos ---------- */
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const mean = (a) => (a.length ? sum(a) / a.length : NaN);
  // Varianza muestral: se divide entre n − 1.
  const variance = (a) => {
    if (a.length < 2) return NaN;
    const m = mean(a);
    return sum(a.map((v) => (v - m) * (v - m))) / (a.length - 1);
  };
  const sd = (a) => Math.sqrt(variance(a));

  /* ---------- Funciones matemáticas de apoyo ---------- */
  // log Γ(x) (aproximación de Lanczos)
  const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1;
    let a = 0.99999999999980993;
    const t = x + 7.5;
    for (let i = 0; i < 8; i++) a += LG[i] / (x + i + 1);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  const lchoose = (n, k) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);

  // Beta incompleta regularizada (fracción continua), para la t de Student.
  function betacf(a, b, x) {
    const TINY = 1e-300;
    let c = 1;
    let d = 1 - ((a + b) * x) / (a + 1);
    if (Math.abs(d) < TINY) d = TINY;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; h *= d * c;
      aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-14) break;
    }
    return h;
  }
  function betaInc(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
  }

  /* ---------- Normal y Z (tabla Z) ---------- */
  function erf(x) {
    const ax = Math.abs(x);
    if (ax >= 3) { // cola: aproximación asintótica
      const t = Math.exp(-ax * ax) / (ax * Math.sqrt(Math.PI));
      const r = 1 - t * (1 - 1 / (2 * ax * ax) + 3 / (4 * Math.pow(ax, 4)) - 15 / (8 * Math.pow(ax, 6)));
      return x > 0 ? r : -r;
    }
    let term = ax, total = ax; // serie de Taylor
    for (let n = 1; n < 80; n++) {
      term *= (-ax * ax) / n;
      total += term / (2 * n + 1);
    }
    const r = (2 / Math.sqrt(Math.PI)) * total;
    return x >= 0 ? r : -r;
  }
  const phi = (z) => 0.5 * erfc(-z / Math.SQRT2);
  function erfc(x) { return 1 - erf(x); }
  // Φ(z): probabilidad acumulada de la normal estándar (precisión ≈ 1e-7).
  const normCdf = (z) => phi(z);
  const normPdf = (z) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  // Φ⁻¹(p): el valor z que deja la probabilidad p a su izquierda (Acklam + un paso de Newton).
  function zInv(p) {
    if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    let x;
    if (p < 0.02425) {
      const q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p > 1 - 0.02425) {
      const q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else {
      const q = p - 0.5, r = q * q;
      x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    for (let i = 0; i < 2; i++) { // refinamiento
      const e = normCdf(x) - p;
      x -= e / normPdf(x);
    }
    return x;
  }
  // z crítico de dos colas: 95 % -> 1,96
  const zCrit = (conf) => zInv(1 - (1 - conf) / 2);

  /* ---------- t de Student ---------- */
  function tCdf(t, df) {
    const x = df / (df + t * t);
    const ib = 0.5 * betaInc(df / 2, 0.5, x);
    return t > 0 ? 1 - ib : ib;
  }
  function tInv(p, df) {
    if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
    let lo = -2000, hi = 2000;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (tCdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  const tCrit = (conf, df) => tInv(1 - (1 - conf) / 2, df);

  /* ---------- Distribuciones discretas ---------- */
  const binomPmf = (k, n, p) => {
    if (k < 0 || k > n || !Number.isInteger(k)) return 0;
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === n ? 1 : 0;
    return Math.exp(lchoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  };
  const poissonPmf = (k, lam) => (k < 0 || !Number.isInteger(k) ? 0 : lam <= 0 ? (k === 0 ? 1 : 0) : Math.exp(-lam + k * Math.log(lam) - lgamma(k + 1)));
  // N = población, m = casos "defectuosos" en la población, n = tamaño de la muestra
  const hyperPmf = (k, N, m, n) => {
    if (k < Math.max(0, n - (N - m)) || k > Math.min(n, m) || !Number.isInteger(k)) return 0;
    return Math.exp(lchoose(m, k) + lchoose(N - m, n - k) - lchoose(N, n));
  };
  const cdfFrom = (pmf) => (k) => { let s = 0; for (let i = 0; i <= Math.floor(k); i++) s += pmf(i); return Math.min(1, s); };
  const binomCdf = (k, n, p) => cdfFrom((i) => binomPmf(i, n, p))(k);
  const poissonCdf = (k, lam) => cdfFrom((i) => poissonPmf(i, lam))(k);
  const hyperCdf = (k, N, m, n) => cdfFrom((i) => hyperPmf(i, N, m, n))(k);

  // Esperanza y varianza de cada modelo
  const moments = {
    binomial: (n, p) => ({ E: n * p, V: n * p * (1 - p) }),
    poisson: (lam) => ({ E: lam, V: lam }),
    hyper: (N, m, n) => ({ E: (n * m) / N, V: n * (m / N) * (1 - m / N) * ((N - n) / (N - 1)) }),
    uniform: (a, b) => ({ E: (a + b) / 2, V: ((b - a) * (b - a)) / 12 }),
    normal: (mu, sig) => ({ E: mu, V: sig * sig }),
  };
  const uniformCdf = (x, a, b) => (x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a));

  /* ---------- Reserva de seguridad (Normal) ---------- */
  // R = z · σe · √((L+T)/7)  ; σe es la desviación del error de pronóstico semanal.
  function safetyStock({ sigmaE, L, T, service }) {
    const z = zInv(service);
    return { z, R: Math.max(0, z * sigmaE * Math.sqrt((L + T) / 7)) };
  }
  // Para ventas esporádicas: λ semanal -> λ del periodo (L+T días) y el menor stock s con P(X ≤ s) ≥ nivel.
  function poissonStock({ lambdaWeek, L, T, service }) {
    const lam = (lambdaWeek * (L + T)) / 7;
    let s = 0;
    while (poissonCdf(s, lam) < service - 1e-12 && s < 100000) s++;
    return { lam, s, achieved: poissonCdf(s, lam) };
  }
  // P(al menos un faltante en n semanas) = 1 − (1 − p)^n
  const stockoutRisk = (p, n) => 1 - Math.pow(1 - p, n);
  // Probabilidad de que la demanda del periodo supere un stock S (normal)
  const probShortage = (S, mu, sigma) => 1 - normCdf((S - mu) / sigma);

  /* ---------- Intervalos de confianza ---------- */
  function ciMean({ xbar, s, n, conf }) {
    const useZ = n >= 30;
    const crit = useZ ? zCrit(conf) : tCrit(conf, n - 1);
    const e = (crit * s) / Math.sqrt(n);
    return { lo: xbar - e, hi: xbar + e, e, crit, dist: useZ ? 'z' : 't', df: useZ ? null : n - 1 };
  }
  function ciProp({ x, n, conf }) {
    const ph = x / n;
    const z = zCrit(conf);
    const e = z * Math.sqrt((ph * (1 - ph)) / n);
    return { ph, lo: Math.max(0, ph - e), hi: Math.min(1, ph + e), e, z, enough: n >= 30 && n * ph >= 5 && n * (1 - ph) >= 5 };
  }
  // Diferencia de medias: 'pooled' (varianzas iguales) o 'welch'
  function ciDiff({ x1, s1, n1, x2, s2, n2, conf, mode }) {
    const d = x1 - x2;
    let se, crit, df;
    if (n1 >= 30 && n2 >= 30) {
      se = Math.sqrt((s1 * s1) / n1 + (s2 * s2) / n2); crit = zCrit(conf); df = null;
    } else if (mode === 'pooled') {
      df = n1 + n2 - 2;
      const sc2 = ((n1 - 1) * s1 * s1 + (n2 - 1) * s2 * s2) / df;
      se = Math.sqrt(sc2 * (1 / n1 + 1 / n2)); crit = tCrit(conf, df);
    } else {
      const a = (s1 * s1) / n1, b = (s2 * s2) / n2;
      se = Math.sqrt(a + b);
      df = ((a + b) * (a + b)) / ((a * a) / (n1 - 1) + (b * b) / (n2 - 1));
      crit = tCrit(conf, df);
    }
    const e = crit * se;
    return { d, se, e, lo: d - e, hi: d + e, crit, df, dist: n1 >= 30 && n2 >= 30 ? 'z' : 't' };
  }

  /* ---------- Tamaño de muestra ---------- */
  const nMean = (conf, sigma, E) => Math.ceil(Math.pow((zCrit(conf) * sigma) / E, 2) - 1e-9);
  const nProp = (conf, p, E) => Math.ceil((Math.pow(zCrit(conf), 2) * p * (1 - p)) / (E * E) - 1e-9);
  const nFinite = (n0, N) => Math.ceil(n0 / (1 + (n0 - 1) / N) - 1e-9);

  /* ---------- Pruebas de hipótesis ---------- */
  // tail: 'two' | 'lt' | 'gt'
  function pFromStat(stat, dist, df, tail) {
    const cdf = dist === 'z' ? normCdf(stat) : tCdf(stat, df);
    if (tail === 'lt') return cdf;
    if (tail === 'gt') return 1 - cdf;
    return 2 * Math.min(cdf, 1 - cdf);
  }
  function finish(stat, dist, df, alpha, tail) {
    const p = pFromStat(stat, dist, df, tail);
    const crit = tail === 'two'
      ? (dist === 'z' ? zCrit(1 - alpha) : tCrit(1 - alpha, df))
      : (dist === 'z' ? zInv(1 - alpha) : tInv(1 - alpha, df));
    return { stat, p, dist, df, crit, reject: p < alpha, alpha, tail };
  }
  function testMean({ xbar, s, n, mu0, alpha, tail }) {
    const dist = n >= 30 ? 'z' : 't';
    const stat = (xbar - mu0) / (s / Math.sqrt(n));
    return finish(stat, dist, n - 1, alpha, tail);
  }
  function testProp({ x, n, p0, alpha, tail }) {
    const ph = x / n;
    const stat = (ph - p0) / Math.sqrt((p0 * (1 - p0)) / n);
    const r = finish(stat, 'z', null, alpha, tail);
    r.enough = n * p0 >= 5 && n * (1 - p0) >= 5;
    return r;
  }
  function testDiff({ x1, s1, n1, x2, s2, n2, alpha, tail, mode }) {
    const ci = ciDiff({ x1, s1, n1, x2, s2, n2, conf: 0.95, mode });
    const stat = (x1 - x2) / ci.se;
    const r = finish(stat, ci.dist, ci.df, alpha, tail);
    r.se = ci.se;
    return r;
  }
  // Prueba pareada: se aplica la t a las diferencias d = x − y
  function testPaired({ d, alpha, tail }) {
    const n = d.length;
    return Object.assign(testMean({ xbar: mean(d), s: sd(d), n, mu0: 0, alpha, tail }), { n, dbar: mean(d) });
  }

  /* ---------- Covarianza y correlación ---------- */
  function cov(x, y) {
    const n = x.length;
    if (n < 2) return NaN;
    const mx = mean(x), my = mean(y);
    return sum(x.map((v, i) => (v - mx) * (y[i] - my))) / (n - 1);
  }
  const corr = (x, y) => cov(x, y) / (sd(x) * sd(y));
  // Pendiente de Q respecto de P (mínimos cuadrados) y elasticidad aproximada en las medias.
  function priceSlope(P, Q) {
    const b = cov(P, Q) / variance(P);
    const mp = mean(P), mq = mean(Q);
    return { slope: b, intercept: mq - b * mp, r: corr(P, Q), elasticity: Math.abs(b * mp / mq), n: P.length };
  }

  /* ---------- Muestreo ---------- */
  // Generador pseudoaleatorio con semilla (mulberry32), para poder repetir un sorteo.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Sorteo simple (sin reemplazo) de n posiciones entre 1..N
  function simpleSample(N, n, rand) {
    const idx = Array.from({ length: N }, (_, i) => i + 1);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, Math.min(n, N)).sort((a, b) => a - b);
  }
  // Sistemático: k = N/n, arranque al azar entre 1 y k
  function systematicSample(N, n, rand) {
    const k = Math.max(1, Math.floor(N / n));
    const start = 1 + Math.floor(rand() * k);
    const out = [];
    for (let i = start; i <= N && out.length < n; i += k) out.push(i);
    return { k, start, picks: out };
  }
  // Estratificado con afijación proporcional: nh = n·Nh/N (redondeo que suma n)
  function stratifiedAllocation(sizes, n) {
    const N = sum(sizes);
    const raw = sizes.map((s) => (n * s) / N);
    const base = raw.map(Math.floor);
    let rest = n - sum(base);
    raw.map((r, i) => [r - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { base[i]++; rest--; } });
    return base;
  }
  // Conglomerados: se eligen grupos completos al azar
  function clusterSample(numClusters, take, rand) { return simpleSample(numClusters, take, rand); }

  /* ---------- Teorema del límite central (simulación) ---------- */
  // Medias de `reps` muestras de tamaño n sacadas (con reemplazo) de `data`.
  function sampleMeans(data, n, reps, rand) {
    const out = [];
    for (let r = 0; r < reps; r++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += data[Math.floor(rand() * data.length)];
      out.push(s / n);
    }
    return out;
  }
  const histogram = (vals, bins, lo, hi) => {
    const w = (hi - lo) / bins;
    const c = new Array(bins).fill(0);
    vals.forEach((v) => { const i = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w))); c[i]++; });
    return c.map((n, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n }));
  };

  const api = {
    sum, mean, variance, sd, lgamma, lchoose, normCdf, normPdf, zInv, zCrit, tCdf, tInv, tCrit,
    binomPmf, binomCdf, poissonPmf, poissonCdf, hyperPmf, hyperCdf, uniformCdf, moments,
    safetyStock, poissonStock, stockoutRisk, probShortage,
    ciMean, ciProp, ciDiff, nMean, nProp, nFinite,
    testMean, testProp, testDiff, testPaired,
    cov, corr, priceSlope,
    rng, simpleSample, systematicSample, stratifiedAllocation, clusterSample, sampleMeans, histogram,
  };
  root.Stats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
