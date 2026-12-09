/* Aba Produtos: produtos (preço, receita, custo, margem) e combos */
import { abrirMaterial, abrirProducao } from './estoque.js';
import { aoMenu } from './menu.js';
import { S, produtos, combos, custoDe, receitaDe, estoqueDe, prodPorNome, matPorNome, salvarRegistro, escrever, naBase } from './store.js';
import { $, $$, esc, brl, pct, numBR, num2, parseValor, uid, norm, toast, abrirDialogo, fecharDialogo, cabDialogo, confirmar,
  thOrd, ordem, ligarOrdenacao, aplicarOrdem, local as mem } from './util.js';

let aba = mem.get('prod.aba', 'produtos');
let busca = '';
let filtro = 'todos';
let el;

export function renderProdutos(raiz) {
  el = raiz;
  const ps = produtos();
  const semRec = ps.filter((p) => naBase(p.nome) && !receitaDe(p.nome).length).length;
  el.innerHTML = `
    <div class="head">
      <div><h1>Produtos</h1><p>Preços, receitas e custos. Tudo o que for salvo aqui vale também no PDV.</p></div>
      <div class="grow"></div>
      <input type="search" class="busca" id="p-busca" placeholder="Buscar… ( / )" value="${esc(busca)}">
      <button class="btn pri" id="p-novo">＋ ${aba === 'combos' ? 'Novo combo' : 'Novo produto'}</button>
    </div>
    <div class="subtabs">
      <button data-a="produtos" class="${aba === 'produtos' ? 'on' : ''}">Produtos <span class="n">${ps.length}</span></button>
      <button data-a="combos" class="${aba === 'combos' ? 'on' : ''}">Combos <span class="n">${combos().length}</span></button>
    </div>
    <div id="p-corpo"></div>`;
  $$('.subtabs button', el).forEach((b) => b.addEventListener('click', () => { aba = b.dataset.a; mem.set('prod.aba', aba); renderProdutos(el); }));
  $('#p-busca', el).addEventListener('input', (e) => { busca = e.target.value; corpo(); });
  $('#p-novo', el).addEventListener('click', () => (aba === 'combos' ? abrirCombo() : abrirProduto()));
  corpo(semRec);
}

function corpo() {
  const box = $('#p-corpo', el);
  if (aba === 'combos') return renderCombos(box);
  const todos = produtos().map((p) => {
    const c = custoDe(p.nome), e = estoqueDe(p.nome), rec = receitaDe(p.nome);
    const vendidos = S.vendas.filter((l) => norm(l.produto) === norm(p.nome)).reduce((s, l) => s + l.qtd, 0);
    return { p, custo: c, temRec: rec.length > 0, foraBase: c === null, contrib: p.preco - (c || 0), margem: p.preco ? (p.preco - (c || 0)) / p.preco : NaN,
      estoque: e ? e.emEstoque : null, pode: e ? e.podeFabricar : null, gargalo: e ? e.gargalo : '', vendidos };
  });
  const conta = { todos: todos.length, semrec: todos.filter((x) => !x.temRec).length, inativos: todos.filter((x) => x.p.ativo === false).length,
    semPreco: todos.filter((x) => !x.p.preco).length, baixa: todos.filter((x) => x.temRec && x.p.preco && x.margem < 0.5).length };
  let lista = todos.filter((x) => !busca || norm(x.p.nome).includes(norm(busca)));
  lista = lista.filter((x) => ({ todos: true, semrec: !x.temRec, inativos: x.p.ativo === false, semPreco: !x.p.preco, baixa: x.temRec && x.p.preco && x.margem < 0.5 }[filtro]));
  ordem('prod', 'nome', true);
  lista = aplicarOrdem(lista, 'prod', { nome: (x) => x.p.nome, preco: (x) => x.p.preco, custo: (x) => x.custo ?? -1, contrib: (x) => x.contrib,
    margem: (x) => (isFinite(x.margem) ? x.margem : -9), estoque: (x) => x.estoque ?? -1e9, pode: (x) => x.pode ?? -1, vendidos: (x) => x.vendidos });
  box.innerHTML = `
    <div class="row" style="margin-bottom:12px">
      <div class="seg" id="p-filtro">${[['todos', 'Todos'], ['semrec', 'Sem receita'], ['baixa', 'Margem < 50%'], ['semPreco', 'Sem preço'], ['inativos', 'Inativos']]
        .map(([k, t]) => `<button data-f="${k}" class="${filtro === k ? 'on' : ''}">${t} <span class="muted">${conta[k]}</span></button>`).join('')}</div>
    </div>
    <div class="tabela-wrap"><table>
      <thead><tr>${thOrd('prod', 'nome', 'Produto')}${thOrd('prod', 'preco', 'Preço', 'num')}<th class="num">2+ un.</th>${thOrd('prod', 'custo', 'Custo', 'num')}
        ${thOrd('prod', 'contrib', 'Contribuição/un', 'num')}${thOrd('prod', 'margem', 'Margem', 'num')}${thOrd('prod', 'estoque', 'Em estoque', 'num')}
        ${thOrd('prod', 'pode', 'Pode fabricar', 'num')}${thOrd('prod', 'vendidos', 'Vendidos', 'num')}<th></th></tr></thead>
      <tbody>${lista.map((x) => `<tr class="clic" data-id="${esc(x.p.id)}">
        <td><b>${esc(x.p.nome)}</b>${x.gargalo ? `<span class="sub">gargalo: ${esc(x.gargalo)}</span>` : ''}</td>
        <td class="num">${x.p.preco ? brl(x.p.preco) : '<span class="tag warn">sem preço</span>'}</td>
        <td class="num">${x.p.preco2 ? brl(x.p.preco2) + `<span class="sub">${x.p.modo2 === 'todas' ? 'todas' : 'a partir da 2ª'}</span>` : '<span class="muted">—</span>'}</td>
        <td class="num">${x.temRec ? brl(x.custo) : '<span class="muted">—</span>'}</td>
        <td class="num">${x.temRec && x.p.preco ? brl(x.contrib) : '<span class="muted">—</span>'}</td>
        <td class="num">${x.temRec && x.p.preco ? `<span class="tag ${x.margem >= 0.6 ? 'ok' : x.margem >= 0.4 ? 'warn' : 'danger'}">${pct(x.margem)}</span>` : '<span class="muted">—</span>'}</td>
        <td class="num">${x.estoque === null ? '—' : `<span class="${x.estoque < 0 ? 'tag danger' : ''}">${numBR(x.estoque)}</span>`}</td>
        <td class="num">${x.pode === null ? '<span class="muted">—</span>' : numBR(x.pode)}</td>
        <td class="num">${numBR(x.vendidos)}</td>
        <td>${x.foraBase ? '<span class="tag warn" title="Vai para a Base na próxima sincronização">fora da Base</span> ' : ''}${!x.temRec && !x.foraBase ? '<span class="tag warn">sem receita</span> ' : ''}${x.p.ativo === false ? '<span class="tag">inativo</span>' : ''}</td>
      </tr>`).join('') || '<tr><td colspan="10" class="vazio">Nenhum produto.</td></tr>'}</tbody>
    </table></div>
    <p class="muted" style="font-size:12px">Custo = soma da receita com o custo atual de cada matéria-prima. "Em estoque" e "Pode fabricar" vêm da aba Estoque.</p>`;
  $$('#p-filtro button', box).forEach((b) => b.addEventListener('click', () => { filtro = b.dataset.f; corpo(); }));
  $$('tr[data-id]', box).forEach((tr) => tr.addEventListener('click', () => abrirProduto(tr.dataset.id)));
  ligarOrdenacao(box, corpo);
}

/* ---------- Editor de produto (com montador de receita) ---------- */
export function abrirProduto(id, preset = {}) {
  const orig = id ? S.produtos.find((p) => p.id === id) : null;
  const p = orig ? { ...orig } : { id: uid(), nome: '', preco: 0, preco2: 0, modo2: 'segunda', ativo: true, ...preset };
  const recOrig = orig ? receitaDe(orig.nome).map((r) => ({ material: r.material, modo: r.usa ? 'usa' : 'rende', valor: r.usa || r.rende || '' })) : [];
  let rec = recOrig.map((r) => ({ ...r }));
  const est = orig ? estoqueDe(orig.nome) : null;
  const mats = () => S.dados.materiais.map((m) => m.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const NOVA = '__nova__';
  let alvo = mem.get('prod.margemAlvo', 70);

  const d = abrirDialogo(`<form id="fp">
    ${cabDialogo(orig ? 'Produto: ' + orig.nome : 'Novo produto')}
    <div class="corpo">
      <div class="form">
        <label class="f c2">Nome<input type="text" id="fp-nome" required value="${esc(p.nome)}"></label>
        <label class="f">Preço (R$)<input type="text" inputmode="decimal" id="fp-preco" value="${p.preco ? num2(p.preco) : ''}"></label>
        <label class="f">Ativo no PDV<select id="fp-ativo"><option value="1">Sim</option><option value="0" ${p.ativo === false ? 'selected' : ''}>Não</option></select></label>
        <label class="f">Preço com desconto 2+ un.<input type="text" inputmode="decimal" id="fp-preco2" value="${p.preco2 ? num2(p.preco2) : ''}" placeholder="opcional"></label>
        <label class="f">Desconto vale para<select id="fp-modo2"><option value="segunda">A partir da 2ª unidade</option><option value="todas" ${p.modo2 === 'todas' ? 'selected' : ''}>Todas as unidades</option></select></label>
        <div class="c2 muted" id="fp-ex" style="align-self:end;font-size:12px"></div>
      </div>
      <div class="caixa">
        <h3>Receita (matéria-prima por unidade)</h3>
        <table class="itens-ed"><thead><tr><th style="width:40%">Material</th><th>Como medir</th><th class="num">Quantidade</th><th class="num">Fração</th><th class="num">Custo</th><th></th></tr></thead>
          <tbody id="fp-rec"></tbody></table>
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm" id="fp-add">＋ Material</button><button type="button" class="btn sm" id="fp-nova-mp">＋ Nova matéria-prima</button>
          <span class="muted" style="font-size:12px">"Rende": quantos produtos saem de 1 unidade do material (1 folha → 6 imãs). "Usa": quantas unidades vão em cada produto.</span></div>
      </div>
      <div class="resumo-custo" id="fp-resumo"></div>
      ${orig ? `<div class="caixa"><h3>Estoque deste produto</h3><div class="row">
        <span>Produzido <b>${numBR(est?.produzido || 0)}</b> · vendido <b>${numBR(est?.vendido || 0)}</b> · em estoque <b>${numBR(est?.emEstoque || 0)}</b></span>
        <span class="grow"></span>
        <label class="f" style="flex-direction:row;align-items:center;gap:6px">Ajuste (estoque inicial / perdas)
          <input type="number" step="1" id="fp-ajuste" style="width:90px" value="${est && est.ajuste ? est.ajuste : ''}"></label>
        <button type="button" class="btn sm" id="fp-ajuste-ok" ${naBase(orig.nome) ? '' : 'disabled title="Disponível depois que o produto entrar na Base"'}>Salvar ajuste</button></div></div>` : ''}
    </div>
    <footer>
      ${orig ? '<button type="button" class="btn perigo" id="fp-del">Excluir</button>' : ''}
      <span class="grow"></span>
      <button type="button" class="btn" data-fechar>Cancelar</button>
      <button type="submit" class="btn pri" id="fp-ok">Salvar</button>
    </footer></form>`, { largo: true });

  const desenharRec = () => {
    $('#fp-rec', d).innerHTML = rec.map((r, i) => `<tr data-i="${i}">
      <td><select data-k="material"><option value="">— escolha —</option><option value="${NOVA}">＋ Nova matéria-prima…</option>
        <optgroup label="Matérias-primas">${mats().map((m) => `<option ${m === r.material ? 'selected' : ''}>${esc(m)}</option>`).join('')}</optgroup></select></td>
      <td><select data-k="modo"><option value="rende">Rende (produtos por unidade)</option><option value="usa" ${r.modo === 'usa' ? 'selected' : ''}>Usa (unidades por produto)</option></select></td>
      <td><input type="text" inputmode="decimal" data-k="valor" value="${r.valor === '' ? '' : esc(String(r.valor).replace('.', ','))}" style="text-align:right"></td>
      <td class="num" data-fr></td><td class="num" data-cu></td>
      <td><button type="button" class="btn sm ghost" data-rm title="Remover">✕</button></td></tr>`).join('')
      || '<tr><td colspan="6" class="muted">Sem receita: o custo fica R$ 0 e a contribuição aparece maior do que é.</td></tr>';
    $$('#fp-rec tr[data-i]', d).forEach((tr) => {
      const i = Number(tr.dataset.i);
      $$('[data-k]', tr).forEach((inp) => inp.addEventListener('input', () => {
        if (inp.value === NOVA) { inp.value = rec[i].material; novaMateria(i); return; }
        rec[i][inp.dataset.k] = inp.value; calcular();
      }));
      $('[data-rm]', tr).addEventListener('click', () => { rec.splice(i, 1); desenharRec(); });
    });
    calcular();
  };
  /* abre a janela de nova matéria-prima por cima; ao salvar ela já fica escolhida na linha i (ou numa linha nova) */
  const novaMateria = (i) => abrirMaterial(null, { aoSalvar: (nome) => {
    if (i === undefined) { rec.push({ material: nome, modo: 'rende', valor: '' }); i = rec.length - 1; } else rec[i].material = nome;
    desenharRec();
    const v = $$('#fp-rec [data-k=valor]', d)[i];
    if (v) v.focus();
  } });
  const fracao = (r) => { const v = parseValor(r.valor); return v > 0 ? (r.modo === 'usa' ? v : 1 / v) : 0; };
  const calcular = () => {
    let custo = 0;
    $$('#fp-rec tr[data-i]', d).forEach((tr) => {
      const r = rec[Number(tr.dataset.i)];
      const m = matPorNome(r.material);
      const fr = fracao(r), c = fr * (m ? m.custoUnit : 0);
      custo += c;
      tr.querySelector('[data-fr]').textContent = fr ? numBR(fr, 4) : '—';
      tr.querySelector('[data-cu]').textContent = fr && m ? brl(c) : '—';
    });
    const preco = parseValor($('#fp-preco', d).value);
    const preco2 = parseValor($('#fp-preco2', d).value);
    const contrib = preco - custo;
    const sug = custo > 0 && alvo < 100 ? custo / (1 - alvo / 100) : 0;
    $('#fp-resumo', d).innerHTML = `
      <div><div class="l">Custo por unidade</div><div class="v">${brl(custo)}</div></div>
      <div><div class="l">Contribuição por unidade</div><div class="v">${preco ? brl(contrib) : '—'}</div>${preco2 ? `<small class="muted">${brl(preco2 - custo)} no preço 2+</small>` : ''}</div>
      <div><div class="l">Margem</div><div class="v">${preco ? pct(contrib / preco) : '—'}</div>${preco2 ? `<small class="muted">${pct((preco2 - custo) / preco2)} no preço 2+</small>` : ''}</div>
      <div><div class="l">Preço para margem de <input type="number" id="fp-alvo" value="${alvo}" min="1" max="99" style="width:56px;padding:1px 4px">%</div>
        <div class="v">${sug ? brl(Math.ceil(sug * 2) / 2) : '—'}</div>${sug ? '<button type="button" class="btn sm" id="fp-usar">Usar este preço</button>' : ''}</div>`;
    $('#fp-alvo', d).addEventListener('change', (e) => { alvo = Math.min(99, Math.max(1, Number(e.target.value) || 70)); mem.set('prod.margemAlvo', alvo); calcular(); });
    const u = $('#fp-usar', d);
    if (u) u.addEventListener('click', () => { $('#fp-preco', d).value = num2(Math.ceil(sug * 2) / 2); calcular(); });
    const ex = $('#fp-ex', d);
    if (preco && preco2) ex.textContent = $('#fp-modo2', d).value === 'todas' ? `Ex.: 3 un = ${brl(3 * preco2)}` : `Ex.: 3 un = ${brl(preco + 2 * preco2)}`;
    else ex.textContent = '';
  };
  ['#fp-preco', '#fp-preco2', '#fp-modo2'].forEach((s) => $(s, d).addEventListener('input', calcular));
  $('#fp-nova-mp', d).addEventListener('click', () => novaMateria());
  $('#fp-add', d).addEventListener('click', () => { rec.push({ material: '', modo: 'rende', valor: '' }); desenharRec(); });
  desenharRec();

  const aj = $('#fp-ajuste-ok', d);
  if (aj) aj.addEventListener('click', async () => {
    aj.disabled = true;
    try { await escrever('ajusteEstoque', { produto: orig.nome, valor: $('#fp-ajuste', d).value === '' ? '' : Number($('#fp-ajuste', d).value) }); toast('Ajuste salvo na aba Estoque', 'ok'); }
    catch (e) { toast(e.message, 'erro'); } finally { aj.disabled = false; }
  });
  const del = $('#fp-del', d);
  if (del) del.addEventListener('click', async () => {
    if (!confirmar(`Excluir "${orig.nome}"?\n\nEle some do PDV e do painel. A linha na Base de produtos e o histórico de vendas continuam na planilha.`)) return;
    fecharDialogo();
    await salvarRegistro('produtos', { ...orig, excluido: true });
    toast('Produto excluído');
  });

  $('#fp', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = $('#fp-nome', d).value.trim();
    if (!nome) return;
    if (produtos().some((x) => x.id !== p.id && norm(x.nome) === norm(nome))) { toast('Já existe um produto com esse nome.', 'erro'); return; }
    const linhas = rec.filter((r) => r.material && fracao(r) > 0).map((r) => (r.modo === 'usa' ? { material: r.material, usa: parseValor(r.valor) } : { material: r.material, rende: parseValor(r.valor) }));
    if (rec.some((r) => r.material && !fracao(r))) { toast('Preencha a quantidade de todos os materiais da receita.', 'erro'); return; }
    const novo = { ...p, nome, preco: parseValor($('#fp-preco', d).value), preco2: parseValor($('#fp-preco2', d).value),
      modo2: $('#fp-modo2', d).value, ativo: $('#fp-ativo', d).value === '1' };
    const recMudou = JSON.stringify(linhas) !== JSON.stringify(recOrig.filter((r) => r.material).map((r) => (r.modo === 'usa' ? { material: r.material, usa: parseValor(r.valor) } : { material: r.material, rende: parseValor(r.valor) })))
      || (orig && orig.nome !== nome && linhas.length);
    const btn = $('#fp-ok', d); btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const ok = await salvarRegistro('produtos', novo);
      if (!ok) throw new Error('Não consegui sincronizar o produto com a planilha. Ele ficou salvo aqui e será enviado depois.');
      if (recMudou) await escrever('salvarReceita', { produto: nome, linhas });
      fecharDialogo();
      toast(recMudou ? 'Produto e receita salvos' : 'Produto salvo', 'ok');
    } catch (err) { toast(err.message, 'erro'); btn.disabled = false; btn.textContent = 'Salvar'; }
  });
}

/* ---------- Combos ---------- */
const precoSeparado = (itens) => itens.reduce((s, i) => s + (prodPorNome(i.nome)?.preco || 0) * i.qtd, 0);
const custoItens = (itens) => itens.reduce((s, i) => s + (custoDe(i.nome) || 0) * i.qtd, 0);

function renderCombos(box) {
  const lista = combos().filter((c) => !busca || norm(c.nome).includes(norm(busca)));
  box.innerHTML = `<div class="tabela-wrap"><table>
    <thead><tr><th>Combo</th><th>Itens</th><th class="num">Preço</th><th class="num">Separado</th><th class="num">Economia do cliente</th><th class="num">Custo</th><th class="num">Contribuição</th><th class="num">Margem</th><th></th></tr></thead>
    <tbody>${lista.map((c) => {
      const sep = precoSeparado(c.itens), cu = custoItens(c.itens);
      return `<tr class="clic" data-id="${esc(c.id)}"><td><b>${esc(c.nome)}</b></td><td>${c.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}</td>
        <td class="num">${brl(c.preco)}</td><td class="num">${brl(sep)}</td>
        <td class="num">${sep > c.preco ? `${brl(sep - c.preco)} <span class="muted">(${pct((sep - c.preco) / sep)})</span>` : '—'}</td>
        <td class="num">${brl(cu)}</td><td class="num"><b>${brl(c.preco - cu)}</b></td><td class="num">${c.preco ? pct((c.preco - cu) / c.preco) : '—'}</td>
        <td>${c.ativo === false ? '<span class="tag">inativo</span>' : ''}</td></tr>`;
    }).join('') || '<tr><td colspan="9" class="vazio">Nenhum combo. Veja no Dashboard quais produtos costumam sair juntos.</td></tr>'}</tbody></table></div>`;
  $$('tr[data-id]', box).forEach((tr) => tr.addEventListener('click', () => abrirCombo(tr.dataset.id)));
}

export function abrirCombo(id, preset = {}) {
  const orig = id ? S.combos.find((c) => c.id === id) : null;
  const c = orig ? { ...orig, itens: orig.itens.map((i) => ({ ...i })) } : { id: uid(), nome: '', preco: 0, itens: [], ativo: true, ...preset };
  if (!orig && preset.itens) { const s = precoSeparado(c.itens); c.preco = Math.floor(s * 0.9); }
  const nomes = produtos().map((p) => p.nome);
  const d = abrirDialogo(`<form id="fc">
    ${cabDialogo(orig ? 'Combo: ' + orig.nome : 'Novo combo')}
    <div class="corpo">
      <div class="form">
        <label class="f c2">Nome<input type="text" id="fc-nome" required value="${esc(c.nome)}"></label>
        <label class="f">Preço do combo (R$)<input type="text" inputmode="decimal" id="fc-preco" value="${c.preco ? num2(c.preco) : ''}"></label>
        <label class="f">Ativo no PDV<select id="fc-ativo"><option value="1">Sim</option><option value="0" ${c.ativo === false ? 'selected' : ''}>Não</option></select></label>
      </div>
      <div class="caixa"><h3>Itens</h3>
        <table class="itens-ed"><thead><tr><th style="width:60%">Produto</th><th class="num">Qtd</th><th class="num">Preço avulso</th><th></th></tr></thead><tbody id="fc-itens"></tbody></table>
        <button type="button" class="btn sm" id="fc-add" style="margin-top:8px">＋ Produto</button></div>
      <div class="resumo-custo" id="fc-resumo"></div>
    </div>
    <footer>${orig ? '<button type="button" class="btn perigo" id="fc-del">Excluir</button>' : ''}<span class="grow"></span>
      <button type="button" class="btn" data-fechar>Cancelar</button><button type="submit" class="btn pri">Salvar</button></footer></form>`);
  const desenhar = () => {
    $('#fc-itens', d).innerHTML = c.itens.map((i, k) => `<tr data-k="${k}">
      <td><select data-c="nome">${nomes.map((n) => `<option ${norm(n) === norm(i.nome) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td>
      <td><input type="number" min="1" data-c="qtd" value="${i.qtd}" style="text-align:right;width:80px"></td>
      <td class="num">${brl((prodPorNome(i.nome)?.preco || 0) * i.qtd)}</td>
      <td><button type="button" class="btn sm ghost" data-rm>✕</button></td></tr>`).join('');
    $$('#fc-itens tr', d).forEach((tr) => {
      const k = Number(tr.dataset.k);
      $$('[data-c]', tr).forEach((inp) => inp.addEventListener('change', () => { c.itens[k][inp.dataset.c] = inp.dataset.c === 'qtd' ? Math.max(1, Number(inp.value) || 1) : inp.value; desenhar(); }));
      $('[data-rm]', tr).addEventListener('click', () => { c.itens.splice(k, 1); desenhar(); });
    });
    resumo();
  };
  const resumo = () => {
    const preco = parseValor($('#fc-preco', d).value), sep = precoSeparado(c.itens), cu = custoItens(c.itens);
    $('#fc-resumo', d).innerHTML = `<div><div class="l">Separado sairia</div><div class="v">${brl(sep)}</div></div>
      <div><div class="l">Economia do cliente</div><div class="v">${sep && preco ? pct((sep - preco) / sep) : '—'}</div></div>
      <div><div class="l">Custo</div><div class="v">${brl(cu)}</div></div>
      <div><div class="l">Contribuição</div><div class="v">${preco ? brl(preco - cu) : '—'}</div><small class="muted">${preco ? 'margem ' + pct((preco - cu) / preco) : ''}</small></div>`;
  };
  $('#fc-preco', d).addEventListener('input', resumo);
  $('#fc-add', d).addEventListener('click', () => { c.itens.push({ qtd: 1, nome: nomes[0] }); desenhar(); });
  desenhar();
  const del = $('#fc-del', d);
  if (del) del.addEventListener('click', async () => {
    if (!confirmar(`Excluir o combo "${orig.nome}"? Ele some do PDV também.`)) return;
    fecharDialogo(); await salvarRegistro('combos', { ...orig, excluido: true }); toast('Combo excluído');
  });
  $('#fc', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!c.itens.length) { toast('Inclua pelo menos um produto.', 'erro'); return; }
    const novo = { ...c, nome: $('#fc-nome', d).value.trim(), preco: parseValor($('#fc-preco', d).value), ativo: $('#fc-ativo', d).value === '1',
      itens: c.itens.map((i) => ({ qtd: Number(i.qtd) || 1, nome: i.nome })) };
    fecharDialogo();
    const ok = await salvarRegistro('combos', novo);
    toast(ok ? 'Combo salvo' : 'Combo salvo aqui; será enviado à planilha na próxima sincronização', ok ? 'ok' : '');
  });
}

/* ---------- Clique direito ---------- */
aoMenu((alvo) => {
  if (!alvo.closest('#view-produtos')) return null;
  const grupos = [];
  const id = alvo.closest('tr[data-id]')?.dataset.id;
  if (id && aba === 'combos') {
    const c = S.combos.find((x) => x.id === id);
    if (c) grupos.push({ titulo: `Combo · ${c.nome}`, itens: [
      { icone: '📝', rotulo: 'Editar combo', acao: () => abrirCombo(c.id) },
      { icone: c.ativo === false ? '👁️' : '🙈', rotulo: c.ativo === false ? 'Ativar no PDV' : 'Desativar no PDV', acao: () => salvarRegistro('combos', { ...c, ativo: c.ativo === false }) },
      { icone: '🗑️', rotulo: 'Excluir combo', perigo: true, acao: async () => { if (confirmar(`Excluir o combo "${c.nome}"? Ele some do PDV também.`)) { await salvarRegistro('combos', { ...c, excluido: true }); toast('Combo excluído'); } } },
    ] });
  } else if (id) {
    const p = S.produtos.find((x) => x.id === id);
    if (p) grupos.push({ titulo: `Produto · ${p.nome}`, itens: [
      { icone: '📝', rotulo: 'Editar produto e receita', acao: () => abrirProduto(p.id) },
      { icone: '🏭', rotulo: 'Registrar produção', desativado: !naBase(p.nome), acao: () => abrirProducao(p.nome) },
      { icone: p.ativo === false ? '👁️' : '🙈', rotulo: p.ativo === false ? 'Ativar no PDV' : 'Desativar no PDV', acao: () => salvarRegistro('produtos', { ...p, ativo: p.ativo === false }) },
      { icone: '🗑️', rotulo: 'Excluir produto', perigo: true, acao: async () => {
        if (!confirmar(`Excluir "${p.nome}"?\n\nEle some do PDV e do painel. A linha na Base de produtos e o histórico de vendas continuam na planilha.`)) return;
        await salvarRegistro('produtos', { ...p, excluido: true }); toast('Produto excluído');
      } },
    ] });
  }
  grupos.push({ titulo: 'Produtos', itens: [
    { icone: '＋', rotulo: 'Novo produto', acao: () => abrirProduto() },
    { icone: '＋', rotulo: 'Novo combo', acao: () => abrirCombo() },
  ] });
  return grupos;
});
