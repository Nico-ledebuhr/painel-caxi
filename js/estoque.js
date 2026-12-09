/* Aba Matéria-prima e estoque: materiais, estoque de produtos, compras (Entradas MP), produção, lista de compras */
import { S, produtos, matPorNome, prodPorNome, receitaDe, escrever, naBase } from './store.js';
import { planoProducao } from './encomendas.js';
import { abrirProduto } from './produtos.js';
import { aoMenu } from './menu.js';
import { $, $$, esc, brl, numBR, num2, parseValor, norm, toast, abrirDialogo, fecharDialogo, cabDialogo, confirmar, hojeISO, dataBR,
  thOrd, ordem, ligarOrdenacao, aplicarOrdem, local as mem, soma } from './util.js';

let aba = mem.get('est.aba', 'materiais');
let busca = '';
let el;

const tagStatus = (s) => {
  if (!s) return '<span class="muted">—</span>';
  const c = /Negativo|Zerado/.test(s) ? 'danger' : /Baixo/.test(s) ? 'warn' : 'ok';
  return `<span class="tag ${c}">${esc(s.replace(/^\S+\s/, ''))}</span>`;
};
const usadoEm = (nome) => [...new Set(S.dados.receitas.filter((r) => norm(r.material) === norm(nome)).map((r) => r.produto))];

export function renderEstoque(raiz) {
  el = raiz;
  const d = S.dados;
  const valorMP = soma(d.materiais, (m) => Math.max(m.valor, 0));
  const valorProd = soma(d.produtosEstoque, (p) => Math.max(p.valor, 0));
  const alertas = d.materiais.filter((m) => /Baixo|Negativo/.test(m.status) || (/Zerado/.test(m.status) && usadoEm(m.nome).length)).length;
  const mesAtual = hojeISO().slice(0, 7);
  const gastoMes = soma(d.entradas.filter((e) => e.data.slice(0, 7) === mesAtual), (e) => e.valor);
  const abas = [['materiais', 'Matérias-primas', d.materiais.length], ['produtos', 'Estoque de produtos', d.produtosEstoque.length],
    ['compras', 'Compras', d.entradas.length], ['producao', 'Produção', d.producao.length], ['lista', 'Lista de compras', '']];
  el.innerHTML = `
    <div class="head">
      <div><h1>Matéria-prima e estoque</h1><p>Abas Materiais, Estoque, Entradas MP e Produção da planilha.</p></div>
      <div class="grow"></div>
      <input type="search" class="busca" id="e-busca" placeholder="Buscar… ( / )" value="${esc(busca)}">
      <button class="btn" id="e-prod">＋ Registrar produção</button>
      <button class="btn" id="e-compra">＋ Registrar compra</button>
      <button class="btn pri" id="e-novo">＋ Nova matéria-prima</button>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="l">Parado em matéria-prima</div><div class="v">${brl(valorMP)}</div></div>
      <div class="kpi"><div class="l">Parado em produtos prontos</div><div class="v">${brl(valorProd)}</div><div class="d">a preço de custo</div></div>
      <div class="kpi"><div class="l">Compras neste mês</div><div class="v">${brl(gastoMes)}</div></div>
      <div class="kpi"><div class="l">Matérias-primas com alerta</div><div class="v">${alertas}</div><div class="d">baixo, zerado ou negativo</div></div>
    </div>
    <div class="subtabs">${abas.map(([k, t, n]) => `<button data-a="${k}" class="${aba === k ? 'on' : ''}">${t}${n !== '' ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>
    <div id="e-corpo"></div>`;
  $$('.subtabs button', el).forEach((b) => b.addEventListener('click', () => { aba = b.dataset.a; mem.set('est.aba', aba); renderEstoque(el); }));
  $('#e-busca', el).addEventListener('input', (e) => { busca = e.target.value; corpo(); });
  $('#e-novo', el).addEventListener('click', () => abrirMaterial());
  $('#e-compra', el).addEventListener('click', () => abrirCompra());
  $('#e-prod', el).addEventListener('click', () => abrirProducao());
  corpo();
}

function corpo() {
  const box = $('#e-corpo', el);
  ({ materiais: tabMateriais, produtos: tabProdutos, compras: tabCompras, producao: tabProducao, lista: tabLista }[aba] || tabMateriais)(box);
}
const filtra = (lista, f) => lista.filter((x) => !busca || norm(f(x)).includes(norm(busca)));

function tabMateriais(box) {
  ordem('mat', 'nome', true);
  const lista = aplicarOrdem(filtra(S.dados.materiais, (m) => m.nome), 'mat', { nome: (m) => m.nome, cu: (m) => m.custoUnit, ct: (m) => m.custoTotal,
    est: (m) => m.estoque, pac: (m) => m.estoque / (m.qtdPacote || 1), min: (m) => m.minimo ?? -1, st: (m) => m.status, valor: (m) => m.valor, uso: (m) => usadoEm(m.nome).length });
  box.innerHTML = `<div class="tabela-wrap"><table>
    <thead><tr>${thOrd('mat', 'nome', 'Material')}<th>Unidade de compra</th>${thOrd('mat', 'ct', 'Custo do pacote', 'num')}${thOrd('mat', 'cu', 'Custo por unidade', 'num')}
      ${thOrd('mat', 'est', 'Estoque (un)', 'num')}${thOrd('mat', 'pac', 'Pacotes', 'num')}${thOrd('mat', 'min', 'Mínimo', 'num')}${thOrd('mat', 'st', 'Status')}
      ${thOrd('mat', 'valor', 'Valor', 'num')}${thOrd('mat', 'uso', 'Usado em', 'num')}<th></th></tr></thead>
    <tbody>${lista.map((m) => {
      const uso = usadoEm(m.nome);
      return `<tr class="clic" data-n="${esc(m.nome)}">
        <td><b>${esc(m.nome)}</b>${m.link ? ` <a href="${esc(m.link)}" target="_blank" rel="noopener" title="Abrir link de compra" data-link>🔗</a>` : ''}</td>
        <td>${esc(m.unidade)}<span class="sub">${numBR(m.qtdPacote)} un por pacote</span></td>
        <td class="num">${m.custoTotal ? brl(m.custoTotal) : '<span class="tag warn">sem custo</span>'}</td><td class="num">${brl(m.custoUnit)}</td>
        <td class="num">${numBR(m.estoque, 1)}</td><td class="num">${numBR(m.estoque / (m.qtdPacote || 1), 1)}</td>
        <td class="num">${m.minimo === null ? '<span class="muted">—</span>' : numBR(m.minimo)}</td><td>${tagStatus(m.status)}</td>
        <td class="num">${brl(m.valor)}</td>
        <td class="num" ${uso.length ? `data-tip="${esc(uso.join('<br>'))}"` : ''}>${uso.length ? uso.length + ' produto(s)' : '<span class="muted">—</span>'}</td>
        <td><button class="btn sm" data-compra="${esc(m.nome)}">Comprou</button></td></tr>`;
    }).join('') || '<tr><td colspan="11" class="vazio">Nenhuma matéria-prima.</td></tr>'}</tbody></table></div>`;
  $$('tr[data-n]', box).forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('[data-compra],[data-link]')) return; abrirMaterial(tr.dataset.n); }));
  $$('[data-compra]', box).forEach((b) => b.addEventListener('click', () => abrirCompra(b.dataset.compra)));
  ligarOrdenacao(box, corpo);
}

function tabProdutos(box) {
  ordem('pe', 'nome', true);
  const lista = aplicarOrdem(filtra(S.dados.produtosEstoque, (p) => p.nome), 'pe', { nome: (p) => p.nome, prod: (p) => p.produzido, vend: (p) => p.vendido,
    em: (p) => p.emEstoque, pode: (p) => p.podeFabricar ?? -1, custo: (p) => p.custo, valor: (p) => p.valor, aj: (p) => p.ajuste });
  box.innerHTML = `<div class="tabela-wrap"><table>
    <thead><tr>${thOrd('pe', 'nome', 'Produto')}${thOrd('pe', 'prod', 'Produzido', 'num')}${thOrd('pe', 'vend', 'Vendido', 'num')}${thOrd('pe', 'aj', 'Ajuste', 'num')}
      ${thOrd('pe', 'em', 'Em estoque', 'num')}${thOrd('pe', 'pode', 'Pode fabricar', 'num')}<th>Gargalo</th>${thOrd('pe', 'custo', 'Custo un.', 'num')}${thOrd('pe', 'valor', 'Valor', 'num')}<th></th></tr></thead>
    <tbody>${lista.map((p) => `<tr>
      <td><b>${esc(p.nome)}</b></td><td class="num">${numBR(p.produzido)}</td><td class="num">${numBR(p.vendido)}</td>
      <td class="num">${p.ajuste ? numBR(p.ajuste) : '<span class="muted">—</span>'}</td>
      <td class="num">${p.emEstoque < 0 ? `<span class="tag danger" data-tip="Vendeu mais do que foi registrado como produzido. Registre a produção ou um ajuste de estoque inicial.">${numBR(p.emEstoque)}</span>` : numBR(p.emEstoque)}</td>
      <td class="num">${p.podeFabricar === null ? '<span class="muted">sem receita</span>' : numBR(p.podeFabricar)}</td><td>${esc(p.gargalo)}</td>
      <td class="num">${brl(p.custo)}</td><td class="num">${brl(p.valor)}</td>
      <td><button class="btn sm" data-prod="${esc(p.nome)}">Produziu</button></td></tr>`).join('') || '<tr><td colspan="10" class="vazio">Nada aqui.</td></tr>'}</tbody></table></div>
    <p class="muted" style="font-size:12px">Em estoque = produzido − vendido + ajuste. Estoque negativo quer dizer que falta registrar produção (ou o estoque inicial, pelo ajuste no cadastro do produto).</p>`;
  $$('[data-prod]', box).forEach((b) => b.addEventListener('click', () => abrirProducao(b.dataset.prod)));
  ligarOrdenacao(box, corpo);
}

function tabCompras(box) {
  const lista = filtra(S.dados.entradas, (e) => e.material + ' ' + e.obs).slice().sort((a, b) => b.data.localeCompare(a.data) || b.linha - a.linha);
  const porMes = new Map();
  S.dados.entradas.forEach((e) => porMes.set(e.data.slice(0, 7), (porMes.get(e.data.slice(0, 7)) || 0) + e.valor));
  box.innerHTML = `<div class="grid g-21"><div class="tabela-wrap"><table>
    <thead><tr><th>Data</th><th>Material</th><th class="num">Pacotes</th><th class="num">Avulsas</th><th class="num">Total (un)</th><th class="num">Valor pago</th><th class="num">Por unidade</th><th>Obs.</th><th></th></tr></thead>
    <tbody>${lista.map((e) => `<tr><td>${dataBR(e.data)}</td><td>${esc(e.material)}</td><td class="num">${numBR(e.pacotes)}</td><td class="num">${e.avulsas ? numBR(e.avulsas) : ''}</td>
      <td class="num">${numBR(e.unidades)}</td><td class="num">${e.valor ? brl(e.valor) : ''}</td><td class="num">${e.valor && e.unidades ? brl(e.valor / e.unidades) : ''}</td>
      <td>${esc(e.obs)}</td><td><button class="btn sm ghost" data-del="${e.linha}" data-nome="${esc(e.material)}" title="Apagar">✕</button></td></tr>`).join('') || '<tr><td colspan="9" class="vazio">Nenhuma compra registrada.</td></tr>'}</tbody></table></div>
    <div class="card"><header><h2>Gasto por mês</h2></header>${[...porMes.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12)
      .map(([m, v]) => `<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>${m.slice(5)}/${m.slice(0, 4)}</span><b>${brl(v)}</b></div>`).join('') || '<div class="vazio">—</div>'}</div></div>`;
  ligarExcluir(box, 'entradas');
}

function tabProducao(box) {
  const lista = filtra(S.dados.producao, (p) => p.produto + ' ' + p.obs).slice().sort((a, b) => b.data.localeCompare(a.data) || b.linha - a.linha);
  box.innerHTML = `<div class="tabela-wrap"><table>
    <thead><tr><th>Data</th><th>Produto</th><th class="num">Quantidade</th><th>Observação</th><th></th></tr></thead>
    <tbody>${lista.map((p) => `<tr><td>${dataBR(p.data)}</td><td>${esc(p.produto)}</td><td class="num">${numBR(p.qtd)}</td><td>${esc(p.obs)}</td>
      <td><button class="btn sm ghost" data-del="${p.linha}" data-nome="${esc(p.produto)}" title="Apagar">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="vazio">Nenhuma produção registrada.</td></tr>'}</tbody></table></div>
    <p class="muted" style="font-size:12px">Cada produção registrada desconta a matéria-prima pela receita (aba Estoque da planilha).</p>`;
  ligarExcluir(box, 'producao');
}

function ligarExcluir(box, abaPl) {
  $$('[data-del]', box).forEach((b) => b.addEventListener('click', async () => {
    if (!confirmar(`Apagar este registro de ${abaPl === 'producao' ? 'produção' : 'compra'} (${b.dataset.nome}) da planilha?`)) return;
    b.disabled = true;
    try { await escrever('excluirLinha', { aba: abaPl, linha: Number(b.dataset.del), nome: b.dataset.nome }); toast('Registro apagado', 'ok'); }
    catch (e) { toast(e.message, 'erro'); b.disabled = false; }
  }));
}

/* Lista de compras: abaixo do mínimo + o que falta para as encomendas em aberto */
function tabLista(box) {
  const dias = mem.get('est.listaDias', 14);
  const plano = planoProducao(dias);
  const itens = new Map();
  S.dados.materiais.forEach((m) => {
    const faltaMin = m.minimo !== null ? Math.max(m.minimo - m.estoque, 0) : 0;
    const faltaEnc = (plano.materiais.find((x) => norm(x.nome) === norm(m.nome)) || {}).falta || 0;
    const zerado = m.estoque <= 0 && usadoEm(m.nome).length > 0;
    const falta = Math.max(faltaMin, faltaEnc, zerado ? 0 : 0);
    if (falta > 0 || zerado) itens.set(m.nome, { m, faltaMin, faltaEnc, zerado, falta });
  });
  const lista = [...itens.values()].map((x) => {
    const pac = x.falta > 0 ? Math.ceil(x.falta / (x.m.qtdPacote || 1)) : 1;
    return { ...x, pac, custo: pac * (x.m.custoTotal || 0), motivo: [x.faltaEnc > 0 ? `encomendas (${numBR(x.faltaEnc, 1)} un)` : '', x.faltaMin > 0 ? `mínimo (${numBR(x.faltaMin, 1)} un)` : '', x.zerado && !x.falta ? 'sem estoque (usado em receitas)' : ''].filter(Boolean).join(' + ') };
  }).sort((a, b) => (b.faltaEnc > 0) - (a.faltaEnc > 0) || a.m.nome.localeCompare(b.m.nome));
  const total = soma(lista, (x) => x.custo);
  box.innerHTML = `
    <div class="row" style="margin-bottom:12px"><span>Considerar encomendas dos próximos</span>
      <select id="l-dias">${[7, 14, 30, 60].map((n) => `<option value="${n}" ${n === dias ? 'selected' : ''}>${n} dias</option>`).join('')}</select>
      <span class="grow"></span><button class="btn" id="l-copiar">Copiar lista</button></div>
    <div class="tabela-wrap"><table><thead><tr><th>Material</th><th>Motivo</th><th class="num">Estoque (un)</th><th class="num">Falta (un)</th><th class="num">Comprar</th><th class="num">Custo estimado</th><th></th></tr></thead>
    <tbody>${lista.map((x) => `<tr><td><b>${esc(x.m.nome)}</b>${x.m.link ? ` <a href="${esc(x.m.link)}" target="_blank" rel="noopener">🔗</a>` : ''}</td><td>${esc(x.motivo)}</td>
      <td class="num">${numBR(x.m.estoque, 1)}</td><td class="num">${x.falta ? numBR(x.falta, 1) : '—'}</td><td class="num">${x.pac}× ${esc(x.m.unidade)}</td>
      <td class="num">${x.m.custoTotal ? brl(x.custo) : '<span class="muted">sem custo</span>'}</td><td><button class="btn sm" data-compra="${esc(x.m.nome)}">Comprou</button></td></tr>`).join('')
      || '<tr><td colspan="7" class="vazio">Nada para comprar agora 🎉</td></tr>'}</tbody>
    ${lista.length ? `<tfoot><tr><td colspan="5">Total estimado</td><td class="num">${brl(total)}</td><td></td></tr></tfoot>` : ''}</table></div>
    <p class="muted" style="font-size:12px">Entra na lista: o que está abaixo do mínimo, o que falta para produzir as encomendas em aberto e o que está zerado mas é usado em alguma receita. Defina o mínimo no cadastro da matéria-prima.</p>`;
  $('#l-dias', box).addEventListener('change', (e) => { mem.set('est.listaDias', Number(e.target.value)); tabLista(box); });
  $$('[data-compra]', box).forEach((b) => b.addEventListener('click', () => abrirCompra(b.dataset.compra)));
  $('#l-copiar', box).addEventListener('click', () => {
    const txt = '🛒 Lista de compras\n' + lista.map((x) => `• ${x.pac}× ${x.m.nome} (${x.m.unidade})${x.m.custoTotal ? ' ~ ' + brl(x.custo) : ''}`).join('\n') + `\nTotal ~ ${brl(total)}`;
    navigator.clipboard.writeText(txt).then(() => toast('Lista copiada', 'ok'), () => toast('Não consegui copiar', 'erro'));
  });
}

/* ---------- Diálogos ---------- */
/* aoSalvar(nome): chamado depois de salvar (ex.: o editor de receita escolhe a matéria-prima nova) */
export function abrirMaterial(nome, { aoSalvar, nomeInicial = '' } = {}) {
  const m = nome ? matPorNome(nome) : null;
  const uso = m ? usadoEm(m.nome) : [];
  const d = abrirDialogo(`<form id="fm">${cabDialogo(m ? 'Matéria-prima: ' + m.nome : 'Nova matéria-prima')}
    <div class="corpo">
      <div class="form">
        <label class="f c4">Nome<input type="text" id="fm-nome" required value="${esc(m?.nome || nomeInicial)}"></label>
        <label class="f c2">Unidade de compra<input type="text" id="fm-un" placeholder="Ex.: Pct c/ 50, Rolo 100m, Peça" value="${esc(m?.unidade || '')}"></label>
        <label class="f">Qtd por pacote<input type="number" id="fm-qtd" min="1" step="any" value="${m?.qtdPacote || 1}"></label>
        <label class="f">Custo do pacote (R$)<input type="text" inputmode="decimal" id="fm-custo" value="${m?.custoTotal ? num2(m.custoTotal) : ''}"></label>
        <label class="f c3">Link de compra<input type="url" id="fm-link" placeholder="https://…" value="${esc(m?.link || '')}"></label>
        <label class="f">Mínimo (un)<input type="number" id="fm-min" min="0" step="any" value="${m && m.minimo !== null ? m.minimo : ''}" placeholder="opcional"></label>
      </div>
      <div class="resumo-custo">
        <div><div class="l">Custo por unidade</div><div class="v" id="fm-cu">—</div></div>
        <div><div class="l">Em estoque</div><div class="v">${m ? numBR(m.estoque, 1) + ' un' : '—'}</div></div>
        <div><div class="l">Valor em estoque</div><div class="v">${m ? brl(m.valor) : '—'}</div></div>
        <div><div class="l">Usado em</div><div class="v">${uso.length}</div><small class="muted">${esc(uso.slice(0, 4).join(', '))}${uso.length > 4 ? '…' : ''}</small></div>
      </div>
      ${m ? '' : '<p class="muted" style="margin:0;font-size:12px">A matéria-prima entra nas abas Materiais, Base de produtos (coluna nova na grade) e Estoque, na mesma posição, como o menu PDV → Incluir materiais novos faz.</p>'}
    </div>
    <footer><span class="grow"></span><button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn pri" id="fm-ok">Salvar</button></footer></form>`);
  const cu = () => { const c = parseValor($('#fm-custo', d).value), q = Number($('#fm-qtd', d).value) || 1; $('#fm-cu', d).textContent = c ? brl(c / q) : '—'; };
  ['#fm-custo', '#fm-qtd'].forEach((s) => $(s, d).addEventListener('input', cu)); cu();
  $('#fm', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const nomeN = $('#fm-nome', d).value.trim();
    if (S.dados.materiais.some((x) => norm(x.nome) === norm(nomeN) && (!m || norm(m.nome) !== norm(nomeN)))) { toast('Já existe uma matéria-prima com esse nome.', 'erro'); return; }
    if (m && m.nome !== nomeN && !confirmar(`Renomear "${m.nome}" para "${nomeN}"? As receitas e compras são atualizadas junto.`)) return;
    const btn = $('#fm-ok', d); btn.disabled = true; btn.textContent = 'Salvando na planilha…';
    const min = $('#fm-min', d).value;
    try {
      await escrever('salvarMaterial', { material: { nomeOriginal: m?.nome || '', nome: nomeN, unidade: $('#fm-un', d).value.trim(),
        custoTotal: parseValor($('#fm-custo', d).value), qtdPacote: Number($('#fm-qtd', d).value) || 1, link: $('#fm-link', d).value.trim() === (m?.link || '') ? undefined : $('#fm-link', d).value.trim(), // só mexe no 🔗 se mudou
        minimo: min === '' ? null : Number(min) } });
      d.close(); toast(m ? 'Matéria-prima atualizada' : 'Matéria-prima incluída na planilha', 'ok');
      if (aoSalvar) aoSalvar(nomeN);
    } catch (err) { toast(err.message, 'erro'); btn.disabled = false; btn.textContent = 'Salvar'; }
  });
}

export function abrirCompra(material) {
  const mats = S.dados.materiais.map((m) => m.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const d = abrirDialogo(`<form id="fe">${cabDialogo('Registrar compra de matéria-prima')}
    <div class="corpo"><div class="form">
      <label class="f c3">Material<select id="fe-mat" required><option value="">— escolha —</option>${mats.map((n) => `<option ${n === material ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label class="f">Data<input type="date" id="fe-data" value="${hojeISO()}"></label>
      <label class="f">Pacotes<input type="number" id="fe-pac" min="0" step="any" value="1"></label>
      <label class="f">Unidades avulsas<input type="number" id="fe-av" min="0" step="any" placeholder="0"></label>
      <label class="f">Valor pago (R$)<input type="text" inputmode="decimal" id="fe-val"></label>
      <label class="f">Total<input type="text" id="fe-tot" disabled></label>
      <label class="f c4">Observação<input type="text" id="fe-obs" placeholder="Loja, frete, etc."></label>
      <label class="check c4"><input type="checkbox" id="fe-custo"> Atualizar o custo do pacote na aba Materiais com este preço</label>
    </div><div class="muted" id="fe-info" style="font-size:12px"></div></div>
    <footer><span class="grow"></span><button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn pri" id="fe-ok">Registrar</button></footer></form>`);
  const info = () => {
    const m = matPorNome($('#fe-mat', d).value);
    const pac = Number($('#fe-pac', d).value) || 0, av = Number($('#fe-av', d).value) || 0, v = parseValor($('#fe-val', d).value);
    const un = pac * (m?.qtdPacote || 1) + av;
    $('#fe-tot', d).value = m ? `${numBR(un)} un` : '';
    $('#fe-info', d).innerHTML = m ? `Custo atual: ${brl(m.custoTotal)} por ${esc(m.unidade)} (${brl(m.custoUnit)}/un). Estoque: ${numBR(m.estoque, 1)} → <b>${numBR(m.estoque + un, 1)}</b> un.`
      + (v && pac && Math.abs(v / pac - m.custoTotal) > 0.009 ? ` <b>Preço por pacote desta compra: ${brl(v / pac)}.</b>` : '') : '';
  };
  ['#fe-mat', '#fe-pac', '#fe-av', '#fe-val'].forEach((s) => $(s, d).addEventListener('input', info)); info();
  $('#fe', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#fe-ok', d); btn.disabled = true; btn.textContent = 'Registrando…';
    try {
      await escrever('entradaMP', { entrada: { material: $('#fe-mat', d).value, data: $('#fe-data', d).value, pacotes: Number($('#fe-pac', d).value) || 0,
        avulsas: Number($('#fe-av', d).value) || 0, valor: parseValor($('#fe-val', d).value), obs: $('#fe-obs', d).value.trim(), atualizarCusto: $('#fe-custo', d).checked } });
      fecharDialogo(); toast('Compra registrada em Entradas MP', 'ok');
    } catch (err) { toast(err.message, 'erro'); btn.disabled = false; btn.textContent = 'Registrar'; }
  });
}

export function abrirProducao(produto, qtd = '') {
  const nomes = produtos().filter((p) => naBase(p.nome)).map((p) => p.nome);
  const d = abrirDialogo(`<form id="fpr">${cabDialogo('Registrar produção')}
    <div class="corpo"><div class="form">
      <label class="f c2">Produto<select id="fpr-p" required><option value="">— escolha —</option>${nomes.map((n) => `<option ${norm(n) === norm(produto) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label class="f">Quantidade<input type="number" id="fpr-q" min="1" step="1" required value="${qtd}"></label>
      <label class="f">Data<input type="date" id="fpr-d" value="${hojeISO()}"></label>
      <label class="f c4">Observação<input type="text" id="fpr-o" placeholder="Ex.: para a encomenda da Marina"></label>
    </div><div id="fpr-cons"></div></div>
    <footer><span class="grow"></span><button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn pri" id="fpr-ok">Registrar</button></footer></form>`);
  const cons = () => {
    const p = $('#fpr-p', d).value, q = Number($('#fpr-q', d).value) || 0;
    const rec = receitaDe(p);
    if (!p) { $('#fpr-cons', d).innerHTML = ''; return; }
    if (!rec.length) { $('#fpr-cons', d).innerHTML = '<div class="alerta warn"><div>Este produto não tem receita: a produção não vai descontar matéria-prima.</div></div>'; return; }
    $('#fpr-cons', d).innerHTML = `<div class="caixa"><h3>Matéria-prima que sai do estoque</h3><table><thead><tr><th>Material</th><th class="num">Usa</th><th class="num">Em estoque</th><th class="num">Depois</th></tr></thead><tbody>${rec.map((r) => {
      const m = matPorNome(r.material), usa = r.fracao * q, dep = (m?.estoque || 0) - usa;
      return `<tr><td>${esc(r.material)}</td><td class="num">${numBR(usa, 2)}</td><td class="num">${numBR(m?.estoque || 0, 1)}</td><td class="num">${dep < 0 ? `<span class="tag danger">${numBR(dep, 1)}</span>` : numBR(dep, 1)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  };
  ['#fpr-p', '#fpr-q'].forEach((s) => $(s, d).addEventListener('input', cons)); cons();
  $('#fpr', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#fpr-ok', d); btn.disabled = true; btn.textContent = 'Registrando…';
    try {
      await escrever('producao', { producao: { produto: $('#fpr-p', d).value, qtd: Number($('#fpr-q', d).value), data: $('#fpr-d', d).value, obs: $('#fpr-o', d).value.trim() } });
      fecharDialogo(); toast('Produção registrada', 'ok');
    } catch (err) { toast(err.message, 'erro'); btn.disabled = false; btn.textContent = 'Registrar'; }
  });
}

/* ---------- Clique direito ---------- */
aoMenu((alvo) => {
  if (!alvo.closest('#view-estoque')) return null;
  const grupos = [];
  const tr = alvo.closest('tr');
  const nomeMat = tr?.dataset.n || tr?.querySelector('[data-compra]')?.dataset.compra;
  const nomeProd = tr?.querySelector('[data-prod]')?.dataset.prod;
  const del = tr?.querySelector('[data-del]');
  if (nomeMat) {
    const m = matPorNome(nomeMat);
    grupos.push({ titulo: `Matéria-prima · ${nomeMat}`, itens: [
      { icone: '📝', rotulo: 'Editar matéria-prima', acao: () => abrirMaterial(nomeMat) },
      { icone: '🛒', rotulo: 'Registrar compra', acao: () => abrirCompra(nomeMat) },
      ...(m && m.link ? [{ icone: '🔗', rotulo: 'Abrir link de compra', acao: () => window.open(m.link, '_blank', 'noopener') }] : []),
    ] });
  } else if (nomeProd) {
    const p = prodPorNome(nomeProd);
    grupos.push({ titulo: `Produto · ${nomeProd}`, itens: [
      { icone: '🏭', rotulo: 'Registrar produção', acao: () => abrirProducao(nomeProd) },
      { icone: '📝', rotulo: 'Abrir cadastro do produto', desativado: !p, acao: () => abrirProduto(p.id) },
    ] });
  } else if (del) {
    grupos.push({ titulo: del.dataset.nome, itens: [{ icone: '🗑️', rotulo: 'Apagar este registro', perigo: true, acao: () => del.click() }] });
  }
  grupos.push({ titulo: 'Estoque', itens: [
    { icone: '＋', rotulo: 'Nova matéria-prima', acao: () => abrirMaterial() },
    { icone: '🛒', rotulo: 'Registrar compra', acao: () => abrirCompra() },
    { icone: '🏭', rotulo: 'Registrar produção', acao: () => abrirProducao() },
  ] });
  return grupos;
});
