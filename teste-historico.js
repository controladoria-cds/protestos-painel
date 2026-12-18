// node teste-historico.js — valida o rodízio: 5 últimas semanas, 5 últimos meses, mês = média das consultas dele
const assert = require('assert'), s = require('fs').readFileSync(__dirname + '/app.js', 'utf8');
const i0 = s.indexOf('function monthF'), end = i0 + s.slice(i0).search(/\r?\n}\r?\n/) + 3;
const f = new Function(s.slice(s.indexOf('function monday'), end) + ';return {snapshot,monthF};')();
const h = { weeks: {}, months: {} }, A = '02.914.460/0001-50', R = new Set(['02.914.460']), d0 = Date.UTC(2026, 8, 25);
const valores = {};
for (let i = 0; i < 36; i++) {
  const d = new Date(d0 + i * 7 * 864e5).toISOString().slice(0, 10);
  f.snapshot(h, d, R, [{ cnpj: A, root: '02.914.460', valor: 100 + i, status: 'pendente' }]);
  (valores[d.slice(0, 7)] ||= []).push(100 + i);
  if (i === 4) assert.strictEqual(Object.keys(h.weeks).length, 5);
  if (i === 5) assert.ok(!h.weeks['2026-09-21'], 'a 6ª importação apaga a 1ª semana');
}
assert.strictEqual(Object.keys(h.weeks).length, 5);
assert.strictEqual(Object.keys(h.months).length, 5);
assert.deepStrictEqual(Object.keys(h.months), ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05']);
const mar = valores['2027-03'];
assert.strictEqual(f.monthF(h.months['2027-03']).f[A][0], mar.reduce((a, b) => a + b) / mar.length);
console.log('ok: rodízio 5 semanas / 5 meses e média mensal');
