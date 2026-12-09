/* Utilidades gerais do Painel Caxi */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const cent = (v) => Math.round((Number(v) || 0) * 100) / 100;
export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const num2 = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const numBR = (v, max = 2) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: max });
export const pct = (v, casas = 0) => (isFinite(v) ? (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: casas }) + '%' : '—');
/* R$ compacto para eixos: R$ 950 / R$ 1,2 mil */
export function brlK(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return 'R$ ' + numBR(v / 1e6, 1) + ' mi';
  if (a >= 1e4) return 'R$ ' + numBR(v / 1e3, 0) + ' mil';
  if (a >= 1e3) return 'R$ ' + numBR(v / 1e3, 1) + ' mil';
  return 'R$ ' + numBR(v, 0);
}
export function parseValor(s) {
  if (typeof s === 'number') return s;
  s = String(s ?? '').trim().replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Datas (sempre 'aaaa-mm-dd' no fuso local) ---------- */
const z = (n) => String(n).padStart(2, '0');
export const isoDe = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const hojeISO = () => isoDe(new Date());
export const dataDe = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
export const addDias = (iso, n) => { const d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
export const difDias = (a, b) => Math.round((dataDe(b) - dataDe(a)) / 864e5);
export const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
export const DIAS_SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const dataCurta = (iso) => { const d = dataDe(iso); return `${DIAS_SEM[d.getDay()]} ${z(d.getDate())}/${z(d.getMonth() + 1)}`; };
export function quando(iso) {
  if (!iso) return 'sem data';
  const n = difDias(hojeISO(), iso);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1 && n < 7) return `em ${n} dias`;
  if (n < 0) return `há ${-n} dias`;
  return dataCurta(iso);
}
export function tempoAtras(ms) {
  if (!ms) return 'nunca';
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/* ---------- Armazenamento local (prefixo próprio: não mistura com o PDV) ---------- */
export const local = {
  get(k, def) { try { const v = localStorage.getItem('painel.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('painel.' + k, JSON.stringify(v)); } catch (e) { toast('Não consegui salvar no computador: ' + e.message, 'erro'); } },
};

/* ---------- Avisos ---------- */
export function toast(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), tipo === 'erro' ? 7000 : 3500);
}

/* ---------- Diálogo ---------- */
const dlg = () => document.getElementById('dlg');
const pilha = []; // diálogos abertos por cima do principal (ex.: nova matéria-prima por cima do produto)
/* abre um diálogo; html já com <header>, .corpo e <footer>. Retorna o elemento.
 * Se já houver um aberto, o novo abre POR CIMA dele (o de baixo continua como estava). */
export function abrirDialogo(html, { largo = false } = {}) {
  let d = dlg();
  if (d.open) {
    d = document.createElement('dialog');
    document.body.appendChild(d);
    pilha.push(d);
    d.addEventListener('close', () => { pilha.splice(pilha.indexOf(d), 1); d.remove(); });
  }
  d.className = 'dlg' + (largo ? ' largo' : '');
  d.innerHTML = `<div class="corpo-wrap">${html}</div>`;
  d.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', () => d.close()));
  if (!d.open) d.showModal();
  const f = d.querySelector('input:not([type=checkbox]), select, textarea');
  if (f) setTimeout(() => f.focus(), 30);
  return d;
}
/* fecha o diálogo de cima */
export function fecharDialogo() { const d = pilha.length ? pilha[pilha.length - 1] : dlg(); if (d.open) d.close(); }
export const dialogoAberto = () => dlg().open;
export function cabDialogo(titulo, extra = '') {
  return `<header><h2>${esc(titulo)}</h2>${extra}<button type="button" class="btn ghost x" data-fechar title="Fechar (Esc)">✕</button></header>`;
}
export function confirmar(msg) { return window.confirm(msg); }

/* ---------- Tooltip global: qualquer elemento com data-tip (HTML) ---------- */
export function iniciarTooltip() {
  const tip = document.getElementById('tip');
  document.addEventListener('mousemove', (e) => {
    const alvo = e.target.closest('[data-tip]');
    if (!alvo) { if (!tip.hidden && !tip.dataset.fixo) tip.hidden = true; return; }
    mostrarTip(alvo.dataset.tip, e.clientX, e.clientY);
  });
}
export function mostrarTip(html, x, y) {
  const tip = document.getElementById('tip');
  tip.innerHTML = html;
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let l = x + 14, t = y + 14;
  if (l + w > window.innerWidth - 8) l = x - w - 14;
  if (t + h > window.innerHeight - 8) t = y - h - 14;
  tip.style.left = l + 'px'; tip.style.top = t + 'px';
}
export const esconderTip = () => { document.getElementById('tip').hidden = true; };

/* ---------- Diversos ---------- */
export function soma(lista, f) { return lista.reduce((s, x) => s + (Number(f(x)) || 0), 0); }
export function agrupar(lista, chave) {
  const m = new Map();
  for (const x of lista) { const k = chave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
export function ordenarPor(lista, f, desc = true) {
  return lista.slice().sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); });
}
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function baixar(nome, conteudo, tipo = 'text/plain') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function linkWhats(contato, msg) {
  let tel = String(contato || '').replace(/\D/g, '');
  if (!tel) return '';
  if (tel.length <= 11) tel = '55' + tel;
  return `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
}
/* Tabela ordenável: estado guardado por chave */
const ordens = {};
export function thOrd(id, campo, rotulo, cls = '') {
  const o = ordens[id] || {};
  return `<th class="ord ${cls} ${o.campo === campo ? 'on' + (o.asc ? ' asc' : '') : ''}" data-ord="${id}:${campo}">${rotulo}</th>`;
}
export function ordem(id, padrao, asc = false) { if (!ordens[id]) ordens[id] = { campo: padrao, asc }; return ordens[id]; }
export function ligarOrdenacao(raiz, rerender) {
  raiz.querySelectorAll('th[data-ord]').forEach((th) => th.addEventListener('click', () => {
    const [id, campo] = th.dataset.ord.split(':');
    const o = ordens[id] || {};
    ordens[id] = { campo, asc: o.campo === campo ? !o.asc : false };
    rerender();
  }));
}
export function aplicarOrdem(lista, id, campos) {
  const o = ordens[id];
  if (!o || !campos[o.campo]) return lista;
  const f = campos[o.campo];
  return lista.slice().sort((a, b) => {
    const x = f(a), y = f(b);
    const c = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : (x ?? -Infinity) - (y ?? -Infinity);
    return o.asc ? c : -c;
  });
}
