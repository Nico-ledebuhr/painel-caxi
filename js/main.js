/* Painel Caxi — navegação, atalhos e sincronização automática */
import { cfg, S, aoMudar, sincronizar, sincronizando, syncEstado } from './store.js';
import { $, $$, iniciarTooltip, tempoAtras, toast } from './util.js';
import { renderDashboard } from './dashboard.js';
import { renderProdutos } from './produtos.js';
import { renderEstoque } from './estoque.js';
import { renderEncomendas, contarUrgentes, novaEncomenda, teclaCalendario } from './encomendas.js';
import { renderConexao } from './conexao.js';
import { iniciarMenu } from './menu.js';

export const VERSAO = '1.1.0';
const VIEWS = { dashboard: renderDashboard, encomendas: renderEncomendas, produtos: renderProdutos, estoque: renderEstoque, conexao: renderConexao };
const ORDEM = Object.keys(VIEWS);
let atual = '';

function viewDaUrl() { const v = location.hash.slice(1); return VIEWS[v] ? v : 'dashboard'; }

function render() {
  const v = viewDaUrl();
  const el = $('#view-' + v);
  // guarda foco/cursor (para não perder o que está sendo digitado numa busca quando os dados chegam)
  const ativo = document.activeElement;
  const foco = ativo && ativo.id && el.contains(ativo) ? { id: ativo.id, ini: ativo.selectionStart, fim: ativo.selectionEnd } : null;
  const rolagem = v === atual ? window.scrollY : 0;
  $$('.view').forEach((x) => x.classList.toggle('on', x === el));
  $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.view === v));
  const semDados = !cfg.demo && !syncEstado.ultima && v !== 'conexao';
  if (semDados) {
    el.innerHTML = cfg.url && cfg.token
      ? `<div class="carregando">${sincronizando() ? '⟳ Buscando os dados da planilha…' : `Não consegui buscar os dados.<br><small>${syncEstado.erro || ''}</small><br><br><button class="btn pri" id="tentar">Tentar de novo</button> <a class="btn" href="#conexao">Conexão</a>`}</div>`
      : '<div class="carregando">Conecte a planilha na aba <a href="#conexao">Conexão</a> (ou use o modo demonstração).</div>';
    const t = $('#tentar', el); if (t) t.onclick = () => sincronizar(false);
  } else {
    try { VIEWS[v](el); } catch (e) { console.error(e); el.innerHTML = `<div class="carregando">Erro ao montar a tela: ${e.message}</div>`; }
  }
  if (foco) { const i = document.getElementById(foco.id); if (i) { i.focus(); try { i.setSelectionRange(foco.ini, foco.fim); } catch { /* */ } } }
  if (v === atual) window.scrollTo(0, rolagem);
  atual = v;
  renderLateral();
}

function renderLateral() {
  const b = $('#btn-sync');
  b.classList.toggle('girando', sincronizando());
  b.classList.toggle('erro', !!syncEstado.erro);
  $('#sync-titulo').textContent = sincronizando() ? 'Sincronizando…' : syncEstado.erro ? 'Erro ao sincronizar' : 'Sincronizar';
  $('#sync-info').textContent = syncEstado.erro ? 'clique para tentar de novo' : 'última: ' + tempoAtras(syncEstado.ultima);
  b.title = syncEstado.erro || 'Sincronizar com a planilha (Ctrl+S)';
  $('#demo-flag').hidden = !cfg.demo;
  const u = contarUrgentes();
  $('#badge-enc').hidden = !u; $('#badge-enc').textContent = u; $('#badge-enc').title = 'Atrasadas ou para os próximos 2 dias';
  const est = S.dados.materiais.filter((m) => /Baixo|Negativo/.test(m.status)).length;
  $('#badge-est').hidden = !est; $('#badge-est').textContent = est; $('#badge-est').title = 'Matérias-primas abaixo do mínimo ou negativas';
}

let pend;
aoMudar(() => { clearTimeout(pend); pend = setTimeout(render, 30); });
window.addEventListener('hashchange', render);
let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (atual === 'dashboard') render(); }, 200); });

$('#btn-sync').addEventListener('click', () => sincronizar(false));
document.addEventListener('keydown', (e) => {
  const digitando = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $('#dlg').open;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('#dlg').open) sincronizar(false); return; }
  if (digitando || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-5]$/.test(e.key)) { location.hash = '#' + ORDEM[Number(e.key) - 1]; return; }
  if (e.key === '/') { const b = $('.view.on .busca'); if (b) { e.preventDefault(); b.focus(); } return; }
  if (atual === 'encomendas' && e.key.toLowerCase() === 'n') { e.preventDefault(); novaEncomenda(); return; }
  if (atual === 'encomendas' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) teclaCalendario(e.key);
});

iniciarTooltip();
const NOMES = { dashboard: ['📊', 'Dashboard'], encomendas: ['📅', 'Encomendas'], produtos: ['🎨', 'Produtos'], estoque: ['📦', 'Matéria-prima e estoque'], conexao: ['🔌', 'Conexão'] };
iniciarMenu((alvo, emDialogo) => {
  if (emDialogo) return [{ titulo: 'Janela', itens: [{ icone: '✕', rotulo: 'Fechar esta janela', tecla: 'Esc', acao: () => emDialogo.close() }] }];
  const busca = $('.view.on .busca');
  return [
    { titulo: 'Atalhos', itens: [
      { icone: '⟳', rotulo: 'Sincronizar agora', tecla: 'Ctrl+S', acao: () => sincronizar(false) },
      ...(busca ? [{ icone: '🔍', rotulo: 'Buscar', tecla: '/', acao: () => busca.focus() }] : []),
      { icone: '↻', rotulo: 'Recarregar o painel', tecla: 'F5', acao: () => location.reload() },
    ] },
    { titulo: 'Ir para', itens: ORDEM.filter((v) => v !== atual).map((v) => ({ icone: NOMES[v][0], rotulo: NOMES[v][1], tecla: String(ORDEM.indexOf(v) + 1), acao: () => { location.hash = '#' + v; } })) },
  ];
});
$('#versao').textContent = 'v' + VERSAO;
render();
sincronizar(true).then((ok) => { if (!ok && syncEstado.erro && !cfg.demo && cfg.url) toast(syncEstado.erro, 'erro'); });
// atualiza sozinho a cada 5 minutos com a janela aberta (pega vendas novas do PDV)
setInterval(() => { if (document.visibilityState === 'visible' && !$('#dlg').open) sincronizar(true); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - syncEstado.ultima > 60000) sincronizar(true); });
setInterval(renderLateral, 30000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
