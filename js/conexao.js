/* Aba Conexão: URL do Apps Script, código de acesso, modo demonstração e instalação do script */
import { cfg, salvarCfg, chamar, sincronizar, trocarModo, syncEstado } from './store.js';
import { resetarDemo } from './demo.js';
import { $, esc, toast, tempoAtras, confirmar } from './util.js';

const TRECHO = `      default: {
        // Ações do Painel Caxi (desktop): ficam no arquivo "painel" do mesmo projeto do Apps Script.
        if (typeof painelAcao_ === 'function') { const r = painelAcao_(ss, body); if (r) return json_(r); }
        return json_({ ok: false, erro: 'Ação desconhecida. Atualize o script da planilha.' });
      }`;

export function renderConexao(el) {
  el.innerHTML = `
    <div class="head"><div><h1>Conexão com a planilha</h1><p>O painel usa o mesmo Apps Script e o mesmo código de acesso do PDV.</p></div></div>
    <div class="grid g2">
      <div class="card">
        <header><h2>Planilha</h2>${cfg.demo ? '<span class="tag warn">modo demonstração</span>' : syncEstado.erro ? '<span class="tag danger">com erro</span>' : syncEstado.ultima ? '<span class="tag ok">conectado</span>' : ''}</header>
        <div class="form">
          <label class="f c4">URL do App da Web (termina em /exec)<input type="url" id="c-url" value="${esc(cfg.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
          <label class="f c2">Código de acesso (TOKEN)<input type="password" id="c-token" value="${esc(cfg.token)}"></label>
          <div class="c2 row" style="align-self:end"><button class="btn" id="c-ver">Mostrar</button><button class="btn pri" id="c-salvar">Salvar e testar</button></div>
        </div>
        <p class="muted" style="font-size:12px">Copie a URL e o código da aba <b>Planilha</b> do PDV no celular. Última sincronização: ${tempoAtras(syncEstado.ultima)}.
          ${syncEstado.erro ? `<br><b style="color:var(--danger)">${esc(syncEstado.erro)}</b>` : ''}</p>
        <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
        <h2>Modo demonstração</h2>
        <p class="muted">Usa dados fictícios guardados só neste computador (com os nomes reais de produtos e materiais). Bom para testar sem mexer na planilha.</p>
        <div class="row">
          ${cfg.demo ? '<button class="btn" id="c-sair-demo">Usar a planilha de verdade</button>' : '<button class="btn" id="c-demo">Entrar no modo demonstração</button>'}
          <button class="btn perigo" id="c-reset" ${cfg.demo ? '' : 'hidden'}>Recomeçar dados de demonstração</button>
        </div>
      </div>

      <div class="card">
        <header><h2>Instalar o script do painel (uma vez)</h2></header>
        <ol class="passos">
          <li>Na planilha: <b>Extensões → Apps Script</b>.</li>
          <li>No arquivo do PDV (<i>Código.gs</i>), procure a linha<br><code>default: return json_({ ok: false, erro: 'Ação desconhecida…</code><br>e troque essa linha inteira por:
            <pre class="codigo" id="c-trecho">${esc(TRECHO)}</pre><button class="btn sm" data-copiar="c-trecho">Copiar trecho</button>
            <span class="muted" style="font-size:12px">(Não precisa apagar o resto nem trocar o TOKEN. Se você colar a versão nova do <i>apps-script.gs</i> do PDV, esse trecho já vem nela.)</span></li>
          <li>Clique no <b>＋</b> ao lado de "Arquivos" → <b>Script</b> → nome <b>painel</b>, apague o conteúdo e cole o código abaixo:
            <pre class="codigo" id="c-codigo">carregando…</pre><button class="btn sm" data-copiar="c-codigo">Copiar código do painel</button></li>
          <li>Salve (💾) e vá em <b>Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar</b>. A URL continua a mesma, e o PDV continua funcionando igual.</li>
        </ol>
      </div>
    </div>`;
  fetch('painel.gs').then((r) => r.text()).then((t) => { $('#c-codigo', el).textContent = t; }).catch(() => {});
  el.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => {
    navigator.clipboard.writeText($('#' + b.dataset.copiar, el).textContent).then(() => toast('Copiado', 'ok'), () => toast('Não consegui copiar', 'erro'));
  }));
  $('#c-ver', el).onclick = () => { const i = $('#c-token', el); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#c-salvar', el).onclick = async () => {
    cfg.url = $('#c-url', el).value.trim(); cfg.token = $('#c-token', el).value.trim();
    salvarCfg();
    if (cfg.demo) trocarModo(false);
    const b = $('#c-salvar', el); b.disabled = true; b.textContent = 'Testando…';
    try {
      const p = await chamar({ acao: 'ping' });
      toast(`Conectado à planilha "${p.planilha}"`, 'ok');
      const ok = await sincronizar(false);
      if (ok) location.hash = '#dashboard';
    } catch (e) { toast(e.message, 'erro'); }
    finally { b.disabled = false; b.textContent = 'Salvar e testar'; renderConexao(el); }
  };
  const dm = $('#c-demo', el);
  if (dm) dm.onclick = async () => { trocarModo(true); await sincronizar(true); location.hash = '#dashboard'; };
  const sd = $('#c-sair-demo', el);
  if (sd) sd.onclick = async () => {
    trocarModo(false);
    if (cfg.url && cfg.token) { await sincronizar(false); location.hash = '#dashboard'; } else { toast('Preencha a URL e o código de acesso.'); renderConexao(el); }
  };
  $('#c-reset', el).onclick = async () => {
    if (!confirmar('Apagar os dados de demonstração e gerar de novo?')) return;
    resetarDemo(); trocarModo(true); await sincronizar(true); toast('Dados de demonstração recriados', 'ok');
  };
}
