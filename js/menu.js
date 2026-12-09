/* Menu do clique direito: mostra ações do que está embaixo do mouse + atalhos gerais.
 * Em campos de texto (ou com texto selecionado) continua o menu normal (copiar/colar).
 * Shift + clique direito abre o menu do navegador. */
import { esc } from './util.js';

const provedores = [];
/* f(alvo: Element, evento) => [{ titulo?, itens: [{ rotulo, icone?, tecla?, acao, perigo?, desativado? }] }] */
export const aoMenu = (f) => provedores.push(f);

let menu;
function criar() {
  menu = document.createElement('div');
  menu.id = 'ctx';
  menu.className = 'ctx';
  menu.setAttribute('popover', 'manual'); // fica por cima até das janelas abertas
  menu.setAttribute('role', 'menu');
  document.body.appendChild(menu);
  menu.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function fecharMenu() { if (menu && menu.matches(':popover-open')) menu.hidePopover(); }

function mostrar(grupos, x, y) {
  if (!menu) criar();
  const acoes = [];
  menu.innerHTML = grupos.filter((g) => g.itens.length).map((g) => `<div class="ctx-g">
    ${g.titulo ? `<div class="ctx-t">${esc(g.titulo)}</div>` : ''}
    ${g.itens.map((it) => { acoes.push(it); return `<button type="button" role="menuitem" class="ctx-i ${it.perigo ? 'perigo' : ''}" data-i="${acoes.length - 1}" ${it.desativado ? 'disabled' : ''}>
      <span class="ctx-ic">${it.icone || ''}</span><span class="ctx-r">${esc(it.rotulo)}</span>${it.tecla ? `<kbd>${esc(it.tecla)}</kbd>` : ''}</button>`; }).join('')}
  </div>`).join('') + '<div class="ctx-rodape">Shift + clique direito: menu do navegador</div>';
  menu.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { fecharMenu(); acoes[Number(b.dataset.i)].acao(); }));
  menu.showPopover();
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
  menu.style.top = Math.max(4, y + h > window.innerHeight - 4 ? y - h : y) + 'px';
  const primeiro = menu.querySelector('.ctx-i:not([disabled])');
  if (primeiro) primeiro.focus({ preventScroll: true });
}

export function iniciarMenu(atalhosGerais) {
  document.addEventListener('contextmenu', (e) => {
    if (e.shiftKey) return; // menu do navegador
    const alvo = e.target;
    if (alvo.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') || String(window.getSelection() || '').trim()) return;
    e.preventDefault();
    const grupos = [];
    const emDialogo = alvo.closest('dialog');
    if (!emDialogo) for (const f of provedores) { try { const g = f(alvo, e); if (g) grupos.push(...g); } catch (err) { console.error(err); } }
    grupos.push(...atalhosGerais(alvo, emDialogo));
    mostrar(grupos, e.clientX, e.clientY);
  });
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) fecharMenu(); }, true);
  window.addEventListener('blur', fecharMenu);
  window.addEventListener('resize', fecharMenu);
  document.addEventListener('scroll', fecharMenu, true);
  document.addEventListener('keydown', (e) => {
    if (!menu || !menu.matches(':popover-open')) return;
    const itens = [...menu.querySelectorAll('.ctx-i:not([disabled])')];
    const i = itens.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMenu(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); itens[(i + 1) % itens.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); itens[(i - 1 + itens.length) % itens.length].focus(); }
  }, true);
}
