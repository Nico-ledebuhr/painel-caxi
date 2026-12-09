/* Aba Encomendas: calendário, quadro por status, lista e plano de produção */
import { S, encomendas, produtos, prodPorNome, receitaDe, estoqueDe, matPorNome, detalhesEnc, salvarRegistro, escrever,
  STATUS_ENC, STATUS_ABERTOS } from './store.js';
import { $, $$, esc, brl, numBR, num2, parseValor, uid, norm, toast, abrirDialogo, fecharDialogo, cabDialogo, confirmar,
  hojeISO, addDias, dataDe, isoDe, dataBR, dataCurta, quando, MESES, DIAS_SEM, linkWhats, local as mem, soma } from './util.js';
import { abrirProducao } from './estoque.js';
import { aoMenu } from './menu.js';

let aba = mem.get('enc.aba', 'calendario');
let calModo = mem.get('enc.calModo', 'mes');
let ref = hojeISO();
let sel = hojeISO();
let filtroLista = 'abertas';
let busca = '';
let el;

const stCls = (s) => 'st-' + String(s || 'Pendente').replace(/\s+/g, '-');
const falta = (e) => Math.max((e.total || 0) - (e.sinal || 0), 0);
const aberta = (e) => STATUS_ABERTOS.includes(e.status || 'Pendente');
const atrasada = (e) => aberta(e) && e.entrega && e.entrega < hojeISO();
const resumoItens = (e) => (e.itens || []).map((i) => `${i.qtd}× ${i.nome}`).join(', ') || (e.obs ? e.obs : 'sem itens');
const ordenarDia = (a, b) => (detalhesEnc(a.id).horario || '99').localeCompare(detalhesEnc(b.id).horario || '99') || a.cliente.localeCompare(b.cliente);

export function contarUrgentes() {
  const lim = addDias(hojeISO(), 2);
  return encomendas().filter((e) => aberta(e) && e.entrega && e.entrega <= lim).length;
}

export function renderEncomendas(raiz) {
  el = raiz;
  const abertas = encomendas().filter(aberta);
  const h = hojeISO();
  el.innerHTML = `
    <div class="head">
      <div><h1>Encomendas</h1><p>Mesma lista do PDV (aba Encomendas da planilha).</p></div>
      <div class="grow"></div>
      <input type="search" class="busca" id="en-busca" placeholder="Buscar cliente ou item… ( / )" value="${esc(busca)}">
      <button class="btn pri" id="en-nova">＋ Nova encomenda <kbd>N</kbd></button>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="l">Em aberto</div><div class="v">${abertas.length}</div><div class="d">${brl(soma(abertas, (e) => e.total))} no total</div></div>
      <div class="kpi"><div class="l">Atrasadas</div><div class="v" style="${abertas.some(atrasada) ? 'color:var(--danger)' : ''}">${abertas.filter(atrasada).length}</div></div>
      <div class="kpi"><div class="l">Próximos 7 dias</div><div class="v">${abertas.filter((e) => e.entrega >= h && e.entrega <= addDias(h, 7)).length}</div></div>
      <div class="kpi destaque"><div class="l">A receber</div><div class="v">${brl(soma(abertas, falta))}</div><div class="d">${brl(soma(abertas, (e) => e.sinal))} já recebido de sinal</div></div>
    </div>
    <div class="subtabs">
      ${[['calendario', 'Calendário'], ['quadro', 'Quadro'], ['lista', 'Lista'], ['plano', 'Plano de produção']].map(([k, t]) => `<button data-a="${k}" class="${aba === k ? 'on' : ''}">${t}</button>`).join('')}
    </div>
    <div id="en-corpo"></div>`;
  $$('.subtabs button', el).forEach((b) => b.addEventListener('click', () => { aba = b.dataset.a; mem.set('enc.aba', aba); renderEncomendas(el); }));
  $('#en-nova', el).addEventListener('click', () => abrirEncomenda(null, { entrega: aba === 'calendario' ? sel : '' }));
  $('#en-busca', el).addEventListener('input', (e) => { busca = e.target.value; corpo(); });
  corpo();
}
export const novaEncomenda = () => abrirEncomenda(null, { entrega: aba === 'calendario' ? sel : '' });

function corpo() {
  const box = $('#en-corpo', el);
  ({ calendario: tabCalendario, quadro: tabQuadro, lista: tabLista, plano: tabPlano }[aba] || tabCalendario)(box);
}
const filtradas = () => encomendas().filter((e) => !busca || norm(e.cliente + ' ' + resumoItens(e) + ' ' + e.obs).includes(norm(busca)));

/* ---------- Calendário ---------- */
function tabCalendario(box) {
  const h = hojeISO();
  const d0 = dataDe(ref);
  let ini, fim, titulo;
  if (calModo === 'semana') {
    const s = new Date(d0); s.setDate(s.getDate() - s.getDay());
    ini = isoDe(s); fim = addDias(ini, 6);
    titulo = `${dataBR(ini).slice(0, 5)} – ${dataBR(fim)}`;
  } else {
    const p = new Date(d0.getFullYear(), d0.getMonth(), 1);
    const s = new Date(p); s.setDate(1 - p.getDay());
    ini = isoDe(s);
    const u = new Date(d0.getFullYear(), d0.getMonth() + 1, 0);
    const e = new Date(u); e.setDate(u.getDate() + (6 - u.getDay()));
    fim = isoDe(e);
    titulo = `${MESES[d0.getMonth()][0].toUpperCase()}${MESES[d0.getMonth()].slice(1)} de ${d0.getFullYear()}`;
  }
  const encs = filtradas();
  const porDia = new Map();
  encs.forEach((e) => { if (e.entrega) { if (!porDia.has(e.entrega)) porDia.set(e.entrega, []); porDia.get(e.entrega).push(e); } });
  const feiras = new Map();
  S.vendas.forEach((l) => { if (l.data >= ini && l.data <= fim) { const f = feiras.get(l.data) || { fat: 0, local: l.local }; f.fat += l.total; feiras.set(l.data, f); } });
  const mesRef = ref.slice(0, 7);
  const lim = calModo === 'semana' ? 30 : 4;
  let cel = DIAS_SEM.map((d) => `<div class="dow">${d}</div>`).join('');
  for (let d = ini; d <= fim; d = addDias(d, 1)) {
    const lista = (porDia.get(d) || []).sort(ordenarDia);
    const f = feiras.get(d);
    cel += `<div class="dia ${calModo === 'mes' && d.slice(0, 7) !== mesRef ? 'fora' : ''} ${d === h ? 'hoje' : ''} ${d === sel ? 'sel' : ''}" data-dia="${d}">
      <div class="dtop"><span class="nd">${Number(d.slice(8))}</span>${f ? `<span class="feira" data-tip="Vendas em ${esc(f.local)}: ${brl(f.fat)}">● ${esc(f.local)}</span>` : ''}</div>
      ${lista.slice(0, lim).map((e) => chip(e)).join('')}
      ${lista.length > lim ? `<span class="mais">+${lista.length - lim} mais</span>` : ''}
    </div>`;
  }
  const semData = encs.filter((e) => !e.entrega && aberta(e));
  box.innerHTML = `<div class="grid" style="grid-template-columns:minmax(0,1fr) 320px">
    <div>
      <div class="cal-head">
        <button class="btn" id="c-ant" title="Anterior (←)">‹</button><button class="btn" id="c-hoje">Hoje</button><button class="btn" id="c-prox" title="Próximo (→)">›</button>
        <span class="mes">${titulo}</span><span class="grow"></span>
        <div class="seg">${[['mes', 'Mês'], ['semana', 'Semana']].map(([k, t]) => `<button data-m="${k}" class="${calModo === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      </div>
      <div class="cal ${calModo}" id="cal">${cel}</div>
      <p class="muted" style="font-size:12px">Arraste uma encomenda para outro dia para mudar a entrega. Clique duas vezes num dia para criar uma encomenda nele. ● = dia com vendas em feira.</p>
    </div>
    <div class="card" id="c-painel"></div>
  </div>`;
  $('#c-ant', box).onclick = () => { mover(-1); };
  $('#c-prox', box).onclick = () => { mover(1); };
  $('#c-hoje', box).onclick = () => { ref = hojeISO(); sel = ref; corpo(); };
  $$('[data-m]', box).forEach((b) => b.addEventListener('click', () => { calModo = b.dataset.m; mem.set('enc.calModo', calModo); corpo(); }));
  $$('.dia', box).forEach((c) => {
    c.addEventListener('click', (e) => { if (e.target.closest('.chip')) return; sel = c.dataset.dia; $$('.dia', box).forEach((x) => x.classList.toggle('sel', x === c)); painelDia(box, semData); });
    c.addEventListener('dblclick', (e) => { if (!e.target.closest('.chip')) abrirEncomenda(null, { entrega: c.dataset.dia }); });
    c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('alvo'); });
    c.addEventListener('dragleave', () => c.classList.remove('alvo'));
    c.addEventListener('drop', (e) => { e.preventDefault(); c.classList.remove('alvo'); moverPara(e.dataTransfer.getData('text/plain'), { entrega: c.dataset.dia }); });
  });
  ligarChips(box);
  painelDia(box, semData);
}
function mover(n) {
  const d = dataDe(ref);
  if (calModo === 'semana') d.setDate(d.getDate() + 7 * n); else { d.setDate(1); d.setMonth(d.getMonth() + n); }
  ref = isoDe(d); corpo();
}
export function teclaCalendario(k) { if (aba === 'calendario') mover(k === 'ArrowLeft' ? -1 : 1); }

const chip = (e) => {
  const det = detalhesEnc(e.id);
  return `<div class="chip ${stCls(e.status)} ${atrasada(e) ? 'atrasada' : ''}" draggable="true" data-enc="${esc(e.id)}"
    data-tip="${esc(`<b>${esc(e.cliente)}</b> · ${esc(e.status || 'Pendente')}<br>${esc(resumoItens(e))}<br>Total ${brl(e.total)} · falta ${brl(falta(e))}${det.horario ? '<br>🕒 ' + esc(det.horario) : ''}${det.tipo ? ' · ' + esc(det.tipo) : ''}`)}">${det.horario ? `<span class="h">${esc(det.horario)}</span>` : ''}${det.prioridade === 'Alta' ? '❗' : ''}${esc(e.cliente)}</div>`;
};
function ligarChips(box) {
  $$('[data-enc]', box).forEach((c) => {
    c.addEventListener('click', (ev) => { ev.stopPropagation(); abrirEncomenda(c.dataset.enc); });
    c.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', c.dataset.enc); c.classList.add('dragging'); });
    c.addEventListener('dragend', () => c.classList.remove('dragging'));
  });
}
async function moverPara(id, mud) {
  const e = S.encomendas.find((x) => x.id === id);
  if (!e) return;
  if ((mud.entrega && mud.entrega === e.entrega) || (mud.status && mud.status === e.status)) return;
  const novo = { ...e, ...mud };
  const ok = salvarRegistro('encomendas', novo);
  toast(mud.entrega ? `${e.cliente}: entrega para ${dataCurta(mud.entrega)}` : `${e.cliente}: ${mud.status}`);
  if (!(await ok)) toast('Salvo aqui; vai para a planilha na próxima sincronização');
}

function painelDia(box, semData) {
  const p = $('#c-painel', box);
  const lista = filtradas().filter((e) => e.entrega === sel).sort(ordenarDia);
  const prox = filtradas().filter((e) => aberta(e) && e.entrega && e.entrega > sel).sort((a, b) => a.entrega.localeCompare(b.entrega)).slice(0, 5);
  p.innerHTML = `<header><h2 style="text-transform:capitalize">${dataCurta(sel)}</h2><span class="sub">${quando(sel)}</span>
      <div class="acoes"><button class="btn sm" id="c-nova">＋ Nova</button></div></header>
    ${lista.length ? lista.map(cartao).join('') : '<p class="muted">Nenhuma encomenda para este dia.</p>'}
    ${semData.length ? `<h3 style="margin-top:16px">Sem data de entrega</h3>${semData.map(cartao).join('')}` : ''}
    ${prox.length ? `<h3 style="margin-top:16px">Próximas</h3>${prox.map(cartao).join('')}` : ''}`;
  $('#c-nova', p).onclick = () => abrirEncomenda(null, { entrega: sel });
  ligarCartoes(p);
}

const cartao = (e) => {
  const det = detalhesEnc(e.id);
  return `<div class="kcard" draggable="true" data-card="${esc(e.id)}">
    <div class="t"><span class="grow">${det.prioridade === 'Alta' ? '❗ ' : ''}${esc(e.cliente)}</span><span class="tag ${stCls(e.status)}">${esc(e.status || 'Pendente')}</span></div>
    <div class="i">${esc(resumoItens(e))}</div>
    <div class="b"><span class="${atrasada(e) ? 'tag danger' : 'muted'}">📅 ${e.entrega ? esc(quando(e.entrega)) : 'sem data'}${det.horario ? ' · ' + esc(det.horario) : ''}</span>
      ${det.tipo ? `<span class="muted">${det.tipo === 'Entrega' ? '🛵' : '🏠'} ${esc(det.tipo)}</span>` : ''}
      <span class="grow"></span>${falta(e) > 0 && e.status !== 'Cancelada' ? `<span class="tag warn">falta ${brl(falta(e))}</span>` : `<span class="tag ok">${brl(e.total)}</span>`}
      ${e.contato ? `<a class="btn sm ghost" data-wa="${esc(e.id)}" title="WhatsApp">💬</a>` : ''}</div>
  </div>`;
};
function ligarCartoes(box) {
  $$('[data-card]', box).forEach((c) => {
    c.addEventListener('click', (ev) => { if (ev.target.closest('[data-wa]')) return; abrirEncomenda(c.dataset.card); });
    c.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', c.dataset.card); c.classList.add('dragging'); });
    c.addEventListener('dragend', () => c.classList.remove('dragging'));
  });
  $$('[data-wa]', box).forEach((b) => b.addEventListener('click', () => {
    const e = S.encomendas.find((x) => x.id === b.dataset.wa);
    window.open(linkWhats(e.contato, msgPadrao(e)), '_blank');
  }));
}

/* ---------- Quadro por status ---------- */
function tabQuadro(box) {
  const lim = addDias(hojeISO(), -14);
  const encs = filtradas();
  const cols = ['Pendente', 'Em produção', 'Pronta', 'Entregue'];
  box.innerHTML = `<div class="kanban">${cols.map((s) => {
    let lista = encs.filter((e) => (e.status || 'Pendente') === s);
    if (s === 'Entregue') lista = lista.filter((e) => !e.entrega || e.entrega >= lim);
    lista.sort((a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999'));
    return `<div class="kcol" data-st="${s}"><header><span class="tag ${stCls(s)}">${s}</span><span class="muted">${lista.length}</span>
      <span class="tag">${brl(soma(lista, (e) => e.total))}</span></header>${lista.map(cartao).join('') || '<p class="muted" style="font-size:12px">Arraste encomendas para cá.</p>'}</div>`;
  }).join('')}</div>
  <p class="muted" style="font-size:12px">Arraste os cartões entre as colunas para mudar o status. "Entregue" mostra as últimas 2 semanas; canceladas ficam na Lista.</p>`;
  $$('.kcol', box).forEach((c) => {
    c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('alvo'); });
    c.addEventListener('dragleave', () => c.classList.remove('alvo'));
    c.addEventListener('drop', (e) => { e.preventDefault(); c.classList.remove('alvo'); moverPara(e.dataTransfer.getData('text/plain'), { status: c.dataset.st }); });
  });
  ligarCartoes(box);
}

/* ---------- Lista ---------- */
function tabLista(box) {
  let lista = filtradas().filter((e) => ({ abertas: aberta(e), todas: true, entregues: e.status === 'Entregue', canceladas: e.status === 'Cancelada', receber: aberta(e) && falta(e) > 0 }[filtroLista]));
  lista = lista.sort((a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999'));
  box.innerHTML = `<div class="row" style="margin-bottom:12px"><div class="seg" id="l-f">${[['abertas', 'Em aberto'], ['receber', 'A receber'], ['entregues', 'Entregues'], ['canceladas', 'Canceladas'], ['todas', 'Todas']]
      .map(([k, t]) => `<button data-f="${k}" class="${filtroLista === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="tabela-wrap"><table><thead><tr><th>Entrega</th><th>Cliente</th><th>Itens</th><th class="num">Total</th><th class="num">Sinal</th><th class="num">Falta</th><th>Status</th><th></th></tr></thead>
    <tbody>${lista.map((e) => { const det = detalhesEnc(e.id); return `<tr class="clic" data-id="${esc(e.id)}">
      <td>${e.entrega ? `${dataBR(e.entrega)}<span class="sub ${atrasada(e) ? '' : ''}">${atrasada(e) ? '⚠ atrasada · ' : ''}${esc(quando(e.entrega))}${det.horario ? ' · ' + esc(det.horario) : ''}</span>` : '<span class="muted">sem data</span>'}</td>
      <td><b>${esc(e.cliente)}</b><span class="sub">${esc(e.contato || '')}${det.tipo ? ' · ' + esc(det.tipo) : ''}</span></td>
      <td>${esc(resumoItens(e))}${e.obs ? `<span class="sub">${esc(e.obs)}</span>` : ''}</td>
      <td class="num">${brl(e.total)}</td><td class="num">${brl(e.sinal)}</td><td class="num">${falta(e) ? `<b>${brl(falta(e))}</b>` : '—'}</td>
      <td><span class="tag ${stCls(e.status)}">${esc(e.status || 'Pendente')}</span></td>
      <td>${e.contato ? `<a class="btn sm ghost" data-wa="${esc(e.id)}" title="WhatsApp">💬</a>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="vazio">Nenhuma encomenda.</td></tr>'}</tbody>
    ${lista.length ? `<tfoot><tr><td colspan="3">${lista.length} encomenda(s)</td><td class="num">${brl(soma(lista, (e) => e.total))}</td><td class="num">${brl(soma(lista, (e) => e.sinal))}</td><td class="num">${brl(soma(lista, falta))}</td><td colspan="2"></td></tr></tfoot>` : ''}
    </table></div>`;
  $$('#l-f button', box).forEach((b) => b.addEventListener('click', () => { filtroLista = b.dataset.f; tabLista(box); }));
  $$('tr[data-id]', box).forEach((tr) => tr.addEventListener('click', (ev) => { if (!ev.target.closest('[data-wa]')) abrirEncomenda(tr.dataset.id); }));
  $$('[data-wa]', box).forEach((b) => b.addEventListener('click', () => { const e = S.encomendas.find((x) => x.id === b.dataset.wa); window.open(linkWhats(e.contato, msgPadrao(e)), '_blank'); }));
}

/* ---------- Plano de produção ---------- */
export function planoProducao(dias) {
  const lim = addDias(hojeISO(), dias);
  const encs = encomendas().filter((e) => ['Pendente', 'Em produção'].includes(e.status || 'Pendente') && (!e.entrega || e.entrega <= lim));
  const prods = new Map();
  encs.forEach((e) => (e.itens || []).forEach((i) => {
    const k = norm(i.nome);
    if (!prods.has(k)) prods.set(k, { nome: prodPorNome(i.nome)?.nome || i.nome, pedido: 0, encs: [] });
    const x = prods.get(k); x.pedido += Number(i.qtd) || 0; x.encs.push(`${e.cliente} (${i.qtd})`);
  }));
  const produtosL = [...prods.values()].map((x) => {
    const est = estoqueDe(x.nome);
    const disp = Math.max(est ? est.emEstoque : 0, 0);
    return { ...x, estoque: disp, aProduzir: Math.max(x.pedido - disp, 0), semReceita: !receitaDe(x.nome).length, podeFabricar: est ? est.podeFabricar : null };
  }).sort((a, b) => b.aProduzir - a.aProduzir);
  const mats = new Map();
  produtosL.forEach((p) => receitaDe(p.nome).forEach((r) => {
    const k = norm(r.material);
    if (!mats.has(k)) mats.set(k, { nome: r.material, precisa: 0, para: [] });
    const x = mats.get(k); x.precisa += r.fracao * p.aProduzir; if (p.aProduzir) x.para.push(p.nome);
  }));
  const materiais = [...mats.values()].filter((x) => x.precisa > 0).map((x) => {
    const m = matPorNome(x.nome);
    const est = Math.max(m ? m.estoque : 0, 0);
    return { ...x, unidade: m?.unidade || '', estoque: est, falta: Math.max(x.precisa - est, 0) };
  }).sort((a, b) => b.falta - a.falta);
  return { encomendas: encs, produtos: produtosL, materiais };
}

function tabPlano(box) {
  const dias = mem.get('enc.planoDias', 14);
  const p = planoProducao(dias);
  const faltam = p.materiais.filter((m) => m.falta > 0);
  box.innerHTML = `
    <div class="row" style="margin-bottom:12px"><span>Encomendas pendentes ou em produção com entrega até</span>
      <select id="pl-dias">${[3, 7, 14, 30, 60].map((n) => `<option value="${n}" ${n === dias ? 'selected' : ''}>${n} dias</option>`).join('')}</select>
      <span class="muted">(${p.encomendas.length} encomenda(s), atrasadas incluídas)</span></div>
    <div class="grid g2">
      <div class="card"><header><h2>O que produzir</h2><span class="sub">pedido − estoque de produto pronto</span></header>
        ${p.produtos.length ? `<div class="tabela-wrap"><table><thead><tr><th>Produto</th><th class="num">Pedido</th><th class="num">Pronto</th><th class="num">Produzir</th><th class="num">Dá p/ fazer</th><th></th></tr></thead>
        <tbody>${p.produtos.map((x) => `<tr><td><b>${esc(x.nome)}</b>${x.semReceita ? ' <span class="tag warn">sem receita</span>' : ''}<span class="sub">${esc(x.encs.join(', '))}</span></td>
          <td class="num">${numBR(x.pedido)}</td><td class="num">${numBR(x.estoque)}</td><td class="num"><b>${numBR(x.aProduzir)}</b></td>
          <td class="num">${x.podeFabricar === null ? '—' : x.podeFabricar < x.aProduzir ? `<span class="tag danger">${numBR(x.podeFabricar)}</span>` : numBR(x.podeFabricar)}</td>
          <td>${x.aProduzir ? `<button class="btn sm" data-prod="${esc(x.nome)}" data-q="${x.aProduzir}">Produziu</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="vazio">Nenhuma encomenda para produzir neste período.</div>'}</div>
      <div class="card"><header><h2>Matéria-prima necessária</h2><span class="sub">${faltam.length ? `<b style="color:var(--danger)">falta ${faltam.length} item(ns)</b>` : 'tem tudo em estoque'}</span>
        ${faltam.length ? '<div class="acoes"><a class="btn sm" href="#estoque" id="pl-lista">Lista de compras</a></div>' : ''}</header>
        ${p.materiais.length ? `<div class="tabela-wrap"><table><thead><tr><th>Material</th><th class="num">Precisa (un)</th><th class="num">Em estoque</th><th class="num">Falta</th></tr></thead>
        <tbody>${p.materiais.map((m) => `<tr><td>${esc(m.nome)}<span class="sub">${esc(m.para.join(', '))}</span></td><td class="num">${numBR(m.precisa, 2)}</td>
          <td class="num">${numBR(m.estoque, 1)}</td><td class="num">${m.falta > 0 ? `<span class="tag danger">${numBR(m.falta, 2)}</span>` : '<span class="tag ok">ok</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="vazio">Nada a calcular (sem itens com receita).</div>'}</div>
    </div>`;
  $('#pl-dias', box).addEventListener('change', (e) => { mem.set('enc.planoDias', Number(e.target.value)); tabPlano(box); });
  $$('[data-prod]', box).forEach((b) => b.addEventListener('click', () => abrirProducao(b.dataset.prod, b.dataset.q)));
  const pl = $('#pl-lista', box);
  if (pl) pl.addEventListener('click', () => { mem.set('est.aba', 'lista'); mem.set('est.listaDias', dias); });
}

/* ---------- Mensagens de WhatsApp ---------- */
function msgPadrao(e) {
  if (e.status === 'Pronta') return msgs(e).pronta;
  if (falta(e) > 0 && e.status === 'Entregue') return msgs(e).pagamento;
  return msgs(e).confirmar;
}
function msgs(e) {
  const det = detalhesEnc(e.id);
  const itens = (e.itens || []).map((i) => `• ${i.qtd}× ${i.nome}`).join('\n');
  const quandoTxt = e.entrega ? `${dataCurta(e.entrega)}${det.horario ? ' às ' + det.horario : ''}` : 'a combinar';
  return {
    confirmar: `Oi, ${e.cliente}! Confirmando sua encomenda 💜\n${itens}\nTotal: ${brl(e.total)}${e.sinal ? `\nSinal recebido: ${brl(e.sinal)}\nFalta: ${brl(falta(e))}` : ''}\n${det.tipo === 'Entrega' ? 'Entrega' : 'Retirada'}: ${quandoTxt}`,
    pronta: `Oi, ${e.cliente}! Sua encomenda está pronta 💜${falta(e) > 0 ? `\nFalta pagar: ${brl(falta(e))}` : ''}\n${det.tipo === 'Entrega' ? `Entrega: ${quandoTxt}` : 'Quando fica bom para você retirar?'}`,
    lembrete: `Oi, ${e.cliente}! Passando para lembrar da sua encomenda: ${quandoTxt} 💜`,
    pagamento: `Oi, ${e.cliente}! Tudo bem? Ficou faltando ${brl(falta(e))} da sua encomenda. Pode ser por Pix 💜`,
  };
}

/* ---------- Editor ---------- */
export function abrirEncomenda(id, preset = {}) {
  const orig = id ? S.encomendas.find((e) => e.id === id) : null;
  const e = orig ? { ...orig, itens: (orig.itens || []).map((i) => ({ ...i })) }
    : { id: uid(), criada: Date.now(), cliente: '', contato: '', entrega: '', itens: [], total: 0, sinal: 0, status: 'Pendente', obs: '', vendaId: '', ...preset };
  const det0 = orig ? { ...detalhesEnc(orig.id) } : {};
  let totalManual = orig ? Math.abs((orig.total || 0) - somaItens(e.itens)) > 0.009 : false;
  const nomes = produtos().map((p) => p.nome);
  const d = abrirDialogo(`<form id="fe">
    ${cabDialogo(orig ? 'Encomenda: ' + orig.cliente : 'Nova encomenda', orig ? `<span class="tag ${stCls(e.status)}">${esc(e.status)}</span>` : '')}
    <div class="corpo">
      <div class="form">
        <label class="f c2">Cliente<input type="text" id="fe-cli" required value="${esc(e.cliente)}"></label>
        <label class="f">WhatsApp<input type="tel" id="fe-tel" value="${esc(e.contato)}" placeholder="53999999999"></label>
        <label class="f">Status<select id="fe-st">${STATUS_ENC.map((s) => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="f">Data de entrega<input type="date" id="fe-data" value="${esc(e.entrega)}"></label>
        <label class="f">Horário<input type="time" id="fe-hora" value="${esc(det0.horario || '')}"></label>
        <label class="f">Retirada / entrega<select id="fe-tipo"><option value="">—</option>${['Retirada', 'Entrega'].map((t) => `<option ${t === det0.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="f">Prioridade<select id="fe-pri"><option value="">Normal</option><option ${det0.prioridade === 'Alta' ? 'selected' : ''}>Alta</option></select></label>
        <label class="f c4" id="fe-end-w" ${det0.tipo === 'Entrega' ? '' : 'hidden'}>Endereço<input type="text" id="fe-end" value="${esc(det0.endereco || '')}"></label>
      </div>
      <div class="caixa"><h3>Itens</h3>
        <datalist id="fe-prods">${nomes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
        <table class="itens-ed"><thead><tr><th style="width:50%">Produto</th><th class="num">Qtd</th><th class="num">Preço un.</th><th class="num">Subtotal</th><th></th></tr></thead><tbody id="fe-itens"></tbody></table>
        <button type="button" class="btn sm" id="fe-add" style="margin-top:8px">＋ Item</button>
      </div>
      <div class="form">
        <label class="f">Total (R$)<input type="text" inputmode="decimal" id="fe-total" value="${e.total ? num2(e.total) : ''}"></label>
        <label class="f">Sinal recebido (R$)<input type="text" inputmode="decimal" id="fe-sinal" value="${e.sinal ? num2(e.sinal) : ''}"></label>
        <label class="f">Falta receber<input type="text" id="fe-falta" disabled></label>
        <div class="f" style="justify-content:end"><button type="button" class="btn sm" id="fe-auto" ${totalManual ? '' : 'hidden'}>Total = soma dos itens</button></div>
        <label class="f c2">Observação (vai para a planilha e aparece no PDV)<textarea id="fe-obs" rows="2">${esc(e.obs)}</textarea></label>
        <label class="f c2">Anotações internas (só no painel)<textarea id="fe-notas" rows="2">${esc(det0.notas || '')}</textarea></label>
      </div>
      ${orig && orig.vendaId ? `<p class="muted" style="margin:0;font-size:12px">Venda registrada no PDV (ID ${esc(orig.vendaId)}).</p>` : ''}
    </div>
    <footer>
      ${orig ? '<button type="button" class="btn perigo" id="fe-del">Excluir</button>' : ''}
      <div class="row" id="fe-wa"></div>
      <span class="grow"></span>
      <button type="button" class="btn" data-fechar>Cancelar</button>
      <button type="submit" class="btn pri" id="fe-ok">Salvar</button>
    </footer></form>`, { largo: true });

  const desenhar = () => {
    $('#fe-itens', d).innerHTML = e.itens.map((i, k) => `<tr data-k="${k}">
      <td><input type="text" list="fe-prods" data-c="nome" value="${esc(i.nome)}" placeholder="Produto"></td>
      <td><input type="number" min="1" data-c="qtd" value="${i.qtd}" style="text-align:right;width:80px"></td>
      <td><input type="text" inputmode="decimal" data-c="preco" value="${i.preco ? num2(i.preco) : ''}" style="text-align:right;width:100px"></td>
      <td class="num" data-sub>${brl(i.qtd * i.preco)}</td>
      <td><button type="button" class="btn sm ghost" data-rm>✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhum item.</td></tr>';
    $$('#fe-itens tr[data-k]', d).forEach((tr) => {
      const k = Number(tr.dataset.k);
      $$('[data-c]', tr).forEach((inp) => inp.addEventListener('change', () => {
        const c = inp.dataset.c, it = e.itens[k];
        if (c === 'nome') { it.nome = inp.value.trim(); const p = prodPorNome(it.nome); if (p) { it.nome = p.nome; it.preco = precoSugerido(p, it.qtd); } }
        else if (c === 'qtd') { it.qtd = Math.max(1, Number(inp.value) || 1); const p = prodPorNome(it.nome); if (p && p.preco2) it.preco = precoSugerido(p, it.qtd); }
        else it.preco = parseValor(inp.value);
        desenhar();
      }));
      $('[data-rm]', tr).addEventListener('click', () => { e.itens.splice(k, 1); desenhar(); });
    });
    if (!totalManual) $('#fe-total', d).value = e.itens.length ? num2(somaItens(e.itens)) : '';
    contas();
  };
  const contas = () => {
    const t = parseValor($('#fe-total', d).value), s = parseValor($('#fe-sinal', d).value);
    $('#fe-falta', d).value = brl(Math.max(t - s, 0));
    $('#fe-auto', d).hidden = !totalManual || !e.itens.length;
    const tmp = { ...e, cliente: $('#fe-cli', d).value || e.cliente, total: t, sinal: s, status: $('#fe-st', d).value, entrega: $('#fe-data', d).value };
    detTemp = { horario: $('#fe-hora', d).value, tipo: $('#fe-tipo', d).value };
    const tel = $('#fe-tel', d).value;
    const m = msgsCom(tmp);
    $('#fe-wa', d).innerHTML = tel ? [['confirmar', 'Confirmar'], ['pronta', 'Está pronta'], ['lembrete', 'Lembrete'], ['pagamento', 'Cobrar']]
      .map(([k, t2]) => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(linkWhats(tel, m[k]))}" title="${esc(m[k])}">💬 ${t2}</a>`).join('') : '';
  };
  let detTemp = {};
  const msgsCom = (tmp) => { const salvo = S.dados.encDetalhes[tmp.id]; S.dados.encDetalhes[tmp.id] = { ...(salvo || {}), ...detTemp }; const m = msgs(tmp); if (salvo) S.dados.encDetalhes[tmp.id] = salvo; else delete S.dados.encDetalhes[tmp.id]; return m; };
  $('#fe-total', d).addEventListener('input', () => { totalManual = true; contas(); });
  ['#fe-sinal', '#fe-st', '#fe-data', '#fe-cli', '#fe-tel', '#fe-hora'].forEach((s) => $(s, d).addEventListener('input', contas));
  $('#fe-tipo', d).addEventListener('change', () => { $('#fe-end-w', d).hidden = $('#fe-tipo', d).value !== 'Entrega'; contas(); });
  $('#fe-auto', d).addEventListener('click', () => { totalManual = false; desenhar(); });
  $('#fe-add', d).addEventListener('click', () => { e.itens.push({ qtd: 1, nome: '', preco: 0 }); desenhar(); $$('#fe-itens input[data-c=nome]', d).pop().focus(); });
  desenhar();

  const del = $('#fe-del', d);
  if (del) del.addEventListener('click', async () => {
    if (!confirmar(`Excluir a encomenda de ${orig.cliente}? Ela some do PDV também.`)) return;
    fecharDialogo(); await salvarRegistro('encomendas', { ...orig, excluido: true }); toast('Encomenda excluída');
  });
  $('#fe', d).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const novo = { ...e, cliente: $('#fe-cli', d).value.trim(), contato: $('#fe-tel', d).value.trim(), entrega: $('#fe-data', d).value,
      status: $('#fe-st', d).value, total: parseValor($('#fe-total', d).value), sinal: parseValor($('#fe-sinal', d).value), obs: $('#fe-obs', d).value.trim(),
      itens: e.itens.filter((i) => i.nome).map((i) => ({ qtd: Number(i.qtd) || 1, nome: i.nome, preco: Number(i.preco) || 0 })) };
    const det = { horario: $('#fe-hora', d).value, tipo: $('#fe-tipo', d).value, endereco: $('#fe-tipo', d).value === 'Entrega' ? $('#fe-end', d).value.trim() : '',
      prioridade: $('#fe-pri', d).value, notas: $('#fe-notas', d).value.trim() };
    const detMudou = ['horario', 'tipo', 'endereco', 'prioridade', 'notas'].some((k) => (det[k] || '') !== (det0[k] || ''));
    const btn = $('#fe-ok', d); btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const ok = await salvarRegistro('encomendas', novo);
      if (detMudou) {
        S.dados.encDetalhes[novo.id] = { ...det }; // mostra já, mesmo antes da resposta
        await escrever('encDetalhes', { detalhes: { id: novo.id, ...det } });
      }
      fecharDialogo();
      toast(ok ? 'Encomenda salva' : 'Encomenda salva aqui; vai para a planilha na próxima sincronização', ok ? 'ok' : '');
    } catch (err) { toast(err.message, 'erro'); btn.disabled = false; btn.textContent = 'Salvar'; }
  });
}
const somaItens = (itens) => Math.round(itens.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.preco) || 0), 0) * 100) / 100;
/* preço unitário médio considerando o desconto de 2+ unidades do produto */
function precoSugerido(p, qtd) {
  if (!p.preco2 || qtd < 2) return p.preco || 0;
  const tot = p.modo2 === 'todas' ? qtd * p.preco2 : p.preco + (qtd - 1) * p.preco2;
  return Math.round((tot / qtd) * 100) / 100;
}

/* ---------- Clique direito ---------- */
const ICONE_ST = { 'Pendente': '⏳', 'Em produção': '🛠️', 'Pronta': '📦', 'Entregue': '✅', 'Cancelada': '🚫' };
aoMenu((alvo) => {
  if (!alvo.closest('#view-encomendas')) return null;
  const grupos = [];
  const id = alvo.closest('[data-enc]')?.dataset.enc || alvo.closest('[data-card]')?.dataset.card || alvo.closest('tr[data-id]')?.dataset.id;
  const e = id && S.encomendas.find((x) => x.id === id);
  if (e) {
    const h = hojeISO(), am = addDias(h, 1);
    grupos.push({ titulo: `Encomenda · ${e.cliente}`, itens: [
      { icone: '📝', rotulo: 'Abrir / editar', acao: () => abrirEncomenda(e.id) },
      ...(e.entrega !== h ? [{ icone: '📅', rotulo: 'Entregar hoje', acao: () => moverPara(e.id, { entrega: h }) }] : []),
      ...(e.entrega !== am ? [{ icone: '📅', rotulo: 'Entregar amanhã', acao: () => moverPara(e.id, { entrega: am }) }] : []),
    ] });
    grupos.push({ titulo: 'Mudar status', itens: STATUS_ENC.filter((s) => s !== (e.status || 'Pendente'))
      .map((s) => ({ icone: ICONE_ST[s], rotulo: s, acao: () => moverPara(e.id, { status: s }) })) });
    if (e.contato) {
      const m = msgs(e);
      grupos.push({ titulo: 'WhatsApp', itens: [['confirmar', 'Confirmar pedido'], ['pronta', 'Avisar que está pronta'], ['lembrete', 'Lembrete da entrega'], ['pagamento', `Cobrar ${brl(falta(e))}`]]
        .filter(([k]) => k !== 'pagamento' || falta(e) > 0).map(([k, t]) => ({ icone: '💬', rotulo: t, acao: () => window.open(linkWhats(e.contato, m[k]), '_blank') })) });
    }
    grupos.push({ itens: [{ icone: '🗑️', rotulo: 'Excluir encomenda', perigo: true, acao: async () => {
      if (!confirmar(`Excluir a encomenda de ${e.cliente}? Ela some do PDV também.`)) return;
      await salvarRegistro('encomendas', { ...e, excluido: true }); toast('Encomenda excluída');
    } }] });
    return grupos;
  }
  const dia = alvo.closest('.dia[data-dia]')?.dataset.dia;
  if (dia) grupos.push({ titulo: dataCurta(dia), itens: [{ icone: '＋', rotulo: 'Nova encomenda neste dia', acao: () => abrirEncomenda(null, { entrega: dia }) }] });
  const itens = [{ icone: '＋', rotulo: 'Nova encomenda', tecla: 'N', acao: () => novaEncomenda() }];
  if (aba === 'calendario') itens.push({ icone: '‹', rotulo: calModo === 'mes' ? 'Mês anterior' : 'Semana anterior', tecla: '←', acao: () => mover(-1) },
    { icone: '›', rotulo: calModo === 'mes' ? 'Próximo mês' : 'Próxima semana', tecla: '→', acao: () => mover(1) },
    { icone: '◎', rotulo: 'Voltar para hoje', acao: () => { ref = hojeISO(); sel = ref; corpo(); } });
  grupos.push({ titulo: 'Encomendas', itens });
  return grupos;
});
