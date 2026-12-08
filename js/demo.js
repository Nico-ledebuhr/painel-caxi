/* Modo demonstração: uma "planilha de mentira" guardada no computador, com a mesma API do Apps Script.
 * Serve para testar o painel sem encostar na planilha de verdade. Os nomes de produtos e materiais
 * são os da planilha; vendas, encomendas e compras são fictícias. */
import { local, addDias, hojeISO } from './util.js';

const MATERIAIS = [
  ['Folha Glossy A4 180g', 'Pct c/ 50', 15.2, 50], ['Folha Glossy A4 135g AA', 'Pct c/ 50', 19.72, 50],
  ['Folha Glossy A4 80g', 'Pct c/ 50', 26.9, 50], ['Folha Sulfite A4 180g', 'Pct c/ 250', 65, 250],
  ['Folha Vinil holo A4 135g', 'Pct c/ 10', 29.63, 10], ['Folha Paraná 1X1,8m', 'Pct c/ 5', 62.9, 5],
  ['Folha Imantada A4 AA', 'Pct c/ 10', 32.6, 10], ['Placa MDF 3mm 275X185cm', 'Peça', 60, 1],
  ['Placa MDF 6mm 275X185cm', 'Peça', 90, 1], ['BOPP Fosco 100mX32cm', 'Rolo 100m', 48.99, 1],
  ['BOPP Holo 10mX22cm', 'Rolo 10m', 24.99, 1], ['Fita DF 20m', 'Rolo 20m', 69.9, 1],
  ['Chaveiro Acrílico Redondo', 'Pct c/ 50', 69.99, 50], ['Chaveiro Acrílico Quadrado', 'Pct c/ 50', 49, 50],
  ['Isqueiro', 'Pct c/ 50', 47.9, 50], ['Caneca', 'Pct c/ 6', 50.8, 6], ['Cinzeiro vidro', 'Peça', 3.99, 1],
  ['Insumo para Botton', 'Pct c/ 100', 78.99, 100], ['Pino para Porta Chaves', 'Pct c/ 100', 34.9, 100],
  ['Folha Cartão 48X66cm 255g', 'Pct c/ 10', 19.9, 10], ['Ecobag brim sarja', 'Pct c/ 10', 75.38, 10],
  ['Estojo algodão cru', 'Pct c/ 25', 101.89, 25], ['Chaveiro U', 'Pct c/ 50', 45.59, 50],
];
// [produto, preço, preço 2+, modo, [[material, rende, usa]]]
const PRODUTOS = [
  ['Imã', 8, 7, 'todas', [['Folha Glossy A4 135g AA', 6], ['Folha Imantada A4 AA', 6], ['BOPP Fosco 100mX32cm', 400]]],
  ['Quadrito', 10, 0, '', [['Folha Glossy A4 135g AA', 2], ['Placa MDF 3mm 275X185cm', 300]]],
  ['Porta Chaves', 35, 0, '', [['Placa MDF 6mm 275X185cm', 40], ['Pino para Porta Chaves', null, 4], ['Folha Glossy A4 180g', 2]]],
  ['Marca Páginas Magnético', 8, 6, 'segunda', [['Folha Glossy A4 135g AA', 6], ['Folha Imantada A4 AA', 12]]],
  ['Botton', 6, 5, 'todas', [['Folha Glossy A4 80g', 9], ['Insumo para Botton', null, 1]]],
  ['Estojo Comprado', 30, 0, '', [['Estojo algodão cru', null, 1]]],
  ['Ecobag Algodão', 45, 0, '', [['Ecobag brim sarja', null, 1]]],
  ['Caneca', 30, 0, '', [['Caneca', null, 1], ['Folha Sulfite A4 180g', 2]]],
  ['Isqueiro', 12, 10, 'todas', [['Isqueiro', null, 1], ['Folha Vinil holo A4 135g', 12]]],
  ['Cinzeiro', 20, 0, '', [['Cinzeiro vidro', null, 1], ['Folha Vinil holo A4 135g', 8]]],
  ['Kit de Adesivos', 10, 0, '', [['Folha Glossy A4 135g AA', 4], ['Folha Sulfite A4 180g', 4]]],
  ['Chaveiro redondo', 12, 10, 'segunda', [['Chaveiro Acrílico Redondo', null, 1], ['Folha Glossy A4 180g', 10], ['Chaveiro U', null, 1]]],
  ['Chaveiro quadrado', 12, 10, 'segunda', [['Chaveiro Acrílico Quadrado', null, 1], ['Folha Glossy A4 180g', 10], ['Chaveiro U', null, 1]]],
  ['Cachepô', 25, 0, '', [['Placa MDF 3mm 275X185cm', 90]]],
  ['Tattoo', 5, 4, 'todas', []],
  ['Adesivo Autoral Vinil', 4, 3, 'todas', [['Folha Vinil holo A4 135g', 20]]],
  ['Copo', 25, 0, '', []],
  ['Chaveiro Cerâmica', 15, 0, '', []],
  ['Imã Ceramica', 12, 0, '', []],
  ['Vaso P', 25, 0, '', []], ['Vaso M', 40, 0, '', []], ['Vaso Grande', 60, 0, '', []],
  ['Pinto Surpresa', 10, 0, '', []],
];
// produtos que costumam sair juntos (para o "comprados juntos" ter o que mostrar)
const AFINIDADE = { 'Caneca': ['Chaveiro redondo', 'Imã'], 'Tattoo': ['Adesivo Autoral Vinil', 'Botton'], 'Botton': ['Adesivo Autoral Vinil', 'Imã'],
  'Isqueiro': ['Cinzeiro', 'Adesivo Autoral Vinil'], 'Imã': ['Marca Páginas Magnético', 'Quadrito'], 'Vaso P': ['Cachepô'], 'Chaveiro redondo': ['Chaveiro quadrado', 'Imã'] };
const POP = { 'Imã': 30, 'Caneca': 9, 'Chaveiro redondo': 8, 'Botton': 10, 'Isqueiro': 6, 'Tattoo': 7, 'Adesivo Autoral Vinil': 9, 'Quadrito': 5,
  'Marca Páginas Magnético': 4, 'Kit de Adesivos': 4, 'Chaveiro quadrado': 4, 'Copo': 2, 'Cinzeiro': 2, 'Porta Chaves': 1, 'Cachepô': 2,
  'Vaso P': 2, 'Vaso M': 1, 'Pinto Surpresa': 3, 'Imã Ceramica': 2, 'Chaveiro Cerâmica': 2, 'Ecobag Algodão': 1, 'Estojo Comprado': 1 };
const LOCAIS = [['Praça', 'Pelotas'], ['Feira do Porto', 'Pelotas'], ['Mercado Público', 'Rio Grande']];

function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const id = (r) => Math.floor(r() * 36 ** 8).toString(36);

function semear() {
  const r = rng(42);
  const hoje = hojeISO();
  const db = { materiais: [], receitas: [], produtos: [], combos: [], encomendas: [], vendas: [], entradas: [], producao: [], ajustes: {}, encDet: {}, minimos: {} };
  MATERIAIS.forEach(([nome, unidade, custoTotal, qtdPacote]) => db.materiais.push({ nome, unidade, custoTotal, qtdPacote, link: '' }));
  PRODUTOS.forEach(([nome, preco, preco2, modo2, rec], i) => {
    db.produtos.push({ id: 'base-' + i, nome, preco, preco2, modo2: modo2 || 'segunda', ativo: true, atualizado: 1 });
    rec.forEach(([material, rende, usa]) => db.receitas.push({ produto: nome, material, rende: rende || null, usa: usa || null }));
  });
  db.combos.push({ id: 'c1', nome: 'Kit 3 imãs', preco: 20, itens: [{ qtd: 3, nome: 'Imã' }], ativo: true, atualizado: 1 });
  db.combos.push({ id: 'c2', nome: 'Caneca + chaveiro', preco: 38, itens: [{ qtd: 1, nome: 'Caneca' }, { qtd: 1, nome: 'Chaveiro redondo' }], ativo: true, atualizado: 1 });

  // compras de matéria prima
  ['Folha Glossy A4 135g AA', 'Folha Imantada A4 AA', 'Caneca', 'Isqueiro', 'Insumo para Botton', 'Chaveiro Acrílico Redondo', 'Folha Glossy A4 180g',
    'Folha Vinil holo A4 135g', 'Folha Glossy A4 80g', 'Chaveiro U', 'BOPP Fosco 100mX32cm', 'Folha Sulfite A4 180g', 'Placa MDF 3mm 275X185cm']
    .forEach((m, i) => {
      const mat = db.materiais.find((x) => x.nome === m);
      const pac = mat.qtdPacote >= 50 ? 1 : 2 + (i % 3);
      db.entradas.push({ data: addDias(hoje, -80 + i * 3), material: m, pacotes: pac, avulsas: 0, valor: Math.round(pac * mat.custoTotal * 100) / 100, obs: '' });
    });
  db.minimos = { 'Folha Glossy A4 135g AA': 20, 'Caneca': 6, 'Insumo para Botton': 30, 'Folha Imantada A4 AA': 5, 'Isqueiro': 10 };

  // feiras: sábados e alguns domingos dos últimos ~100 dias
  const pesos = Object.entries(POP);
  const total = pesos.reduce((s, [, w]) => s + w, 0);
  const sorteia = () => { let x = r() * total; for (const [n, w] of pesos) { if ((x -= w) <= 0) return n; } return 'Imã'; };
  const produzido = {};
  for (let d = -100; d <= -1; d++) {
    const iso = addDias(hoje, d);
    const dow = new Date(iso + 'T12:00').getDay();
    if (!(dow === 6 || (dow === 0 && r() < 0.35) || (dow === 3 && r() < 0.15))) continue;
    const [loc, cid] = LOCAIS[dow === 6 ? (r() < 0.7 ? 0 : 1) : 2];
    const nVendas = 12 + Math.floor(r() * 26) + (d > -40 ? 6 : 0);
    for (let v = 0; v < nVendas; v++) {
      const venda = id(r);
      const vendedor = r() < 0.55 ? 'Nico' : 'Hell';
      const pag = ['Pix', 'Pix', 'Pix', 'Dinheiro', 'Crédito', 'Débito'][Math.floor(r() * 6)];
      const cesta = new Map();
      const p1 = sorteia();
      cesta.set(p1, 1 + (r() < 0.3 ? Math.floor(r() * 3) : 0));
      if (AFINIDADE[p1] && r() < 0.45) { const p2 = AFINIDADE[p1][Math.floor(r() * AFINIDADE[p1].length)]; cesta.set(p2, (cesta.get(p2) || 0) + 1); }
      if (r() < 0.18) { const p3 = sorteia(); cesta.set(p3, (cesta.get(p3) || 0) + 1); }
      const desc = r() < 0.07 ? 2 : 0;
      let primeira = true;
      for (const [nome, qtd] of cesta) {
        const p = db.produtos.find((x) => x.nome === nome);
        let tot = p.preco2 && qtd > 1 ? (p.modo2 === 'todas' ? qtd * p.preco2 : p.preco + (qtd - 1) * p.preco2) : qtd * p.preco;
        if (desc && primeira) tot -= desc;
        const obs = [pag, p.preco2 && qtd > 1 ? 'desc. quantidade' : '', desc && primeira ? 'desc. R$ 2,00 na venda' : ''].filter(Boolean).join(' · ');
        db.vendas.push({ data: iso, local: loc, cidade: cid, produto: nome, qtd, preco: Math.round(tot / qtd * 100) / 100, total: tot, obs, vendedor, venda });
        produzido[nome] = (produzido[nome] || 0) + qtd;
        primeira = false;
      }
    }
  }
  // produção registrada (um pouco mais do que foi vendido)
  Object.entries(produzido).forEach(([nome, q], i) => {
    if (!db.receitas.some((x) => x.produto === nome)) return;
    db.producao.push({ data: addDias(hoje, -90 + (i % 20)), produto: nome, qtd: Math.ceil(q * 1.15) + 3, obs: '' });
  });
  // recompras para o estoque não ficar negativo em tudo
  db.entradas.push({ data: addDias(hoje, -30), material: 'Folha Glossy A4 135g AA', pacotes: 2, avulsas: 0, valor: 39.44, obs: 'Reposição' });
  db.entradas.push({ data: addDias(hoje, -20), material: 'Caneca', pacotes: 3, avulsas: 0, valor: 152.4, obs: '' });
  db.entradas.push({ data: addDias(hoje, -12), material: 'Insumo para Botton', pacotes: 1, avulsas: 0, valor: 78.99, obs: '' });

  // encomendas em volta de hoje
  const clientes = [['Heniane', '5399726014'], ['Marina', '53991112233'], ['Júlia', '53984445566'], ['Pedro', '53999887766'],
    ['Escola Aurora', '5332221100'], ['Camila', '53981234567'], ['Rafa', '53988776655'], ['Bruna', '53997654321'], ['Loja Ventania', '5332334455']];
  const pedidos = [
    [-12, 'Entregue', [[2, 'Caneca']]], [-6, 'Entregue', [[20, 'Imã']]], [-2, 'Pronta', [[1, 'Porta Chaves']]],
    [1, 'Pendente', [[1, 'Caneca']], 'Caneca rosa - "Lágrima das minas alunas"'], [2, 'Em produção', [[30, 'Botton'], [10, 'Adesivo Autoral Vinil']]],
    [4, 'Pendente', [[50, 'Imã']]], [6, 'Pronta', [[3, 'Chaveiro redondo'], [3, 'Chaveiro quadrado']]], [9, 'Pendente', [[12, 'Caneca']]],
    [15, 'Pendente', [[1, 'Vaso Grande'], [1, 'Cachepô']]], [22, 'Pendente', [[100, 'Imã'], [2, 'Quadrito']]], [-4, 'Cancelada', [[5, 'Isqueiro']]],
  ];
  pedidos.forEach(([dd, status, itens, obs], i) => {
    const [cliente, contato] = clientes[i % clientes.length];
    const its = itens.map(([qtd, nome]) => { const p = db.produtos.find((x) => x.nome === nome); return { qtd, nome, preco: p.preco }; });
    const total = its.reduce((s, x) => s + x.qtd * x.preco, 0);
    const eid = 'e' + i;
    db.encomendas.push({ id: eid, criada: Date.now() - (20 - dd) * 864e5, cliente, contato, entrega: addDias(hoje, dd), itens: its, total,
      sinal: status === 'Entregue' ? total : Math.round(total / 2), status, obs: obs || '', vendaId: '', atualizado: 1 });
    if (i % 3 === 0) db.encDet[eid] = { horario: '14:00', tipo: i % 2 ? 'Entrega' : 'Retirada', endereco: i % 2 ? 'Rua XV, 123' : '', prioridade: dd <= 2 ? 'Alta' : '', notas: '' };
  });
  return db;
}

const carregar = () => local.get('demo.db', null) || semear();
const gravar = (db) => local.set('demo.db', db);
export function resetarDemo() { localStorage.removeItem('painel.demo.db'); localStorage.removeItem('painel.demo.estado'); }

/* ---------- Cálculos que na planilha são fórmulas ---------- */
const low = (s) => String(s || '').trim().toLowerCase();
function calcular(db) {
  const mats = db.materiais.map((m) => ({ ...m, custoUnit: m.custoTotal ? m.custoTotal / (m.qtdPacote || 1) : 0 }));
  const custoMat = Object.fromEntries(mats.map((m) => [low(m.nome), m.custoUnit]));
  const receitas = db.receitas.map((r, i) => {
    const fracao = r.usa > 0 ? r.usa : r.rende > 0 ? 1 / r.rende : 0;
    const okP = db.produtos.some((p) => !p.excluido && low(p.nome) === low(r.produto));
    const okM = custoMat[low(r.material)] !== undefined;
    return { linha: i + 2, produto: r.produto, material: r.material, rende: r.rende || null, usa: r.usa || null, fracao,
      custo: fracao * (custoMat[low(r.material)] || 0),
      situacao: !okP ? '⚠ produto não está na Base' : !okM ? '⚠ material não está na aba Materiais' : !fracao ? '⚠ falta quanto rende/usa' : '✓' };
  });
  const custos = {};
  db.produtos.filter((p) => !p.excluido).forEach((p) => { custos[p.nome] = receitas.filter((r) => low(r.produto) === low(p.nome)).reduce((s, r) => s + r.custo, 0); });
  const produzido = {}, vendido = {};
  db.producao.forEach((p) => { produzido[low(p.produto)] = (produzido[low(p.produto)] || 0) + p.qtd; });
  db.vendas.forEach((v) => { vendido[low(v.produto)] = (vendido[low(v.produto)] || 0) + v.qtd; });
  const entradas = {}, consumo = {};
  db.entradas.forEach((e) => {
    const m = mats.find((x) => low(x.nome) === low(e.material));
    entradas[low(e.material)] = (entradas[low(e.material)] || 0) + e.pacotes * (m ? m.qtdPacote : 1) + (e.avulsas || 0);
  });
  receitas.forEach((r) => { consumo[low(r.material)] = (consumo[low(r.material)] || 0) + r.fracao * (produzido[low(r.produto)] || 0); });
  const materiais = mats.map((m, i) => {
    const k = low(m.nome), est = (entradas[k] || 0) - (consumo[k] || 0);
    const min = db.minimos[m.nome];
    const status = Math.round(est * 1e6) < 0 ? '🔴 Negativo' : Math.round(est * 1e6) === 0 ? '🔴 Zerado' : min !== undefined && min !== null && est < min ? '🟡 Baixo' : '🟢 OK';
    return { linha: i + 3, nome: m.nome, unidade: m.unidade, custoTotal: m.custoTotal, custoUnit: m.custoUnit, link: m.link || '', qtdPacote: m.qtdPacote,
      entradas: entradas[k] || 0, consumido: consumo[k] || 0, estoque: est, minimo: min ?? null, status, valor: est * m.custoUnit };
  });
  const estMat = Object.fromEntries(materiais.map((m) => [low(m.nome), m.estoque]));
  const produtosEstoque = db.produtos.filter((p) => !p.excluido).map((p) => {
    const k = low(p.nome), rec = receitas.filter((r) => low(r.produto) === k && r.fracao > 0);
    let pode = null, gargalo = '';
    if (rec.length) {
      pode = Infinity;
      rec.forEach((r) => { const q = Math.floor(Math.max(estMat[low(r.material)] || 0, 0) / r.fracao); if (q < pode) { pode = q; gargalo = r.material; } });
    }
    const aj = db.ajustes[p.nome] || 0;
    const em = (produzido[k] || 0) - (vendido[k] || 0) + aj;
    return { nome: p.nome, produzido: produzido[k] || 0, vendido: vendido[k] || 0, emEstoque: em, podeFabricar: pode, gargalo,
      custo: custos[p.nome] || 0, valor: em * (custos[p.nome] || 0), ajuste: aj };
  });
  return {
    custos,
    dados: {
      tz: 'America/Sao_Paulo', materiais, produtosEstoque, receitas,
      entradas: db.entradas.map((e, i) => ({ linha: i + 2, ...e, unidades: e.pacotes * ((mats.find((m) => low(m.nome) === low(e.material)) || {}).qtdPacote || 1) + (e.avulsas || 0) })),
      producao: db.producao.map((p, i) => ({ linha: i + 2, ...p })),
      encDetalhes: db.encDet, aCadastrar: [],
    },
  };
}

function lww(lista, recebidos) {
  (recebidos || []).forEach((rec) => {
    let i = lista.findIndex((x) => x.id === rec.id);
    if (i < 0 && rec.nome) i = lista.findIndex((x) => x.nome && low(x.nome) === low(rec.nome));
    if (i < 0) lista.push({ ...rec });
    else if ((rec.atualizado || 0) > (lista[i].atualizado || 0)) lista[i] = { ...rec, id: lista[i].id };
  });
}

/* Simula o Apps Script (com uma pequena espera, para parecer de verdade). */
export async function demoChamar(p) {
  await new Promise((r) => setTimeout(r, 250));
  const db = carregar();
  const resp = (extra = {}) => { gravar(db); const c = calcular(db); return { ok: true, ...extra, custos: c.custos, dados: c.dados }; };
  switch (p.acao) {
    case 'painel': {
      const m = p.mudancas || {};
      lww(db.produtos, m.produtos); lww(db.combos, m.combos); lww(db.encomendas, m.encomendas);
      return resp({ produtos: db.produtos, combos: db.combos, encomendas: db.encomendas, vendas: db.vendas, cadastrados: [] });
    }
    case 'salvarMaterial': {
      const m = p.material;
      const i = m.nomeOriginal ? db.materiais.findIndex((x) => low(x.nome) === low(m.nomeOriginal)) : -1;
      const j = db.materiais.findIndex((x) => low(x.nome) === low(m.nome));
      if (j >= 0 && j !== i) throw new Error(`Já existe um material chamado "${m.nome}".`);
      const rec = { nome: m.nome, unidade: m.unidade, custoTotal: Number(m.custoTotal) || 0, qtdPacote: Number(m.qtdPacote) || 1, link: m.link === undefined ? (i >= 0 ? db.materiais[i].link : '') : m.link };
      if (i >= 0) {
        const antigo = db.materiais[i].nome;
        db.materiais[i] = rec;
        if (antigo !== m.nome) {
          db.receitas.forEach((r) => { if (r.material === antigo) r.material = m.nome; });
          db.entradas.forEach((r) => { if (r.material === antigo) r.material = m.nome; });
          if (antigo in db.minimos) { db.minimos[m.nome] = db.minimos[antigo]; delete db.minimos[antigo]; }
        }
      } else db.materiais.push(rec);
      if (m.minimo !== undefined) { if (m.minimo === null || m.minimo === '') delete db.minimos[m.nome]; else db.minimos[m.nome] = Number(m.minimo); }
      return resp();
    }
    case 'salvarReceita': {
      db.receitas = db.receitas.filter((r) => low(r.produto) !== low(p.produto))
        .concat((p.linhas || []).filter((l) => l.material).map((l) => ({ produto: p.produto, material: l.material, rende: l.usa > 0 ? null : Number(l.rende) || null, usa: Number(l.usa) || null })));
      return resp({ produto: p.produto, problemas: 0 });
    }
    case 'entradaMP': {
      const e = p.entrada;
      db.entradas.push({ data: e.data || hojeISO(), material: e.material, pacotes: Number(e.pacotes) || 0, avulsas: Number(e.avulsas) || 0, valor: Number(e.valor) || 0, obs: e.obs || '' });
      if (e.atualizarCusto && e.pacotes > 0 && e.valor > 0) { const m = db.materiais.find((x) => low(x.nome) === low(e.material)); if (m) m.custoTotal = Math.round(e.valor / e.pacotes * 100) / 100; }
      return resp();
    }
    case 'producao': {
      const x = p.producao;
      if (!db.produtos.some((q) => low(q.nome) === low(x.produto))) throw new Error(`O produto "${x.produto}" não está na Base de produtos.`);
      db.producao.push({ data: x.data || hojeISO(), produto: x.produto, qtd: Number(x.qtd) || 0, obs: x.obs || '' });
      return resp();
    }
    case 'excluirLinha': {
      const lista = p.aba === 'producao' ? db.producao : db.entradas;
      const i = Number(p.linha) - 2;
      const nome = lista[i] && (lista[i].produto || lista[i].material);
      if (low(nome) !== low(p.nome)) throw new Error('A planilha mudou: atualize e tente de novo.');
      lista.splice(i, 1);
      return resp();
    }
    case 'ajusteEstoque': {
      if (p.valor === '' || p.valor === null) delete db.ajustes[p.produto]; else db.ajustes[p.produto] = Number(p.valor);
      return resp();
    }
    case 'encDetalhes': {
      const d = p.detalhes;
      db.encDet[d.id] = { horario: d.horario || '', tipo: d.tipo || '', endereco: d.endereco || '', prioridade: d.prioridade || '', notas: d.notas || '', atualizado: Date.now() };
      return resp();
    }
    case 'ping': return { ok: true, planilha: 'Demonstração', versao: 4 };
    default: throw new Error('Ação desconhecida: ' + p.acao);
  }
}
