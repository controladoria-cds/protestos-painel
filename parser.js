// Lê o texto (linhas) do PDF "consultaTitulos" do pesquisaprotesto.com.br.
(function (root) {
  const ROW = /^(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}) R\$ ([\d.]+,\d{2}) (Sim|Não|Nao)(?: R\$ ([\d.]+,\d{2}))?/;
  const num = s => parseFloat(s.replace(/\./g, '').replace(',', '.'));

  function parseLines(lines) {
    const items = [], seen = {};
    let uf = '', state = 'head', buf = [], left = 0, city = '', cart = '', cons = null, expected = 0;
    for (const raw of lines) {
      const l = raw.replace(/\s+/g, ' ').replace(/ ?(SEDE (OPERACIONAL|POL[IÍ]TICA)|RUA L[IÍ]BERO BADAR[OÓ]).*$/i, '').trim(); // rodapé repetido do PDF
      if (/^(SRTVS|Lote 05|Asa Sul|CEP:|Conjunto 1901|Centro [—–] S[aã]o Paulo|Tel\.: \(11\) 3112)/i.test(l)) continue;
      if (!l) continue;
      let m;
      if ((m = l.match(/Data e hora da consulta (\d\d)\/(\d\d)\/(\d{4})/))) { cons = `${m[3]}-${m[2]}-${m[1]}`; continue; }
      if ((m = l.match(/Quantidade de protestos: (\d+)/))) {
        city = buf[0] || ''; cart = buf[1] || ''; left = +m[1]; expected += left; state = 'table'; buf = []; continue;
      }
      if (state === 'table') {
        if ((m = l.match(ROW))) {
          const base = [m[1], m[2], uf, city, cart].join('|').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const n = seen[base] = (seen[base] || 0) + 1;
          items.push({ id: base + '|' + n, cnpj: m[1], valor: num(m[2]), autoriza: m[3] === 'Sim',
            custas: m[4] ? num(m[4]) : 0, uf, cidade: city, cartorio: cart });
          if (--left <= 0) state = 'head';
        }
        continue;
      }
      if ((m = l.match(/^([A-Z]{2}) [—–] .+$/))) { uf = m[1]; buf = []; continue; }
      if (uf) buf.push(l);
    }
    return { items, consulta: cons, expected, ok: expected === items.length && items.length > 0 };
  }
  root.ProtestoParser = { parseLines };
  if (typeof module !== 'undefined') module.exports = { parseLines };
})(typeof window !== 'undefined' ? window : globalThis);
