// node build-seed.js  -> seed.js com os 2 PDFs de 25/09 (texto via pdftotext em _ref/)
const fs = require('fs'), { parseLines } = require('./parser.js');
const items = []; const seenId = new Set();
for (const f of ['a', 'b']) {
  const r = parseLines(fs.readFileSync(`_ref/${f}.txt`, 'utf8').split('\n'));
  console.log(f, r.items.length, 'esperado', r.expected, r.consulta, r.ok);
  for (const it of r.items) { if (seenId.has(it.id)) continue; seenId.add(it.id);
    items.push({ ...it, root: it.cnpj.slice(0, 10), firstSeen: r.consulta, lastSeen: r.consulta, status: 'pendente', obs: '', tratativaEm: null, baixadoEm: null }); }
}
console.log('total', items.length, 'valor', items.reduce((s, i) => s + i.valor, 0).toFixed(2));
fs.writeFileSync('seed.js', 'window.SEED=' + JSON.stringify({ items, imports: [{ date: '2026-09-25', file: 'consultaTitulos 30 + 178 (25.09)', count: items.length }] }) + ';');
