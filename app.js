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
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.items) return s; } catch (e) {}
  const seed = window.SEED || { items: [], imports: [] };
  return { items: seed.items, imports: seed.imports };
}
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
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
function mapa(l) {
  const B = window.BRASIL; if (!B) return '';
  const g = {};
  l.forEach(i => { const o = ponto(i); if (!o.p) return; const x = (o.p[1] - B.lon0) * B.c * B.k, y = (B.lat1 - o.p[0]) * B.k; const d = g[o.k] ||= { x, y, k: o.k, qtd: 0, valor: 0 }; d.qtd++; d.valor += i.valor; });
  const pts = Object.values(g).sort((a, b) => b.valor - a.valor), mx = Math.max(1, ...pts.map(p => p.valor));
  return `<svg class="map" viewBox="0 0 ${B.w} ${B.h}" role="img" aria-label="Mapa do Brasil com ${pts.length} locais com protesto"><path d="${B.path}" class="land"/>${pts.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(6 + Math.sqrt(p.valor / mx) * 18).toFixed(1)}" class="dot"><title>${esc(p.k)}: ${p.qtd} protesto${p.qtd > 1 ? 's' : ''}, ${brl0(p.valor)}</title></circle>`).join('')}</svg>`;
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

  $('#app').innerHTML = `
    <h1>${head}</h1>
    <p class="sub">Consulta de ${dt(cons)}. O PDF não traz a data do protesto, então o tempo pendente conta desde a primeira importação em que o título apareceu.</p>
    ${filtersHTML()}
    <section class="kpis">
      <div class="card kpi big"><div class="l">Valor protestado</div><div class="v">${brl0(total)}</div><div class="n">custas de cancelamento: ${brl0(sum(l, i => i.custas))}</div></div>
      <div class="card kpi"><div class="l">Protestos</div><div class="v">${l.length}</div><div class="n">ticket médio ${l.length ? brl0(total / l.length) : '—'}</div></div>
      <div class="card kpi"><div class="l">Filiais afetadas</div><div class="v">${top.length}</div><div class="n">de ${new Set(S.items.map(i => i.cnpj)).size} com registro</div></div>
    </section>
    <section class="grid">
      <div class="card"><h2>Valor protestado por filial</h2><div class="muted" style="font-size:12px">Dez maiores. Clique numa filial para ver em qual cartório está. Coluna da direita: quantidade.</div><div class="rows">${chart || '<div class="empty">Sem dados</div>'}</div></div>
      <div class="card"><h2>Onde estão os protestos</h2><div class="muted" style="font-size:12px">Cada ponto é uma filial localizada pelo nome. Maior ponto, maior valor.</div>${mapa(l)}</div>
    </section>
    <section class="grid3">
      <div class="card"><h2>Quantos protestos em cada faixa de valor</h2><div class="muted" style="font-size:12px">Quantidade e valor somado.</div><div class="rows">${listRows(fx, 'qtd')}</div></div>
      <div class="card"><h2>Tempo pendente dos protestos em aberto</h2><div class="rows">${listRows(id, 'qtd')}</div></div>
      <div class="card"><h2>Estados com maior valor</h2><div class="rows">${listRows(ufs, 'valor')}</div></div>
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
    <td>${compact ? `<span class="${i.status === 'baixado' ? 'st-baixado' : ''}">${STATUS[i.status]}</span>` : `<select data-st="${esc(i.id)}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === i.status ? ' selected' : ''}>${v}</option>`).join('')}</select>`}</td>
    ${compact ? '' : `<td><input class="obs" data-obs="${esc(i.id)}" value="${esc(i.obs)}" placeholder="Anotar tratativa"></td>`}</tr>`).join('')}</tbody></table></div>`;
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
  $('#app').innerHTML = `<h1>${l.length} protestos, ${brl0(sum(l))}</h1><p class="sub">Troque a situação e anote a tratativa direto na linha. Salvo neste navegador.</p>
    ${filtersHTML()}${tabela(l)}<div class="actions"><button class="btn" id="csv">Exportar CSV</button></div>`;
  bindFilters(protestos); bindRows(protestos);
  $('#csv').onclick = () => {
    const h = ['Filial', 'CNPJ', 'UF', 'Cidade', 'Cartório', 'Valor', 'Custas', 'Dias', 'Situação', 'Observação'];
    const rows = l.map(i => [filialNome(i.cnpj), i.cnpj, i.uf, i.cidade, i.cartorio, i.valor.toFixed(2).replace('.', ','), i.custas.toFixed(2).replace('.', ','), dias(i), STATUS[i.status], i.obs]);
    const csv = [h, ...rows].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'protestos.csv'; a.click();
  };
}

// ---------- Filiais (somente leitura, cadastro da planilha) ----------
function filiais() {
  const g = porFilial(S.items.filter(aberto));
  $('#app').innerHTML = `<h1>${g.length} filiais com protesto em aberto</h1>
    <p class="sub">Código, nome, negócio e regional vêm da lista de filiais (BBOG3839).</p>
    <div class="tw"><table><thead><tr><th>Filial</th><th>CNPJ</th><th>Negócio</th><th>Regional</th><th>UF</th><th class="r-">Protestos</th><th class="r-">Valor</th><th class="r-">Mais antigo (dias)</th></tr></thead><tbody>
    ${g.map(x => { const i = { cnpj: x.cnpj }; return `<tr><td>${esc(filialNome(x.cnpj))}</td><td class="num">${x.cnpj}</td><td>${esc(negocio(i))}</td><td>${esc(regional(i))}</td><td>${[...x.ufs].join(', ')}</td><td class="r- num">${x.qtd}</td><td class="r- num">${brl(x.valor)}</td><td class="r- num">${x.maxDias}</td></tr>`; }).join('')}</tbody></table></div>`;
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
  $('#wipe').onclick = () => { if (confirm('Apagar protestos, nomes e histórico deste navegador? Não dá para desfazer.')) { localStorage.removeItem(KEY); S = { items: [], imports: [] }; pending = []; msg = 'Dados apagados.'; importar(); asof(); } };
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
    S.imports.push({ date, file: name, count: r.items.length });
  }
  save(); pending = []; msg = `Importado: ${novos} novos, ${atual} já conhecidos, ${bx} baixados.${aviso}`; importar(); asof();
}
// ---------- rota ----------
function asof() { const d = S.imports.length ? S.imports[S.imports.length - 1].date : null; $('#asof').textContent = d ? 'Última consulta: ' + dt(d) : 'Sem dados'; }
function route() {
  clearTimeout(bindFilters.t);
  const h = (location.hash || '#painel').slice(1);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + h));
  ({ painel, protestos, filiais, importar }[h] || painel)(); window.scrollTo(0, 0);
}
$('#export').onclick = async () => {
  const v = (location.hash || '#painel').slice(1);
  const grab = async u => { try { return await (await fetch(u)).text(); } catch (e) { return ''; } };
  let css = await grab('style.css');
  if (!css) css = [...document.styleSheets].map(x => { try { return [...x.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
  if (!css) return alert('Para exportar, abra o painel via http://localhost:8765 (python -m http.server 8765).');
  let logo = 'assets/logo.png';
  try { const b = await (await fetch(logo)).blob(); logo = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); } catch (e) {}
  const app = $('#app').cloneNode(true);
  app.querySelectorAll('select').forEach(e => { const t = document.createElement('span'); t.textContent = e.options[e.selectedIndex]?.text || ''; e.replaceWith(t); });
  app.querySelectorAll('input').forEach(e => { const t = document.createElement('span'); t.textContent = e.value; e.replaceWith(t); });
  app.querySelectorAll('.actions, #drop, [data-clear]').forEach(e => e.remove());
  app.querySelectorAll('button').forEach(e => e.replaceWith(Object.assign(document.createElement('div'), { className: e.className.replace('btn', ''), innerHTML: e.innerHTML })));
  const d = S.imports.length ? dt(S.imports[S.imports.length - 1].date) : '';
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Protestos por filial${d ? ' - consulta ' + d : ''}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet"><style>${css}</style></head><body>
<header class="top"><div class="top-in"><img class="logo" src="${logo}" alt="JBS | Seara"><div class="brand">Protestos</div><div class="asof">Consulta de ${d} · exportado em ${dt(today())}</div></div></header><main>${app.innerHTML}</main></body></html>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `protestos-${v}-${today()}.html`; a.click();
};
addEventListener('hashchange', route); asof(); route();
})();
