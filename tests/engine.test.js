/* Pruebas del motor con los números del propio informe (Tabla 3, Tabla C2, Apéndice C).
   Ejecutar:  node tests/engine.test.js */
const assert = require('assert');
const E = require('../js/engine.js');

const close = (a, b, tol, msg) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: obtuve ${a}, esperaba ${b}`);

// ---- Apéndice C: 12 semanas ----
const units = [42, 45, 39, 47, 44, 48, 41, 46, 50, 43, 47, 45];
const sales = units.map((u) => ({ units: u, stockout: false, promo: false }));
const r = E.runForecast(sales, { alpha: 0.3, maN: 4, test: 8, adjust: true });

close(r.scale, 4.82, 0.01, 'escala MASE');
// Tabla C1
close(r.f.ses[1], 42.0, 0.05, 'SES semana 2');
close(r.f.ses[2], 42.9, 0.05, 'SES semana 3');
close(r.f.ma[4], 43.2, 0.05, 'MA semana 5');
close(r.f.ma[11], 46.5, 0.05, 'MA semana 12');
// Tabla C2
close(r.errors.naive.mae, 4.5, 0.01, 'MAE ingenuo');
close(r.errors.naive.bias, -0.25, 0.01, 'sesgo ingenuo');
close(r.errors.naive.wape, 0.099, 0.001, 'WAPE ingenuo');
close(r.errors.naive.mase, 0.93, 0.01, 'MASE ingenuo');
close(r.errors.ma.mae, 2.69, 0.01, 'MAE MA');
close(r.errors.ma.bias, 0.62, 0.01, 'sesgo MA');
close(r.errors.ma.wape, 0.059, 0.001, 'WAPE MA');
close(r.errors.ma.mase, 0.56, 0.01, 'MASE MA');
close(r.errors.ses.mae, 2.82, 0.01, 'MAE SES');
close(r.errors.ses.bias, 0.91, 0.01, 'sesgo SES');
close(r.errors.ses.wape, 0.062, 0.001, 'WAPE SES');
close(r.errors.ses.mase, 0.59, 0.01, 'MASE SES');
assert.strictEqual(r.best, 'ma', 'el promedio móvil queda apenas adelante');
assert.ok(r.nearTie, 'la diferencia no es concluyente');
// Pronóstico de la semana 13 (aprox. 45)
close(r.next.ses, 45, 0.6, 'pronóstico semana 13');

// Compra sugerida: L=3, T=7, R=10, I=25, O=0, pronóstico 45
const p = E.purchase({ q: 45, L: 3, T: 7, R: 10, I: 25, O: 0 });
close(p.Dc, 64.3, 0.05, 'demanda a cubrir');
close(p.C, 49.3, 0.05, 'compra sugerida');
assert.strictEqual(p.units, 50, 'compra redondeada');

// ---- Tabla 3: Q = 200 - 10P, costo 6 ----
const d = E.demandFromElasticity(10, 100, 1);
close(d.a, 200, 1e-9, 'a');
close(d.b, 10, 1e-9, 'b');
const opt = E.optimalPrices(d, 6);
close(opt.pIT, 10, 1e-9, 'precio de ingreso máximo');
close(opt.pU, 13, 1e-9, 'precio de margen máximo');
const rows = { 9.5: [105, 997.5, 367.5], 10: [100, 1000, 400], 11: [90, 990, 450],
  12: [80, 960, 480], 13: [70, 910, 490], 14: [60, 840, 480] };
Object.entries(rows).forEach(([P, [q, it, m]]) => {
  const s = E.scenario(d, Number(P), 6, 0);
  close(s.Q, q, 1e-9, `Q a ${P}`);
  close(s.IT, it, 1e-9, `ingreso a ${P}`);
  close(s.margin, m, 1e-9, `margen a ${P}`);
});
// A Bs 13: ingreso -9 %, margen +22,5 %
const s13 = E.scenario(d, 13, 6, 0), s10 = E.scenario(d, 10, 6, 0);
close(s13.IT / s10.IT - 1, -0.09, 1e-9, 'variación ingreso');
close(s13.margin / s10.margin - 1, 0.225, 1e-9, 'variación margen');
close(E.localElasticity(d, 10), 1, 1e-9, 'elasticidad unitaria en P=10');
close(E.elasticityTwoPoints(10, 100, 11, 90), 1, 1e-9, 'elasticidad con dos puntos');

// ---- Quiebre de stock: se sustituye por el promedio de semanas normales ----
const flagged = [10, 10, 10, 10, 2, 10].map((u, i) => ({ units: u, stockout: i === 4, promo: false }));
const adj = E.adjustSeries(flagged, true);
close(adj[4], 10, 1e-9, 'semana con quiebre ajustada');

console.log('Todas las pruebas del motor pasaron.');
