/* Gráficos leves em SVG/HTML (sem bibliotecas externas: funciona offline). */
import { esc, mostrarTip, esconderTip, brl } from './util.js';

/* Linha do tempo com 1+ séries no MESMO eixo (nunca dois eixos). Cruz + tooltip ao passar o mouse.
 * series: [{ nome, cor (css var), valores: [n...] }], rotulos: ['dd/mm', ...] */
export function linhaTempo(el, { rotulos, series, formato = brl, formatoEixo = formato, altura = 240, area = true }) {
  const W = Math.max(el.clientWidth || 600, 300), H = altura;
  const m = { t: 12, r: 16, b: 26, l: 64 };
  const n = rotulos.length;
  if (!n) { el.innerHTML = '<div class="vazio">Sem vendas no período.</div>'; return; }
  const todos = series.flatMap((s) => s.valores);
  let max = Math.max(0, ...todos), min = Math.min(0, ...todos);
  if (max === min) max = min + 1;
  const passo = escalaPasso((max - min) / 4);
  max = Math.ceil(max / passo) * passo; min = Math.floor(min / passo) * passo;
  const x = (i) => m.l + (n === 1 ? (W - m.l - m.r) / 2 : (i * (W - m.l - m.r)) / (n - 1));
  const y = (v) => m.t + ((max - v) * (H - m.t - m.b)) / (max - min);
  let g = '';
  for (let v = min; v <= max + 1e-9; v += passo) {
    g += `<line class="grid-l" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`;
    g += `<text class="eixo" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${esc(formatoEixo(v))}</text>`;
  }
  const cada = Math.max(1, Math.ceil(n / Math.floor((W - m.l - m.r) / 64)));
  rotulos.forEach((r, i) => { if (i % cada === 0 || i === n - 1) g += `<text class="eixo" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(r)}</text>`; });
  series.forEach((s, k) => {
    const pts = s.valores.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    if (area && k === 0) g += `<polygon points="${x(0)},${y(Math.max(min, 0))} ${pts} ${x(n - 1)},${y(Math.max(min, 0))}" fill="${s.cor}" opacity=".10"/>`;
    g += `<polyline points="${pts}" fill="none" stroke="${s.cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (n <= 40) s.valores.forEach((v, i) => { g += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${s.cor}" stroke="var(--surface)" stroke-width="2"/>`; });
  });
  g += `<line class="cross" id="cross" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>`;
  g += `<g id="pts"></g><rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/>`;
  const leg = series.length > 1 ? `<div class="legenda">${series.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div>` : '';
  el.innerHTML = `${leg}<div class="chart"><svg viewBox="0 0 ${W} ${H}" height="${H}">${g}</svg></div>`;
  const svg = el.querySelector('svg'), cross = svg.querySelector('#cross'), ptsG = svg.querySelector('#pts');
  const hit = svg.querySelector('.hit');
  hit.addEventListener('mousemove', (e) => {
    const b = svg.getBoundingClientRect();
    const px = ((e.clientX - b.left) / b.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (n - 1))));
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    ptsG.innerHTML = series.map((s) => `<circle cx="${x(i)}" cy="${y(s.valores[i])}" r="5" fill="${s.cor}" stroke="var(--surface)" stroke-width="2"/>`).join('');
    mostrarTip(`<b>${esc(rotulos[i])}</b>` + series.map((s) => `<div class="tl"><i style="background:${s.cor}"></i>${esc(s.nome)}: <b>${esc(formato(s.valores[i]))}</b></div>`).join(''), e.clientX, e.clientY);
  });
  hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); ptsG.innerHTML = ''; esconderTip(); });
}

function escalaPasso(bruto) {
  const p = 10 ** Math.floor(Math.log10(bruto || 1));
  const f = bruto / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

/* Barras horizontais (ranking). itens: [{ nome, valor, rotulo, sub, tip }] */
export function barras(itens, { rank = false, max: maxFixo } = {}) {
  if (!itens.length) return '<div class="vazio">Nada no período.</div>';
  const max = maxFixo || Math.max(...itens.map((i) => Math.abs(i.valor)), 1e-9);
  return `<div class="barras">${itens.map((it, k) => `
    <div class="barra ${rank ? 'rank' : ''}" ${it.prod ? `data-prod="${esc(it.prod)}"` : ""} ${it.tip ? `data-tip="${esc(it.tip)}"` : ''}>
      ${rank ? `<span class="pos">${k + 1}</span>` : ''}
      <span class="n" title="${esc(it.nome)}">${esc(it.nome)}</span>
      <span class="trilho"><span class="fill ${it.valor < 0 ? 'neg' : ''}" style="width:${(Math.abs(it.valor) / max) * 100}%"></span></span>
      <span class="v">${esc(it.rotulo)}${it.sub ? `<small class="muted">${esc(it.sub)}</small>` : ''}</span>
    </div>`).join('')}</div>`;
}

/* Colunas verticais (poucas categorias, ex.: dias da semana). itens: [{ nome, valor, rotulo, tip }] */
export function colunas(itens) {
  const max = Math.max(...itens.map((i) => i.valor), 1e-9);
  return `<div class="colunas">${itens.map((it) => `
    <div class="coluna" ${it.tip ? `data-tip="${esc(it.tip)}"` : ''}>
      <span class="cw"><span class="vl">${it.valor ? esc(it.rotulo) : ''}</span><span class="c" style="height:${(it.valor / max) * 86}%"></span></span>
      <span class="rl">${esc(it.nome)}</span>
    </div>`).join('')}</div>`;
}
