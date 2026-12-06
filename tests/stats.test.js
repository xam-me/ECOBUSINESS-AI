// Pruebas de js/stats.js con ejemplos de los PDFs de Probabilidad y Estadística 2.
// Ejecutar:  node tests/stats.test.js
const S = require('../js/stats.js');
let fails = 0;
const near = (name, got, want, tol) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FALLA'), name, '->', got, '(esperado', want + ')');
};
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log((ok ? 'ok   ' : 'FALLA'), name, '->', got, '(esperado', want + ')'); };

// Tabla Z
near('Φ(1,96)', S.normCdf(1.96), 0.9750021, 1e-6);
near('z 95 % (dos colas)', S.zCrit(0.95), 1.96, 1e-3);
near('z 0,95', S.zInv(0.95), 1.645, 1e-3);
near('z 0,99', S.zInv(0.99), 2.326, 1e-3);
// Tabla t
near('t(0,975; 19)', S.tCrit(0.95, 19), 2.093, 1e-3);
near('t(0,975; 4)', S.tCrit(0.95, 4), 2.776, 1e-3);
near('t(0,95; 9)', S.tCrit(0.90, 9), 1.833, 1e-3);
// IC media: cable, n=20, x=0,790, S=0,010, 95 %
const c1 = S.ciMean({ xbar: 0.790, s: 0.010, n: 20, conf: 0.95 });
near('IC cable (inferior)', c1.lo, 0.7853, 5e-4);
near('IC cable (superior)', c1.hi, 0.7947, 5e-4);
// Focos: 9 datos, 95 % -> 790 ± 8,59
const focos = [775, 780, 800, 795, 790, 785, 795, 780, 810];
const c3 = S.ciMean({ xbar: S.mean(focos), s: S.sd(focos), n: 9, conf: 0.95 });
near('focos: media', S.mean(focos), 790, 1e-9);
near('focos: error ±', c3.e, 8.59, 0.02);
const c3b = S.ciMean({ xbar: 790, s: S.sd(focos), n: 9, conf: 0.98 });
near('focos: error 98 %', c3b.e, 10.79, 0.03);
// Latas de café
const cafe = [280, 290, 285, 275, 284];
near('café: S', S.sd(cafe), 5.63, 0.01);
// Tamaño de muestra
eq('n para media (σ=2, E=0,5, 95 %)', S.nMean(0.95, 2, 0.5), 62);
eq('n para proporción (p=0,5, E=0,05)', S.nProp(0.95, 0.5, 0.05), 385);
near('n finito ≈ 278', S.nFinite(385, 1000), 278, 1);
// Distribuciones
near('binomial P(X=2), n=5, p=0,3', S.binomPmf(2, 5, 0.3), 0.3087, 1e-4);
near('binomial P(X≤2), n=5, p=0,3', S.binomCdf(2, 5, 0.3), 0.8369, 1e-4);
near('Poisson P(X=3), λ=2', S.poissonPmf(3, 2), 0.18045, 1e-4);
near('Poisson P(X≤3), λ=2', S.poissonCdf(3, 2), 0.85712, 1e-4);
near('hipergeométrica P(X=1), N=20, m=5, n=4', S.hyperPmf(1, 20, 5, 4), 0.46956, 1e-4);
near('Σ hipergeométrica = 1', [0, 1, 2, 3, 4].reduce((s, k) => s + S.hyperPmf(k, 20, 5, 4), 0), 1, 1e-9);
near('E uniforme(2,8)', S.moments.uniform(2, 8).E, 5, 1e-12);
near('Var uniforme(2,8)', S.moments.uniform(2, 8).V, 3, 1e-12);
near('E hipergeométrica = nm/N', S.moments.hyper(20, 5, 4).E, 1, 1e-12);
// Riesgo
near('P(≥1 faltante en 4 semanas, p=0,1)', S.stockoutRisk(0.1, 4), 1 - 0.9 ** 4, 1e-12);
const ss = S.safetyStock({ sigmaE: 4, L: 3, T: 7, service: 0.95 });
near('reserva R = z·σe·√((L+T)/7)', ss.R, 1.645 * 4 * Math.sqrt(10 / 7), 0.02);
const ps = S.poissonStock({ lambdaWeek: 3, L: 5, T: 14, service: 0.95 });
near('Poisson: λ del periodo', ps.lam, 3 * 19 / 7, 1e-12);
eq('Poisson: stock cumple el nivel', ps.achieved >= 0.95, true);
eq('Poisson: un stock menos no lo cumple', S.poissonCdf(ps.s - 1, ps.lam) < 0.95, true);
// Hipótesis
const h = S.testMean({ xbar: 52, s: 8, n: 36, mu0: 50, alpha: 0.05, tail: 'two' });
near('z de la prueba de media', h.stat, 1.5, 1e-9);
eq('no rechaza H0 (z=1,5)', h.reject, false);
near('p valor (z=1,5)', h.p, 0.1336, 1e-3);
const hp = S.testProp({ x: 60, n: 100, p0: 0.5, alpha: 0.05, tail: 'two' });
near('z de proporción', hp.stat, 2, 1e-9);
eq('rechaza H0 (z=2)', hp.reject, true);
const pt = S.testPaired({ d: [3, 5, -1, 0, 7, 4, 8, 3, -1, 2], alpha: 0.05, tail: 'gt' });
near('pareada: media de d', pt.dbar, 3, 1e-12);
eq('pareada: n', pt.n, 10);
// IC proporción y diferencia
const cp = S.ciProp({ x: 40, n: 100, conf: 0.95 });
near('IC proporción: ± 0,0960', cp.e, 0.096, 1e-3);
const cd = S.ciDiff({ x1: 10, s1: 2, n1: 40, x2: 8, s2: 3, n2: 50, conf: 0.95 });
near('IC diferencia (grandes): centro', cd.d, 2, 1e-12);
eq('IC diferencia (grandes) usa z', cd.dist, 'z');
// Covarianza y pendiente
const P = [8, 9, 10, 11, 12], Q = [120, 105, 100, 85, 80];
const sl = S.priceSlope(P, Q);
near('pendiente precio-cantidad', sl.slope, -10, 1e-9);
eq('correlación negativa', sl.r < -0.9, true);
// Muestreo
const al = S.stratifiedAllocation([50, 30, 20], 20);
eq('afijación proporcional suma n', al.reduce((a, b) => a + b, 0), 20);
eq('afijación proporcional [10,6,4]', al.join(','), '10,6,4');
const sys = S.systematicSample(100, 10, S.rng(7));
eq('sistemático k = N/n', sys.k, 10);
eq('sistemático: 10 elegidos', sys.picks.length, 10);
const sm = S.simpleSample(50, 8, S.rng(3));
eq('simple: 8 distintos', new Set(sm).size, 8);
// TLC: la media de las medias se acerca a μ
const data = [1, 2, 3, 4, 10, 2, 1, 7];
const means = S.sampleMeans(data, 30, 2000, S.rng(1));
near('TLC: media de medias ≈ μ', S.mean(means), S.mean(data), 0.15);

console.log(fails ? `\n${fails} prueba(s) con falla` : '\nTodas las pruebas pasaron');
process.exit(fails ? 1 : 0);
