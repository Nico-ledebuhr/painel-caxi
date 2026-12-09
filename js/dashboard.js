/* Aba Dashboard */
import { S, encomendas, STATUS_ABERTOS, combos } from './store.js';
import { $, $$, esc, brl, brlK, pct, numBR, hojeISO, addDias, difDias, dataBR, dataDe, DIAS_SEM, quando,
  thOrd, ordem, ligarOrdenacao, aplicarOrdem, local as mem } from './util.js';
import { filtrar, resumo, porProduto, porChave, serieTempo, compradosJuntos, combosVendidos, pagamentoDe, locais } from './analise.js';
import { linhaTempo, barras, colunas } from './charts.js';
import { abrirCombo, abrirProduto } from './produtos.js';
import { aoMenu } from './menu.js';
import { prodPorNome } from './store.js';

const PERIODOS = [['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['mespas', 'Mês passado'], ['90', '90 dias'], ['ano', 'Este ano'], ['tudo', 'Tudo'], ['custom', 'Escolher…']];
const f = mem.get('dash.filtro', { periodo: '30', de: '', ate: '', local: '', ranking: 'contrib' });
const salvarF = () => mem.set('dash.filtro', f);

function intervalo() {
  const h = hojeISO();
  switch (f.periodo) {
    case '7': return [addDias(h, -6), h];
    case '30': return [addDias(h, -29), h];
    case '90': return [addDias(h, -89), h];
    case 'mes': return [h.slice(0, 8) + '01', h];
    case 'mespas': { const d = dataDe(h.slice(0, 8) + '01'); d.setDate(0); const fim = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return [fim.slice(0, 8) + '01', fim]; }
    case 'ano': return [h.slice(0, 4) + '-01-01', h];
    case 'custom': return [f.de || addDias(h, -29), f.ate || h];
    default: return ['', ''];
  }
}

function delta(atual, antes, bomSobe = true) {
  if (!isFinite(antes) || !antes || !isFinite(atual)) return '<span class="muted">sem comparação</span>';
  const d = (atual - antes) / Math.abs(antes);
  const cls = (d >= 0) === bomSobe ? 'up' : 'down';
  return `<span class="${cls}">${d >= 0 ? '▲' : '▼'} ${pct(Math.abs(d))}</span> vs período anterior`;
}
const deltaPp = (a, b) => (!isFinite(a) || !isFinite(b) ? '<span class="muted">sem comparação</span>'
  : `<span class="${a >= b ? 'up' : 'down'}">${a >= b ? '▲' : '▼'} ${numBR(Math.abs(a - b) * 100, 1)} p.p.</span> vs período anterior`);

export function renderDashboard(el) {
  const [de, ate] = intervalo();
  const linhas = filtrar(S.vendas, { de, ate, local: f.local });
  let anteriores = [];
  if (de && ate) { const n = difDias(de, ate) + 1; anteriores = filtrar(S.vendas, { de: addDias(de, -n), ate: addDias(de, -1), local: f.local }); }
  const r = resumo(linhas), ra = resumo(anteriores);
  const temAnt = anteriores.length > 0;
  const dl = (a, b, bom) => (temAnt ? delta(a, b, bom) : '<span class="muted">sem período anterior</span>');
  const txtPeriodo = de ? `${dataBR(de)} a ${dataBR(ate)}` : 'todo o histórico';

  el.innerHTML = `
    <div class="head">
      <div><h1>Dashboard</h1><p>${esc(txtPeriodo)} · ${r.dias} dia(s) com venda${f.local ? ' · ' + esc(f.local) : ''}</p></div>
      <div class="grow"></div>
      <div class="seg" id="d-per">${PERIODOS.map(([k, t]) => `<button data-p="${k}" class="${f.periodo === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${f.periodo === 'custom' ? `<input type="date" id="d-de" value="${f.de || de}"> <input type="date" id="d-ate" value="${f.ate || ate}">` : ''}
      <select id="d-local"><option value="">Todas as feiras</option>${locais().map((l) => `<option ${l === f.local ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="l">Faturamento</div><div class="v">${brl(r.fat)}</div><div class="d">${dl(r.fat, ra.fat)}</div></div>
      <div class="kpi destaque" data-tip="Faturamento − custo da matéria-prima dos produtos vendidos (custo atual da Base de produtos).">
        <div class="l">Contribuição para o caixa</div><div class="v">${brl(r.contrib)}</div><div class="d">${dl(r.contrib, ra.contrib)}</div></div>
      <div class="kpi"><div class="l">Margem de contribuição</div><div class="v">${pct(r.margem)}</div><div class="d">${temAnt ? deltaPp(r.margem, ra.margem) : '<span class="muted">—</span>'}</div></div>
      <div class="kpi"><div class="l">Vendas</div><div class="v">${numBR(r.vendas)}</div><div class="d">${dl(r.vendas, ra.vendas)}</div></div>
      <div class="kpi"><div class="l">Ticket médio</div><div class="v">${brl(r.ticket)}</div><div class="d">${dl(r.ticket, ra.ticket)}</div></div>
      <div class="kpi"><div class="l">Itens vendidos</div><div class="v">${numBR(r.itens)}</div><div class="d">${(r.vendas ? numBR(r.itens / r.vendas, 1) : '0')} por venda</div></div>
      <div class="kpi"><div class="l">Descontos dados</div><div class="v">${brl(r.descontos)}</div><div class="d">${dl(r.descontos, ra.descontos, false)}</div></div>
    </div>

    <div class="grid g-21" style="margin-bottom:16px">
      <div class="card"><header><h2>Faturamento e contribuição</h2><span class="sub" id="d-escala"></span></header><div id="d-linha"></div></div>
      <div class="card"><header><h2>Atenção</h2></header><div class="alertas" id="d-alertas"></div></div>
    </div>

    <div class="grid g2" style="margin-bottom:16px">
      <div class="card">
        <header><h2>Ranking de produtos</h2>
          <div class="acoes seg" id="d-rank">
            ${[['contrib', 'Contribuição'], ['fat', 'Faturamento'], ['qtd', 'Quantidade'], ['margem', 'Margem %']].map(([k, t]) => `<button data-r="${k}" class="${f.ranking === k ? 'on' : ''}">${t}</button>`).join('')}
          </div></header>
        <div id="d-ranking"></div>
      </div>
      <div class="card"><header><h2>Comprados juntos</h2><span class="sub" id="d-juntos-sub"></span></header><div id="d-juntos"></div></div>
    </div>

    <div class="grid g2" style="margin-bottom:16px">
      <div class="card"><header><h2>Por forma de pagamento</h2></header><div id="d-pag"></div></div>
      <div class="card"><header><h2>Por feira / local</h2></header><div id="d-local-ch"></div></div>
      <div class="card"><header><h2>Por dia da semana</h2><span class="sub">faturamento somado</span></header><div id="d-sem"></div></div>
      <div class="card"><header><h2>Combos vendidos</h2></header><div id="d-combos"></div></div>
    </div>

    <div class="card"><header><h2>Desempenho por produto</h2><span class="sub">custo = custo atual da Base de produtos</span>
      <div class="acoes"><button class="btn sm" id="d-csv">Exportar CSV</button></div></header><div id="d-tabela"></div></div>`;

  // filtros
  $$('#d-per button', el).forEach((b) => b.addEventListener('click', () => { f.periodo = b.dataset.p; salvarF(); renderDashboard(el); }));
  $('#d-local', el).addEventListener('change', (e) => { f.local = e.target.value; salvarF(); renderDashboard(el); });
  ['de', 'ate'].forEach((k) => { const i = $('#d-' + k, el); if (i) i.addEventListener('change', () => { f[k] = i.value; salvarF(); renderDashboard(el); }); });
  $$('#d-rank button', el).forEach((b) => b.addEventListener('click', () => { f.ranking = b.dataset.r; salvarF(); renderRanking(el, prods); $$('#d-rank button', el).forEach((x) => x.classList.toggle('on', x === b)); }));

  // série
  const s = serieTempo(linhas, de, ate);
  $('#d-escala', el).textContent = { dia: 'por dia', semana: 'por semana', mes: 'por mês' }[s.escala] || '';
  linhaTempo($('#d-linha', el), { rotulos: s.rotulos, formatoEixo: brlK,
    series: [{ nome: 'Faturamento', cor: 'var(--s1)', valores: s.fat }, { nome: 'Contribuição', cor: 'var(--s2)', valores: s.contrib }] });

  const prods = porProduto(linhas);
  renderRanking(el, prods);
  renderJuntos(el, linhas);
  renderAlertas($('#d-alertas', el), r, prods);

  // pagamento / local / semana / combos
  const pag = porChave(linhas, (l) => pagamentoDe(l.obs));
  $('#d-pag', el).innerHTML = barras(pag.map((x) => ({ nome: x.nome, valor: x.fat, rotulo: brl(x.fat), sub: `${pct(r.fat ? x.fat / r.fat : 0)} · ${x.vendas} vendas`,
    tip: `<b>${esc(x.nome)}</b><br>${brl(x.fat)} em ${x.vendas} vendas<br>Ticket médio ${brl(x.ticket)}` })));
  const loc = porChave(linhas, (l) => `${l.local} · ${l.cidade}`);
  $('#d-local-ch', el).innerHTML = barras(loc.map((x) => ({ nome: x.nome, valor: x.fat, rotulo: brl(x.fat), sub: `${x.dias} dia(s) · ${brl(x.dias ? x.fat / x.dias : 0)}/dia`,
    tip: `<b>${esc(x.nome)}</b><br>${brl(x.fat)} em ${x.dias} dia(s) de feira<br>${x.vendas} vendas · ticket ${brl(x.ticket)}<br>Média por dia: ${brl(x.dias ? x.fat / x.dias : 0)}` })));
  const sem = DIAS_SEM.map((d) => ({ nome: d, fat: 0, dias: new Set(), vendas: new Set() }));
  linhas.forEach((l) => { const x = sem[dataDe(l.data).getDay()]; x.fat += l.total; x.dias.add(l.data); x.vendas.add(l.venda); });
  $('#d-sem', el).innerHTML = colunas(sem.map((x) => ({ nome: x.nome, valor: x.fat, rotulo: brlK(x.fat),
    tip: `<b>${x.nome}</b><br>${brl(x.fat)} em ${x.dias.size} dia(s)<br>Média por dia: ${brl(x.dias.size ? x.fat / x.dias.size : 0)}` })));
  const cv = combosVendidos(linhas);
  $('#d-combos', el).innerHTML = cv.length
    ? barras(cv.map((x) => ({ nome: x.nome, valor: x.vendas, rotulo: `${x.vendas}×`, sub: brl(x.fat) })))
    : `<div class="vazio">Nenhum combo vendido no período.${combos().length ? '' : '<br>Crie combos na aba Produtos.'}</div>`;

  renderTabela(el, prods, r);
}

function renderRanking(el, prods) {
  const k = f.ranking;
  const val = { contrib: (x) => x.contrib, fat: (x) => x.fat, qtd: (x) => x.qtd, margem: (x) => (isFinite(x.margem) && !x.semCusto ? x.margem : -1) }[k];
  const lista = prods.slice().sort((a, b) => val(b) - val(a)).filter((x) => k !== 'margem' || !x.semCusto).slice(0, 12);
  const rot = (x) => ({ contrib: brl(x.contrib), fat: brl(x.fat), qtd: numBR(x.qtd) + ' un', margem: pct(x.margem) }[k]);
  const sub = (x) => ({ contrib: `${pct(x.parte)} do caixa`, fat: `${numBR(x.qtd)} un`, qtd: brl(x.fat), margem: `${brl(x.contrib)}` }[k]);
  $('#d-ranking', el).innerHTML = barras(lista.map((x) => ({ prod: x.nome, nome: (x.semCusto ? '⚠ ' : '') + x.nome, valor: k === 'margem' ? x.margem : val(x), rotulo: rot(x), sub: sub(x),
    tip: `<b>${esc(x.nome)}</b><br>Vendidos: ${numBR(x.qtd)} un em ${x.vendas} vendas<br>Faturamento: ${brl(x.fat)}<br>Custo: ${x.semCusto ? 'sem receita (R$ 0)' : brl(x.custo) + ` (${brl(x.custoUnit)}/un)`}<br>Contribuição: <b>${brl(x.contrib)}</b> · margem ${pct(x.margem)}` })), { rank: true })
    + (k === 'margem' ? '<p class="muted" style="margin:10px 0 0;font-size:12px">Produtos sem receita ficam de fora (custo desconhecido).</p>'
      : prods.some((x) => x.semCusto) ? '<p class="muted" style="margin:10px 0 0;font-size:12px">⚠ = produto sem receita: o custo conta como R$ 0 e a contribuição fica maior do que a real.</p>' : '');
}

function renderJuntos(el, linhas) {
  const j = compradosJuntos(linhas);
  $('#d-juntos-sub', el).textContent = j.cestas ? `${pct(j.multi / j.cestas)} das vendas têm 2+ produtos diferentes` : '';
  if (!j.pares.length) { $('#d-juntos', el).innerHTML = '<div class="vazio">Ainda não há pares que se repetem no período.</div>'; return; }
  const max = j.pares[0].n;
  $('#d-juntos', el).innerHTML = j.pares.slice(0, 8).map((p, i) => `
    <div class="par">
      <div class="nomes">${esc(p.a)}<span>+</span>${esc(p.b)}</div>
      <div class="forca"><i style="width:${(p.n / max) * 100}%"></i></div>
      <div class="meta">${p.n} vendas juntos · ${pct(p.conf)} de quem leva ${esc(p.de)} também leva ${esc(p.para)}${p.lift >= 1.5 ? ` · <b>${numBR(p.lift, 1)}×</b> mais que o acaso` : ''}</div>
      <div class="acao">${p.jaCombo ? '<span class="tag ok">já é combo</span>' : `<button class="btn sm" data-par="${i}">Criar combo</button>`}</div>
    </div>`).join('') + '<p class="muted" style="margin:10px 0 0;font-size:12px">Vendas feitas como combo ficam de fora desta análise.</p>';
  $$('[data-par]', el).forEach((b) => b.addEventListener('click', () => {
    const p = j.pares[Number(b.dataset.par)];
    abrirCombo(null, { nome: `${p.a} + ${p.b}`, itens: [{ qtd: 1, nome: p.a }, { qtd: 1, nome: p.b }] });
  }));
}

function renderAlertas(box, r, prods) {
  const h = hojeISO();
  const al = [];
  const encs = encomendas().filter((e) => STATUS_ABERTOS.includes(e.status));
  const atras = encs.filter((e) => e.entrega && e.entrega < h);
  const prox = encs.filter((e) => e.entrega && e.entrega >= h && e.entrega <= addDias(h, 7));
  const aReceber = encs.reduce((s, e) => s + Math.max((e.total || 0) - (e.sinal || 0), 0), 0);
  if (atras.length) al.push(['danger', `${atras.length} encomenda(s) atrasada(s)`, atras.map((e) => `${e.cliente} (${quando(e.entrega)})`).join(', '), '#encomendas']);
  if (prox.length) al.push(['info', `${prox.length} encomenda(s) nos próximos 7 dias`, prox.sort((a, b) => a.entrega.localeCompare(b.entrega)).map((e) => `${e.cliente} · ${quando(e.entrega)}`).join(', '), '#encomendas']);
  if (aReceber > 0) al.push(['', `${brl(aReceber)} a receber de encomendas`, 'Total menos sinal das encomendas em aberto', '#encomendas']);
  const mats = S.dados.materiais;
  const zer = mats.filter((m) => /Zerado|Negativo/.test(m.status) && S.dados.receitas.some((x) => x.material === m.nome));
  const baixo = mats.filter((m) => /Baixo/.test(m.status));
  if (baixo.length) al.push(['warn', `${baixo.length} matéria(s)-prima(s) abaixo do mínimo`, baixo.map((m) => m.nome).join(', '), '#estoque']);
  if (zer.length) al.push(['danger', `${zer.length} matéria(s)-prima(s) usadas em receitas sem estoque`, zer.slice(0, 6).map((m) => m.nome).join(', ') + (zer.length > 6 ? '…' : ''), '#estoque']);
  const semRec = prods.filter((x) => x.semCusto);
  if (semRec.length) al.push(['warn', `${semRec.length} produto(s) vendido(s) sem receita`, `${brl(r.semCusto)} em vendas sem custo conhecido: ${semRec.map((x) => x.nome).join(', ')}`, '#produtos']);
  if (S.dados.aCadastrar.length) al.push(['warn', `${S.dados.aCadastrar.length} venda(s) em "Vendas a cadastrar"`, 'Produtos vendidos que não estão na Base de produtos', '#produtos']);
  if (!al.length) al.push(['ok', 'Tudo em ordem', 'Sem atrasos, sem falta de matéria-prima.', '']);
  box.innerHTML = al.map(([c, t, s, href]) => `<div class="alerta ${c}"><div class="grow"><div class="t">${esc(t)}</div><small>${esc(s)}</small></div>${href ? `<a class="btn sm ghost" href="${href}">Ver</a>` : ''}</div>`).join('');
}

function renderTabela(el, prods, r) {
  const box = $('#d-tabela', el);
  ordem('dash', 'contrib');
  const lista = aplicarOrdem(prods, 'dash', { nome: (x) => x.nome, qtd: (x) => x.qtd, fat: (x) => x.fat, preco: (x) => x.precoMedio, cu: (x) => x.custoUnit ?? -1,
    contrib: (x) => x.contrib, margem: (x) => (isFinite(x.margem) ? x.margem : -9), parte: (x) => x.parte, vendas: (x) => x.vendas });
  const draw = () => renderTabela(el, prods, r);
  box.innerHTML = prods.length ? `<div class="tabela-wrap"><table>
    <thead><tr>${thOrd('dash', 'nome', 'Produto')}${thOrd('dash', 'qtd', 'Qtd', 'num')}${thOrd('dash', 'vendas', 'Vendas', 'num')}${thOrd('dash', 'fat', 'Faturamento', 'num')}
      ${thOrd('dash', 'preco', 'Preço médio', 'num')}${thOrd('dash', 'cu', 'Custo un.', 'num')}${thOrd('dash', 'contrib', 'Contribuição', 'num')}${thOrd('dash', 'margem', 'Margem', 'num')}${thOrd('dash', 'parte', '% do caixa', 'num')}</tr></thead>
    <tbody>${lista.map((x) => `<tr data-prod="${esc(x.nome)}"><td>${esc(x.nome)} ${x.foraBase ? '<span class="tag warn">fora da Base</span>' : x.semCusto ? '<span class="tag warn">sem receita</span>' : ''}</td>
      <td class="num">${numBR(x.qtd)}</td><td class="num">${x.vendas}</td><td class="num">${brl(x.fat)}</td><td class="num">${brl(x.precoMedio)}</td>
      <td class="num">${x.semCusto ? '—' : brl(x.custoUnit)}</td><td class="num"><b>${brl(x.contrib)}</b></td><td class="num">${x.semCusto ? '—' : pct(x.margem)}</td><td class="num">${pct(x.parte, 1)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td><td class="num">${numBR(r.itens)}</td><td class="num">${r.vendas}</td><td class="num">${brl(r.fat)}</td><td></td><td></td><td class="num">${brl(r.contrib)}</td><td class="num">${pct(r.margem)}</td><td></td></tr></tfoot>
    </table></div>` : '<div class="vazio">Sem vendas no período.</div>';
  ligarOrdenacao(box, draw);
  $('#d-csv', el).onclick = () => {
    const q = (s) => { s = String(s ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const n2 = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const linhas = [['Produto', 'Quantidade', 'Vendas', 'Faturamento', 'Preço médio', 'Custo unitário', 'Contribuição', 'Margem %', '% do caixa'].join(';'),
      ...lista.map((x) => [x.nome, x.qtd, x.vendas, n2(x.fat), n2(x.precoMedio), x.semCusto ? '' : n2(x.custoUnit), n2(x.contrib), x.semCusto ? '' : n2(x.margem * 100), n2(x.parte * 100)].map(q).join(';'))];
    import('./util.js').then((u) => u.baixar(`produtos-${hojeISO()}.csv`, '﻿' + linhas.join('\r\n'), 'text/csv;charset=utf-8'));
  };
}

/* ---------- Clique direito ---------- */
aoMenu((alvo) => {
  if (!alvo.closest('#view-dashboard')) return null;
  const grupos = [];
  const nome = alvo.closest('[data-prod]')?.dataset.prod;
  const p = nome && prodPorNome(nome);
  if (nome) grupos.push({ titulo: `Produto · ${nome}`, itens: [{ icone: '📝', rotulo: 'Abrir cadastro do produto', desativado: !p, acao: () => abrirProduto(p.id) }] });
  const bPar = alvo.closest('.par')?.querySelector('[data-par]');
  if (bPar) grupos.push({ titulo: 'Comprados juntos', itens: [{ icone: '🎁', rotulo: 'Criar combo com estes produtos', acao: () => bPar.click() }] });
  grupos.push({ titulo: 'Dashboard', itens: [
    ...PERIODOS.filter(([k]) => k !== 'custom' && k !== f.periodo).slice(0, 4).map(([k, t]) => ({ icone: '🗓️', rotulo: `Ver ${t.toLowerCase()}`, acao: () => { f.periodo = k; salvarF(); renderDashboard(document.getElementById('view-dashboard')); } })),
    { icone: '⬇️', rotulo: 'Exportar tabela de produtos (CSV)', acao: () => document.getElementById('d-csv')?.click() },
  ] });
  return grupos;
});
