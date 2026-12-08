/* Cálculos sobre as linhas da aba Vendas (uma linha por produto vendido). */
import { S, custoDe, combos, PAGAMENTOS } from './store.js';
import { cent, parseValor, addDias, difDias, dataDe, isoDe, norm } from './util.js';

const partes = (obs) => String(obs || '').split(' · ').map((s) => s.trim()).filter(Boolean);
export const pagamentoDe = (obs) => { const p = partes(obs)[0]; return PAGAMENTOS.includes(p) ? p : 'Não informado'; };
export const comboDe = (obs) => { const p = partes(obs).find((x) => /^Combo /.test(x)); return p ? p.slice(6) : ''; };
export const encomendaDe = (obs) => /encomenda/i.test(obs || '');
function descontoDe(obs) { const m = String(obs || '').match(/desc\.\s*(R\$\s*[\d.,]+)\s*na venda/i); return m ? parseValor(m[1]) : 0; }
const idVenda = (l) => l.venda || `${l.data}|${l.vendedor}|${l.local}`;

export function filtrar(linhas, { de, ate, local }) {
  return linhas.filter((l) => (!de || l.data >= de) && (!ate || l.data <= ate) && (!local || `${l.local} · ${l.cidade}` === local));
}

/* Custo unitário atual (Base de produtos). null = produto fora da Base. */
export function custoUnit(nome) { return custoDe(nome); }

export function resumo(linhas) {
  const vendas = new Map();
  let fat = 0, custo = 0, itens = 0, semCusto = 0;
  for (const l of linhas) {
    fat += l.total; itens += l.qtd;
    const c = custoUnit(l.produto);
    if (!c) semCusto += l.total; else custo += c * l.qtd;
    const k = idVenda(l);
    if (!vendas.has(k)) vendas.set(k, descontoDe(l.obs));
  }
  const n = vendas.size;
  const desc = [...vendas.values()].reduce((s, v) => s + v, 0);
  return { fat: cent(fat), custo: cent(custo), contrib: cent(fat - custo), margem: fat ? (fat - custo) / fat : NaN,
    vendas: n, itens, ticket: n ? fat / n : 0, descontos: cent(desc), semCusto: cent(semCusto),
    dias: new Set(linhas.map((l) => l.data)).size };
}

export function porProduto(linhas) {
  const m = new Map();
  for (const l of linhas) {
    const k = norm(l.produto);
    if (!m.has(k)) m.set(k, { nome: l.produto, qtd: 0, fat: 0, vendas: new Set() });
    const x = m.get(k); x.qtd += l.qtd; x.fat += l.total; x.vendas.add(idVenda(l));
  }
  const out = [...m.values()].map((x) => {
    const cu = custoUnit(x.nome);
    const custo = (cu || 0) * x.qtd;
    return { nome: x.nome, qtd: x.qtd, fat: cent(x.fat), custoUnit: cu, custo: cent(custo), contrib: cent(x.fat - custo),
      margem: x.fat ? (x.fat - custo) / x.fat : NaN, precoMedio: x.qtd ? x.fat / x.qtd : 0, vendas: x.vendas.size,
      semCusto: !cu, foraBase: cu === null };
  });
  const totC = out.reduce((s, x) => s + Math.max(x.contrib, 0), 0);
  out.forEach((x) => { x.parte = totC ? Math.max(x.contrib, 0) / totC : 0; });
  return out;
}

/* Agrupa por uma chave qualquer: faturamento, nº de vendas e ticket. */
export function porChave(linhas, f) {
  const m = new Map();
  for (const l of linhas) {
    const k = f(l);
    if (!m.has(k)) m.set(k, { nome: k, fat: 0, vendas: new Set(), itens: 0, dias: new Set() });
    const x = m.get(k); x.fat += l.total; x.vendas.add(idVenda(l)); x.itens += l.qtd; x.dias.add(l.data);
  }
  return [...m.values()].map((x) => ({ nome: x.nome, fat: cent(x.fat), vendas: x.vendas.size, itens: x.itens, dias: x.dias.size,
    ticket: x.vendas.size ? x.fat / x.vendas.size : 0 })).sort((a, b) => b.fat - a.fat);
}

/* Série por dia (ou semana/mês em períodos longos), com contribuição. */
export function serieTempo(linhas, de, ate) {
  if (!linhas.length) return { rotulos: [], fat: [], contrib: [], escala: 'dia' };
  de = de || linhas.reduce((a, l) => (l.data < a ? l.data : a), '9999');
  ate = ate || linhas.reduce((a, l) => (l.data > a ? l.data : a), '0000');
  const dias = difDias(de, ate) + 1;
  const escala = dias > 180 ? 'mes' : dias > 62 ? 'semana' : 'dia';
  const chave = (iso) => {
    if (escala === 'mes') return iso.slice(0, 7);
    if (escala === 'semana') { const d = dataDe(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDe(d); }
    return iso;
  };
  const baldes = new Map();
  for (let d = de; d <= ate; d = addDias(d, 1)) { const k = chave(d); if (!baldes.has(k)) baldes.set(k, { fat: 0, custo: 0 }); }
  for (const l of linhas) {
    const b = baldes.get(chave(l.data));
    if (!b) continue;
    b.fat += l.total; b.custo += (custoUnit(l.produto) || 0) * l.qtd;
  }
  // por dia: só os dias com venda (as feiras), senão o gráfico vira um monte de zeros
  const ks = [...baldes.keys()].filter((k) => escala !== 'dia' || baldes.get(k).fat !== 0);
  const rot = (k) => (escala === 'mes' ? k.slice(5, 7) + '/' + k.slice(2, 4) : k.slice(8, 10) + '/' + k.slice(5, 7));
  return { escala, chaves: ks, rotulos: ks.map(rot), fat: ks.map((k) => cent(baldes.get(k).fat)), contrib: ks.map((k) => cent(baldes.get(k).fat - baldes.get(k).custo)) };
}

/* Produtos comprados juntos (mesma venda). Linhas que vieram de um combo ficam de fora:
 * elas já estão juntas por causa do combo, não por escolha do cliente. */
export function compradosJuntos(linhas, minimo = 2) {
  const cestas = new Map();
  for (const l of linhas) {
    if (comboDe(l.obs)) continue;
    const k = idVenda(l);
    if (!cestas.has(k)) cestas.set(k, new Set());
    cestas.get(k).add(l.produto);
  }
  const N = cestas.size;
  const cont = new Map(), pares = new Map();
  let multi = 0;
  for (const c of cestas.values()) {
    const ps = [...c].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    ps.forEach((p) => cont.set(p, (cont.get(p) || 0) + 1));
    if (ps.length > 1) multi++;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const k = ps[i] + '\u0000' + ps[j];
      pares.set(k, (pares.get(k) || 0) + 1);
    }
  }
  const existentes = combos().map((c) => new Set(c.itens.map((i) => norm(i.nome))));
  const lista = [...pares.entries()].filter(([, n]) => n >= minimo).map(([k, n]) => {
    const [a, b] = k.split('\u0000');
    const ca = cont.get(a), cb = cont.get(b);
    const conf = Math.max(n / ca, n / cb);
    const [de, para] = n / ca >= n / cb ? [a, b] : [b, a];
    return { a, b, n, suporte: n / N, conf, de, para, lift: (n * N) / (ca * cb),
      jaCombo: existentes.some((s) => s.has(norm(a)) && s.has(norm(b))) };
  }).sort((x, y) => y.n - x.n || y.lift - x.lift);
  return { pares: lista, cestas: N, multi };
}

export function combosVendidos(linhas) {
  const m = new Map();
  for (const l of linhas) {
    const c = comboDe(l.obs);
    if (!c) continue;
    if (!m.has(c)) m.set(c, { nome: c, vendas: new Set(), fat: 0 });
    const x = m.get(c); x.vendas.add(idVenda(l)); x.fat += l.total;
  }
  return [...m.values()].map((x) => ({ nome: x.nome, vendas: x.vendas.size, fat: cent(x.fat) })).sort((a, b) => b.vendas - a.vendas);
}

export const locais = () => [...new Set(S.vendas.map((l) => `${l.local} · ${l.cidade}`))].sort();
