(() => {
const KEY = 'protestos.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const mi = v => v >= 1e6 ? 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : brl0(v);
const dt = iso => iso ? iso.split('-').reverse().join('/') : '—';
const today = () => new Date().toLocaleDateString('sv-SE');

// ---------- dados ----------
const EXP = !!window.__EXPORT; // arquivo exportado: somente leitura, dados embutidos
let S = load();
function load() {
  let s = null;
  if (EXP) s = window.__EXPORT.S;
  else try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!s || !s.items) { const seed = window.SEED || { items: [], imports: [] }; s = { items: seed.items, imports: seed.imports }; }
  if (!s.hist) { // migra dados antigos: um retrato com o que está em aberto na última importação
    s.hist = { weeks: {}, months: {} };
    const d = s.imports.length ? s.imports[s.imports.length - 1].date : null;
    if (d && s.items.length) snapshot(s.hist, d, new Set(s.items.map(i => i.root || i.cnpj.slice(0, 10))), s.items);
  }
  return s;
}
const save = () => { if (!EXP) localStorage.setItem(KEY, JSON.stringify(S)); };

// Histórico: um retrato por semana (últimas 5) e um por mês (últimos 5). O retrato do mês é o da última consulta dele.
function monday(iso) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toLocaleDateString('sv-SE'); }
function snapshot(h, date, roots, items) {
  const rows = {};
  items.filter(i => i.status !== 'baixado' && roots.has(i.root || i.cnpj.slice(0, 10))).forEach(i => { const r = rows[i.cnpj] ||= [0, 0]; r[0] += i.valor; r[1]++; });
  [['weeks', monday(date), 5], ['months', date.slice(0, 7), 5]].forEach(([k, key, keep]) => {
    const st = h[k]; let sn = st[key];
    if (!sn) { const prev = Object.keys(st).filter(x => x < key).sort().pop(); sn = st[key] = { date, f: prev ? JSON.parse(JSON.stringify(st[prev].f)) : {} }; } // sem retrato do período: parte do anterior
    Object.keys(sn.f).forEach(c => { if (roots.has(c.slice(0, 10))) delete sn.f[c]; });
    Object.assign(sn.f, rows); if (date > sn.date) sn.date = date;
    Object.keys(st).sort().slice(0, -keep).forEach(x => delete st[x]);
  });
}
const fmtCnpj = d => d.replace(/\D/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2}).*$/, '$1.$2.$3/$4-$5');
const info = c => (window.FILIAIS || {})[c.replace(/\D/g, '')];
const filialNome = c => { const f = info(c); return f ? `${f.cd} - ${f.nome}` : 'Sem cadastro - ' + c; };
const negocio = i => { const g = (info(i.cnpj) || {}).grupo; return g === 'JBS' || g === 'Seara' ? g : 'Demais'; };
const regional = i => (info(i.cnpj) || {}).regional || 'Demais Filiais';
const dias = i => Math.max(0, Math.floor((new Date(i.baixadoEm || today()) - new Date(i.firstSeen)) / 864e5));
const aberto = i => i.status !== 'baixado';
const STATUS = { pendente: 'Pendente', tratativa: 'Em tratativa', baixado: 'Baixado' };

const IDADES = [['Até 30 dias', 0, 30], ['31 a 60 dias', 31, 60], ['61 a 90 dias', 61, 90], ['Mais de 90 dias', 91, 1e9]];
const FAIXAS = [['Até R$ 1 mil', 0, 1e3], ['R$ 1 a 5 mil', 1e3, 5e3], ['R$ 5 a 20 mil', 5e3, 2e4], ['Acima de 20 mil', 2e4, 1e12]];

// ---------- filtros (valem para Painel e Protestos) ----------
const F = { uf: '', status: 'aberto', idade: '', q: '', filial: '', negocio: '', regional: '' };
let sort = { k: 'valor', dir: -1 };
function pool() { // tudo menos o filtro de status (alimenta o progresso)
  const q = F.q.toLowerCase();
  return S.items.filter(i =>
    (!F.uf || i.uf === F.uf) && (!F.filial || i.cnpj === F.filial) && (!F.negocio || negocio(i) === F.negocio) && (!F.regional || regional(i) === F.regional) &&
    (!F.idade || (d => d >= IDADES[F.idade][1] && d <= IDADES[F.idade][2])(dias(i))) &&
    (!q || (i.cnpj + i.cnpj.replace(/\D/g, '') + filialNome(i.cnpj) + i.cidade + i.cartorio).toLowerCase().includes(q)));
}
const byStatus = l => l.filter(i => F.status === 'todos' ? true : F.status === 'aberto' ? aberto(i) : i.status === F.status);
const sum = (l, f = i => i.valor) => l.reduce((s, i) => s + f(i), 0);

function filtersHTML() {
  const ufs = [...new Set(S.items.map(i => i.uf))].sort();
  const regs = [...new Set(S.items.map(regional))].sort();
  const sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const filial = F.filial ? `<button class="btn chip-x" data-clear="filial">${esc(filialNome(F.filial))} ✕</button>` : '';
  return `<div class="filters">
    <label>Negócio${sel('f-negocio', [['', 'Todos'], ['JBS', 'JBS'], ['Seara', 'Seara'], ['Demais', 'Demais']], F.negocio)}</label>
    <label>Regional${sel('f-regional', [['', 'Todas'], ...regs.map(r => [r, r])], F.regional)}</label>
    <label>Situação${sel('f-status', [['aberto', 'Em aberto'], ['pendente', 'Pendente'], ['tratativa', 'Em tratativa'], ['baixado', 'Baixado'], ['todos', 'Todos']], F.status)}</label>
    <label>Estado${sel('f-uf', [['', 'Todos'], ...ufs.map(u => [u, u])], F.uf)}</label>
    <label>Tempo pendente${sel('f-idade', [['', 'Qualquer'], ...IDADES.map((x, n) => [n, x[0]])], F.idade)}</label>
    <label>Buscar<input type="search" id="f-q" placeholder="Código, nome, CNPJ, cidade" value="${esc(F.q)}"></label>
    ${filial}</div>`;
}
function bindFilters(rerender) {
  const set = (id, k) => { const e = $(id); if (e) e.onchange = () => { F[k] = e.value; rerender(); }; };
  set('#f-negocio', 'negocio'); set('#f-regional', 'regional'); set('#f-status', 'status'); set('#f-uf', 'uf'); set('#f-idade', 'idade');
  const q = $('#f-q'); if (q) q.oninput = () => { F.q = q.value; clearTimeout(bindFilters.t); bindFilters.t = setTimeout(() => { rerender(); const n = $('#f-q'); n?.focus(); n?.setSelectionRange(99, 99); }, 120); };
  document.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => { F.filial = ''; rerender(); });
}

// ---------- agrupamentos ----------
function porFilial(l) {
  const m = {};
  l.forEach(i => { const o = m[i.cnpj] ||= { cnpj: i.cnpj, valor: 0, qtd: 0, maxDias: 0, ufs: new Set() }; o.valor += i.valor; o.qtd++; o.maxDias = Math.max(o.maxDias, dias(i)); o.ufs.add(i.uf); });
  return Object.values(m).sort((a, b) => b.valor - a.valor);
}
function faixas(l, defs, val) {
  return defs.map(([t, lo, hi]) => { const x = l.filter(i => { const v = val(i); return v >= lo && (val === dias ? v <= hi : v < hi); }); return { t, qtd: x.length, valor: sum(x) }; });
}
function listRows(arr, key, cls = '') {
  const mx = Math.max(1, ...arr.map(a => a[key]));
  return arr.map(a => `<div class="r static sm ${cls}"><div class="nm">${esc(a.t)}</div><div class="bar"><i class="${a.cls || ''}" style="width:${a[key] / mx * 100}%"></i></div><div class="val num">${key === 'valor' ? mi(a.valor) : a.qtd}</div><div class="q num">${key === 'valor' ? a.qtd : ''}</div></div>`).join('');
}

// ---------- Painel ----------
let sel = ''; // filial aberta no gráfico
function cartorios(l) {
  const m = {};
  l.forEach(i => { const k = i.cartorio + '|' + i.cidade + '|' + i.uf; const o = m[k] ||= { c: i.cartorio, loc: `${i.cidade}/${i.uf}`, qtd: 0, valor: 0 }; o.qtd++; o.valor += i.valor; });
  return `<div class="cart"><div class="cart-h">Onde estão os protestos desta filial</div>${Object.values(m).sort((a, b) => b.valor - a.valor).map(o => `<div class="cart-r"><div><div>${esc(o.c)}</div><div class="muted">${esc(o.loc)}</div></div><div class="num">${o.qtd} ${o.qtd > 1 ? 'protestos' : 'protesto'}</div><div class="num">${brl(o.valor)}</div></div>`).join('')}</div>`;
}
// Localiza a filial pelo nome (cidade dentro do nome); se não achar, usa a cidade do cartório, depois a capital do estado.
const norm = t => String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const CKEYS = Object.keys(window.CIDADES || {}).sort((a, b) => b.length - a.length);
function ponto(i) {
  const n = ' ' + norm((info(i.cnpj) || {}).nome) + ' ';
  let k = CKEYS.find(c => n.includes(' ' + c + ' '));
  if (!k && window.CIDADES[norm(i.cidade)]) k = norm(i.cidade);
  return k ? { k, p: window.CIDADES[k] } : { k: i.uf, p: (window.UFCAP || {})[i.uf] };
}
let MAPD = [];
function mapa(l) {
  const B = window.BRASIL; if (!B) return '';
  const g = {};
  l.forEach(i => { const o = ponto(i); if (!o.p) return; const x = (o.p[1] - B.lon0) * B.c * B.k, y = (B.lat1 - o.p[0]) * B.k;
    const d = g[o.k] ||= { x, y, k: o.k, nome: '', qtd: 0, valor: 0, fil: {} };
    if (!d.nome && norm(i.cidade) === o.k) d.nome = i.cidade;
    d.qtd++; d.valor += i.valor; const f = d.fil[i.cnpj] ||= { qtd: 0, valor: 0 }; f.qtd++; f.valor += i.valor; });
  MAPD = Object.values(g).sort((a, b) => b.valor - a.valor); const mx = Math.max(1, ...MAPD.map(p => p.valor));
  const tc = t => t.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/ (D[aeo]s?) /g, (m, x) => ' ' + x.toLowerCase() + ' ');
  MAPD.forEach(p => { p.nome = tc(p.nome || p.k); });
  return `<svg class="map" viewBox="0 0 ${B.w} ${B.h}" role="img" aria-label="Mapa do Brasil com ${MAPD.length} locais com protesto"><path d="${B.path}" class="land"/>${MAPD.map((p, n) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(10 + Math.sqrt(p.valor / mx) * 18).toFixed(1)}" class="dot" data-i="${n}" tabindex="0"/>`).join('')}</svg>`;
}
function tipHTML(p) {
  const f = Object.entries(p.fil).sort((a, b) => b[1].valor - a[1].valor);
  return `<b>${esc(p.nome)}</b><div class="muted">${p.qtd} protesto${p.qtd > 1 ? 's' : ''} · ${brl0(p.valor)}</div><ul>${f.slice(0, 8).map(([c, x]) => `<li><span>${esc(filialNome(c))}</span><span class="num">${x.qtd}</span></li>`).join('')}${f.length > 8 ? `<li class="muted">+ ${f.length - 8} filiais</li>` : ''}</ul>`;
}
function tip(e, show) {
  const t = $('#tip'), c = e.target.closest && e.target.closest('.dot');
  if (!show || !c || !MAPD[c.dataset.i]) { t.hidden = true; return; }
  if (t.dataset.i !== c.dataset.i || t.hidden) { t.innerHTML = tipHTML(MAPD[c.dataset.i]); t.dataset.i = c.dataset.i; }
  t.hidden = false;
  const r = c.getBoundingClientRect(), x = e.type === 'mousemove' || e.type === 'mouseover' ? e.clientX + 14 : r.right + 8, y = e.type === 'mousemove' || e.type === 'mouseover' ? e.clientY + 14 : r.top;
  t.style.left = Math.min(x, innerWidth - t.offsetWidth - 8) + 'px'; t.style.top = Math.min(y, innerHeight - t.offsetHeight - 8) + 'px';
}
['mouseover', 'mousemove', 'focusin'].forEach(ev => document.addEventListener(ev, e => tip(e, true)));
['mouseout', 'focusout'].forEach(ev => document.addEventListener(ev, e => tip(e, false)));
const hflt = c => (!F.negocio || negocio({ cnpj: c }) === F.negocio) && (!F.regional || regional({ cnpj: c }) === F.regional);
function histSeries(kind) {
  const st = S.hist[kind];
  return Object.keys(st).sort().slice(-5).map(k => { const f = st[k].f, cs = Object.keys(f).filter(hflt);
    return { key: k, date: st[k].date, f, cs, valor: cs.reduce((x, c) => x + f[c][0], 0), qtd: cs.reduce((x, c) => x + f[c][1], 0) }; });
}
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const plabel = (kind, p) => kind === 'weeks' ? dt(p.date).slice(0, 5) : MES[+p.key.slice(5) - 1] + '/' + p.key.slice(2, 4) + (p.key === today().slice(0, 7) ? ' (parcial)' : '');
function semanasTitulo(wk) {
  if (wk.length < 2) return wk.length ? 'Primeira semana registrada: ' + mi(wk[0].valor) : 'Sem semanas registradas';
  const d = wk[wk.length - 1].valor - wk[wk.length - 2].valor;
  return d === 0 ? 'Valor igual ao da semana anterior' : `Valor ${d > 0 ? 'subiu' : 'caiu'} ${mi(Math.abs(d))} desde ${dt(wk[wk.length - 2].date)}`;
}
function semanasChart(wk) {
  if (!wk.length) return '<div class="empty">Importe um PDF para começar o histórico.</div>';
  const mx = Math.max(1, ...wk.map(p => p.valor)), W = 520, H = 200, bw = 56, gap = (W - 5 * bw) / 6;
  return `<svg class="wk" viewBox="0 0 ${W} ${H}" role="img" aria-label="Valor protestado por semana">${wk.map((p, n) => { const h = Math.max(2, p.valor / mx * 140), x = gap + n * (bw + gap), last = n === wk.length - 1;
    return `<rect x="${x}" y="${164 - h}" width="${bw}" height="${h}" rx="4" class="${last ? 'wk-now' : 'wk-old'}"/><text x="${x + bw / 2}" y="${158 - h}" text-anchor="middle" class="wk-v">${mi(p.valor)}</text><text x="${x + bw / 2}" y="186" text-anchor="middle" class="wk-l">${dt(p.date).slice(0, 5)}</text>`; }).join('')}</svg>`;
}
function histTabela(kind) {
  const P = histSeries(kind);
  if (!P.length) return '<div class="empty">Ainda não há consultas importadas.</div>';
  const all = [...new Set(P.flatMap(p => p.cs))], v = (p, c) => (p.f[c] || [0])[0], last = P[P.length - 1], prev = P[P.length - 2];
  all.sort((a, b) => v(last, b) - v(last, a) || P.reduce((x, p) => x + v(p, b) - v(p, a), 0));
  const delta = d => d === 0 ? '—' : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${brl0(Math.abs(d))}</span>`;
  return `<div class="tw"><table><thead><tr><th class="r-">#</th><th>Filial</th>${P.map(p => `<th class="r-">${plabel(kind, p)}</th>`).join('')}${prev ? '<th class="r-">Variação</th>' : ''}</tr></thead><tbody>
    ${all.map((c, n) => `<tr><td class="r- num">${n + 1}</td><td>${esc(filialNome(c))}</td>${P.map(p => `<td class="r- num">${p.f[c] && hflt(c) ? brl0(v(p, c)) : '—'}</td>`).join('')}${prev ? `<td class="r- num">${delta(v(last, c) - v(prev, c))}</td>` : ''}</tr>`).join('')}
    <tr class="tot"><td></td><td>Total</td>${P.map(p => `<td class="r- num">${brl0(p.valor)}</td>`).join('')}${prev ? `<td class="r- num">${delta(last.valor - prev.valor)}</td>` : ''}</tr></tbody></table></div>`;
}
function abrirHist(kind = 'months') {
  const d = $('#hist');
  d.innerHTML = `<div class="dlg-h"><h2>${kind === 'months' ? 'Últimos 5 meses, consolidado' : 'Últimas 5 semanas por filial'}</h2><button class="btn sm" data-x>Fechar</button></div>
    <div class="tabs"><button class="${kind === 'months' ? 'on' : ''}" data-k="months">Meses</button><button class="${kind === 'weeks' ? 'on' : ''}" data-k="weeks">Semanas</button></div>
    <p class="muted" style="font-size:12px;margin:8px 0">${kind === 'months' ? 'Cada mês mostra a última consulta dele. O mês corrente aparece como parcial.' : 'Valor em aberto de cada filial em cada consulta semanal.'} Respeita Negócio e Regional.</p>${histTabela(kind)}`;
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => abrirHist(b.dataset.k));
  if (!d.open) d.showModal();
}
function painel() {
  const all = pool(), l = byStatus(all), top = porFilial(l);
  const total = sum(l), cons = S.imports.length ? S.imports[S.imports.length - 1].date : null;
  const share3 = total ? sum(top.slice(0, 3), t => t.valor) / total : 0;
  const head = !l.length ? 'Nenhum protesto com esses filtros'
    : `${mi(total)} em ${l.length} protesto${l.length > 1 ? 's' : ''}${top.length > 3 ? `; 3 filiais concentram ${Math.round(share3 * 100)}% do valor` : ''}`;
  const t10 = top.slice(0, 10), rest = top.slice(10);
  const chart = t10.map(t => `<button class="r${sel === t.cnpj ? ' open' : ''}" data-filial="${t.cnpj}" aria-expanded="${sel === t.cnpj}" title="Ver cartórios"><div class="nm">${esc(filialNome(t.cnpj))}<small>${t.cnpj}</small></div><div class="bar"><i class="${t10.indexOf(t) < 3 ? '' : 'mid'}" style="width:${t.valor / (t10[0].valor || 1) * 100}%"></i></div><div class="val num">${brl0(t.valor)}</div><div class="q num">${t.qtd}</div></button>${sel === t.cnpj ? cartorios(l.filter(i => i.cnpj === t.cnpj)) : ''}`).join('')
    + (rest.length ? `<div class="r static"><div class="nm muted">Outras ${rest.length} filiais</div><div class="bar"><i class="neu" style="width:${sum(rest, t => t.valor) / (t10[0].valor || 1) * 100}%"></i></div><div class="val num">${brl0(sum(rest, t => t.valor))}</div><div class="q num">${sum(rest, t => t.qtd)}</div></div>` : '');
  const fx = faixas(l, FAIXAS, i => i.valor), id = faixas(l.filter(aberto), IDADES, dias);
  id[3].cls = 'warn';
  const ufs = Object.values(l.reduce((m, i) => { (m[i.uf] ||= { t: i.uf, qtd: 0, valor: 0 }); m[i.uf].qtd++; m[i.uf].valor += i.valor; return m; }, {})).sort((a, b) => b.valor - a.valor).slice(0, 7);
  const maiores = [...l].sort((a, b) => b.valor - a.valor).slice(0, 8);
  const wk = histSeries('weeks'), dv = wk.length > 1 ? wk[wk.length - 1].valor - wk[wk.length - 2].valor : 0;

  $('#app').innerHTML = `
    <h1>${head}</h1>
    ${filtersHTML()}
    <section class="kpis">
      <div class="card kpi big"><div class="l">Valor protestado</div><div class="v">${brl0(total)}</div><div class="n">custas de cancelamento ${brl0(sum(l, i => i.custas))}</div></div>
      <div class="card kpi"><div class="l">Protestos</div><div class="v">${l.length}</div><div class="n">ticket médio ${l.length ? brl0(total / l.length) : '—'}</div></div>
      <div class="card kpi"><div class="l">Filiais com protesto</div><div class="v">${top.length}</div><div class="n">${top.length > 3 ? `3 concentram ${Math.round(share3 * 100)}% do valor` : 'todas entre as maiores'}</div></div>
      <div class="card kpi"><div class="l">Variação na semana</div><div class="v">${wk.length > 1 ? (dv > 0 ? '+' : dv < 0 ? '−' : '') + brl0(Math.abs(dv)) : '—'}</div><div class="n">${wk.length > 1 ? 'contra a consulta de ' + dt(wk[wk.length - 2].date) : 'sem semana anterior para comparar'}</div></div>
    </section>
    <section class="grid">
      <div class="card"><h2>Valor protestado por filial</h2><div class="muted" style="font-size:12px">Dez maiores. Clique numa filial para ver em qual cartório está. Coluna da direita: quantidade.</div><div class="rows">${chart || '<div class="empty">Sem dados</div>'}</div></div>
      <div class="card"><h2>Onde estão os protestos</h2><div class="muted" style="font-size:12px">Cada ponto é uma filial localizada pelo nome. Maior ponto, maior valor.</div>${mapa(l)}</div>
    </section>
    <section class="grid2">
      <div class="card"><h2>${semanasTitulo(wk)}</h2><div class="muted" style="font-size:12px">Total em aberto em cada consulta semanal. Respeita Negócio e Regional.</div>${semanasChart(wk)}</div>
      <div class="card"><h2>Estados com maior valor</h2><div class="rows">${listRows(ufs, 'valor')}</div></div>
    </section>
    <section class="grid2">
      <div class="card"><h2>Quantos protestos em cada faixa de valor</h2><div class="muted" style="font-size:12px">Quantidade e valor somado.</div><div class="rows">${listRows(fx, 'qtd')}</div></div>
      <div class="card"><h2>Tempo pendente dos protestos em aberto</h2><div class="muted" style="font-size:12px">Conta desde a primeira importação em que o título apareceu; o PDF não traz a data do protesto.</div><div class="rows">${listRows(id, 'qtd')}</div></div>
    </section>
    <section style="margin-top:32px"><h2>Maiores protestos</h2>${tabela(maiores, true)}
      <div class="actions"><a class="btn" href="#protestos" style="display:inline-flex;align-items:center;text-decoration:none">Ver todos os ${l.length}</a></div></section>`;
  bindFilters(painel);
  document.querySelectorAll('[data-filial]').forEach(b => b.onclick = () => { sel = sel === b.dataset.filial ? '' : b.dataset.filial; painel(); });
  bindRows(painel);
}

// ---------- tabela ----------
const COLS = [['filial', 'Filial'], ['uf', 'UF'], ['cidade', 'Cidade'], ['valor', 'Valor', 1], ['custas', 'Custas', 1], ['dias', 'Dias', 1], ['status', 'Situação'], ['obs', 'Observação']];
const val = (i, k) => k === 'filial' ? filialNome(i.cnpj) : k === 'dias' ? dias(i) : i[k];
function tabela(l, compact) {
  if (!l.length) return '<div class="tw"><div class="empty">Nenhum protesto com esses filtros.</div></div>';
  const cols = compact ? COLS.filter(c => c[0] !== 'obs' && c[0] !== 'custas') : COLS;
  return `<div class="tw"><table><thead><tr>${compact ? '<th class="r-">#</th>' : ''}${cols.map(c => `<th class="${c[2] ? 'r-' : ''}" data-sort="${c[0]}"${compact ? '' : ' tabindex=0'}>${c[1]}${!compact && sort.k === c[0] ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>${l.map((i, n) => `<tr>${compact ? `<td class="r- num">${n + 1}</td>` : ''}
    <td title="${i.cnpj}">${esc(filialNome(i.cnpj))}</td><td>${i.uf}</td><td title="${esc(i.cartorio)}">${esc(i.cidade)}</td>
    <td class="r- num">${brl(i.valor)}</td>${compact ? '' : `<td class="r- num">${i.custas ? brl(i.custas) : '—'}</td>`}
    <td class="r- num ${aberto(i) && dias(i) > 90 ? 'age-hot' : ''}">${dias(i)}</td>
    <td>${compact ? `<span class="${i.status === 'baixado' ? 'st-baixado' : ''}">${STATUS[i.status]}</span>` : EXP ? `<span class="${i.status === 'baixado' ? 'st-baixado' : ''}">${STATUS[i.status]}</span>` : `<select data-st="${esc(i.id)}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === i.status ? ' selected' : ''}>${v}</option>`).join('')}</select>`}</td>
    ${compact ? '' : `<td>${EXP ? esc(i.obs) : `<input class="obs" data-obs="${esc(i.id)}" value="${esc(i.obs)}" placeholder="Anotar tratativa">`}</td>`}</tr>`).join('')}</tbody></table></div>`;
}
function bindRows(rerender) {
  document.querySelectorAll('[data-st]').forEach(s => s.onchange = () => {
    const i = S.items.find(x => x.id === s.dataset.st); i.status = s.value;
    i.tratativaEm = s.value === 'tratativa' ? (i.tratativaEm || today()) : i.tratativaEm;
    i.baixadoEm = s.value === 'baixado' ? today() : null; save(); rerender();
  });
  document.querySelectorAll('[data-obs]').forEach(s => s.onchange = () => { S.items.find(x => x.id === s.dataset.obs).obs = s.value; save(); });
  document.querySelectorAll('th[data-sort]').forEach(h => { if (h.tabIndex < 0) return; const go = () => { const k = h.dataset.sort; sort = { k, dir: sort.k === k ? -sort.dir : (k === 'valor' || k === 'dias' ? -1 : 1) }; rerender(); }; h.onclick = go; h.onkeydown = e => e.key === 'Enter' && go(); });
}
function protestos() {
  const l = byStatus(pool()).sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
  $('#app').innerHTML = `<h1>${l.length} protestos, ${brl0(sum(l))}</h1>
    ${filtersHTML()}${tabela(l)}<div class="actions"><button class="btn" id="csv">Exportar CSV</button></div>`;
  bindFilters(protestos); bindRows(protestos);
  $('#csv').onclick = () => {
    const h = ['Filial', 'CNPJ', 'UF', 'Cidade', 'Cartório', 'Valor', 'Custas', 'Dias', 'Situação', 'Observação'];
    const rows = l.map(i => [filialNome(i.cnpj), i.cnpj, i.uf, i.cidade, i.cartorio, i.valor.toFixed(2).replace('.', ','), i.custas.toFixed(2).replace('.', ','), dias(i), STATUS[i.status], i.obs]);
    const csv = [h, ...rows].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'protestos.csv'; a.click();
  };
}

// ---------- Importar ----------
let pending = [], msg = '';
function importar() {
  const hist = S.imports.map(x => `<div class="muted">${dt(x.date)} · ${esc(x.file)} · ${x.count} protestos</div>`).reverse().join('');
  $('#app').innerHTML = `<h1>Importar</h1><p class="sub">Protestos entram pelo PDF da consulta. Ao escolher o arquivo, a importação já acontece. Reimportar atualiza sem perder situação nem anotações. O que sumiu da consulta vira baixado.</p>
    <div class="imp one">
      <div class="card"><h2>PDF de consulta de títulos</h2>
        <div class="drop" id="drop"><p>Solte um ou mais PDFs aqui</p><input type="file" id="pdf" accept="application/pdf" multiple></div>
        ${msg ? `<div class="msg ${/^Erro/.test(msg) ? 'err' : ''}">${esc(msg)}</div>` : ''}</div>
    </div>
    <div class="card" style="margin-top:16px"><h2>Histórico</h2><div class="rows" style="gap:8px">${hist || '<span class="muted">Nada importado.</span>'}</div>
      <div class="actions"><button class="btn sm" id="wipe">Apagar todos os dados deste navegador</button></div></div>`;
  const dz = $('#drop');
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); lerPdfs(e.dataTransfer.files); };
  $('#pdf').onchange = e => lerPdfs(e.target.files);
  $('#wipe').onclick = () => { if (confirm('Apagar protestos, nomes e histórico deste navegador? Não dá para desfazer.')) { localStorage.removeItem(KEY); S = { items: [], imports: [], hist: { weeks: {}, months: {} } }; pending = []; msg = 'Dados apagados.'; importar(); asof(); } };
}
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Sem acesso a ' + src)); document.head.appendChild(s); });
async function lerPdfs(files) {
  msg = 'Lendo…'; pending = []; importar();
  try {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    for (const f of files) {
      const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise, lines = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const tc = await (await pdf.getPage(p)).getTextContent(), rows = {};
        tc.items.forEach(t => { const y = Math.round(t.transform[5] / 3); (rows[y] ||= []).push(t); });
        Object.keys(rows).sort((a, b) => b - a).forEach(y => lines.push(rows[y].sort((a, b) => a.transform[4] - b.transform[4]).map(t => t.str).join(' ')));
      }
      const r = ProtestoParser.parseLines(lines);
      if (!r.items.length) throw new Error(`Erro: nenhum protesto encontrado em ${f.name}. Esse PDF é da consulta de títulos?`);
      pending.push({ name: f.name, r });
    }
    confirmar(true);
    return;
  } catch (e) { pending = []; msg = /^Erro/.test(e.message) ? e.message : 'Erro ao ler o PDF: ' + e.message; }
  importar();
}
function confirmar(baixa) {
  let novos = 0, atual = 0, bx = 0;
  const aviso = pending.some(p => !p.r.ok) ? ' Atenção: a contagem de um PDF não bate com o total informado nele, confira.' : '';
  for (const { name, r } of pending) {
    const date = r.consulta || today(), ids = new Set(), roots = new Set();
    for (const it of r.items) {
      ids.add(it.id); roots.add(it.cnpj.slice(0, 10));
      const old = S.items.find(x => x.id === it.id);
      if (old) { old.lastSeen = date; old.custas = it.custas; old.autoriza = it.autoriza; if (old.status === 'baixado') { old.status = 'pendente'; old.baixadoEm = null; } atual++; }
      else { S.items.push({ ...it, root: it.cnpj.slice(0, 10), firstSeen: date, lastSeen: date, status: 'pendente', obs: '', tratativaEm: null, baixadoEm: null }); novos++; }
    }
    if (baixa) S.items.forEach(x => { if (roots.has(x.root) && !ids.has(x.id) && aberto(x)) { x.status = 'baixado'; x.baixadoEm = date; x.obs = (x.obs ? x.obs + ' · ' : '') + 'Sumiu da consulta de ' + dt(date); bx++; } });
    snapshot(S.hist, date, roots, S.items);
    S.imports.push({ date, file: name, count: r.items.length });
  }
  save(); pending = []; msg = `Importado: ${novos} novos, ${atual} já conhecidos, ${bx} baixados.${aviso}`; importar(); asof();
}
// ---------- rota ----------
function asof() { const d = S.imports.length ? S.imports[S.imports.length - 1].date : null; $('#asof').textContent = (d ? 'Última consulta: ' + dt(d) : 'Sem dados') + (EXP ? ' · exportado em ' + dt(window.__EXPORT.em) : ''); }
function route() {
  clearTimeout(bindFilters.t);
  const h = (location.hash || '#painel').slice(1);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + h));
  ({ painel, protestos, importar }[EXP && h === 'importar' ? 'painel' : h] || painel)(); window.scrollTo(0, 0);
}
$('#histbtn').onclick = () => abrirHist('months');
if (EXP) { document.body.classList.add('exp'); Object.assign(F, window.__EXPORT.F); }
else $('#export').onclick = async () => { // gera um HTML único e funcional (filtros, histórico, mapa e cartórios), com os dados de agora
  const grab = async u => { try { const r = await fetch(u); if (!r.ok) throw 0; return await r.text(); } catch (e) { return null; } };
  const nomes = ['index.html', 'style.css', 'filiais.js', 'cidades.js', 'brasil.js', 'app.js'];
  const src = Object.fromEntries(await Promise.all(nomes.map(async n => [n, await grab(n)])));
  if (nomes.some(n => src[n] == null)) return alert('Para exportar, abra o painel por http://localhost:8765 (python -m http.server 8765).');
  let logo = 'assets/logo.png';
  try { const b = await (await fetch(logo)).blob(); logo = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); } catch (e) {}
  const safe = t => t.replace(/<\/script/gi, '<\\/script');
  const dados = JSON.stringify({ S, F, em: today() }).replace(/</g, '\\u003c');
  const html = src['index.html']
    .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + src['style.css'] + '</style>')
    .replace('src="assets/logo.png"', () => 'src="' + logo + '"')
    .replace(/<script src="(parser|seed)\.js"><\/script>\n?/g, '')
    .replace(/<script src="([a-z]+)\.js"><\/script>/g, (m, n) => (n === 'app' ? '<script>window.__EXPORT=' + dados + '</script>' : '') + '<script>' + safe(src[n + '.js']) + '</script>')
    .replace('<title>Protestos por filial</title>', () => '<title>Protestos por filial - consulta ' + dt(S.imports.length ? S.imports[S.imports.length - 1].date : '') + '</title>');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `protestos-${today()}.html`; a.click();
};
addEventListener('hashchange', route); asof(); route();
})();
