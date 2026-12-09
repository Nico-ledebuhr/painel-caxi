/* Estado do painel + sincronização com a planilha (mesmo protocolo do PDV: ação "painel" = "sync" + extras). */
import { local, toast, norm } from './util.js';
import { demoChamar } from './demo.js';

export const STATUS_ENC = ['Pendente', 'Em produção', 'Pronta', 'Entregue', 'Cancelada'];
export const STATUS_ABERTOS = ['Pendente', 'Em produção', 'Pronta'];
export const PAGAMENTOS = ['Pix', 'Dinheiro', 'Crédito', 'Débito'];

export const cfg = local.get('cfg', { url: '', token: '', demo: true });
export const salvarCfg = () => local.set('cfg', cfg);

const VAZIO = { produtos: [], combos: [], encomendas: [], custos: {}, vendas: [],
  dados: { materiais: [], produtosEstoque: [], receitas: [], entradas: [], producao: [], encDetalhes: {}, aCadastrar: [] } };
const chaveDados = () => (cfg.demo ? 'demo.estado' : 'estado');
export let S = Object.assign({}, VAZIO, local.get(chaveDados(), {}));
export const syncEstado = local.get('sync', { ultima: 0, erro: '' });
let ouvintes = [];
export const aoMudar = (f) => ouvintes.push(f);
const avisar = () => ouvintes.forEach((f) => f());
const persistir = () => { local.set(chaveDados(), S); local.set('sync', syncEstado); };

export function trocarModo(demo) {
  cfg.demo = demo; salvarCfg();
  S = Object.assign({}, VAZIO, local.get(chaveDados(), {}));
  syncEstado.ultima = 0; syncEstado.erro = '';
  avisar();
}

/* ---------- Consultas ---------- */
export const vivos = (l) => (l || []).filter((x) => !x.excluido);
export const produtos = () => vivos(S.produtos).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const combos = () => vivos(S.combos);
export const encomendas = () => vivos(S.encomendas);
export const prodPorNome = (n) => vivos(S.produtos).find((p) => norm(p.nome) === norm(n));
export const matPorNome = (n) => S.dados.materiais.find((m) => norm(m.nome) === norm(n));
export function custoDe(nome) {
  const k = Object.keys(S.custos || {}).find((x) => norm(x) === norm(nome));
  return k === undefined ? null : S.custos[k];
}
export const naBase = (nome) => custoDe(nome) !== null;
export const receitaDe = (nome) => S.dados.receitas.filter((r) => norm(r.produto) === norm(nome));
export const estoqueDe = (nome) => S.dados.produtosEstoque.find((p) => norm(p.nome) === norm(nome));
export const detalhesEnc = (id) => S.dados.encDetalhes[id] || {};
export const temReceita = (nome) => receitaDe(nome).length > 0;

/* ---------- Comunicação ---------- */
export async function chamar(payload) {
  if (cfg.demo) return demoChamar(payload);
  if (!cfg.url || !cfg.token) throw new Error('Conecte a planilha na aba Conexão.');
  if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec(\?.*)?$/.test(cfg.url)) {
    throw new Error('A URL precisa ser a do "App da Web" e terminar em /exec.');
  }
  let r;
  try { r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ token: cfg.token, ...payload }) }); }
  catch (e) { throw new Error(navigator.onLine ? 'A planilha não respondeu. Confira a URL e se a implantação está como "Qualquer pessoa".' : 'Sem internet agora.'); }
  const txt = await r.text();
  let j;
  try { j = JSON.parse(txt); } catch { throw new Error('Resposta inesperada do script. Confira a URL da implantação.'); }
  if (!j.ok && /Ação desconhecida/i.test(j.erro || '')) {
    throw new Error('A implantação da planilha ainda não tem o script do painel. Confira: o arquivo "painel" foi criado e salvo, a linha "default:" do Código.gs foi trocada, e foi feito Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar.');
  }
  if (!j.ok) throw new Error(j.erro || 'Erro no script');
  if (payload.acao === 'painel' && !j.dados) throw new Error('O script da planilha ainda não tem o arquivo "painel". Veja a aba Conexão.');
  return j;
}

/* ---------- Sincronização ---------- */
const semPrivado = (r) => { const o = { ...r }; delete o._sujo; return o; };
let rodando = null;
let timer;
export const sincronizando = () => !!rodando;

export function sincronizar(silencioso = true) {
  if (rodando) return rodando.then(() => sincronizar(silencioso)); // termina a atual e roda de novo com o que mudou
  rodando = (async () => {
    avisar();
    const enviados = {
      produtos: S.produtos.filter((r) => r._sujo).map(semPrivado),
      combos: S.combos.filter((r) => r._sujo).map(semPrivado),
      encomendas: S.encomendas.filter((r) => r._sujo).map(semPrivado),
    };
    try {
      const j = await chamar({ acao: 'painel', mudancas: enviados, de: '2000-01-01' });
      aplicarServidor(j, enviados);
      syncEstado.ultima = Date.now(); syncEstado.erro = '';
      if (j.cadastrados && j.cadastrados.length) toast('Incluídos na Base de produtos: ' + j.cadastrados.join(', '), 'ok');
      if (!silencioso) toast('Sincronizado com a planilha', 'ok');
      return true;
    } catch (e) {
      syncEstado.erro = e.message;
      if (!silencioso) toast(e.message, 'erro');
      return false;
    } finally {
      persistir();
      rodando = null;
      avisar();
    }
  })();
  return rodando;
}
export function agendarSync(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => sincronizar(true), ms); }

function aplicarServidor(j, enviados) {
  const mesclar = (localL, servidor, nome) => {
    const enviadoEm = Object.fromEntries((enviados[nome] || []).map((r) => [r.id, r.atualizado]));
    const aindaSujos = localL.filter((r) => r._sujo && !(r.id in enviadoEm && enviadoEm[r.id] === r.atualizado));
    const out = (servidor || []).filter((r) => !r.excluido).map((r) => ({ ...r, _sujo: false }));
    for (const s of aindaSujos) {
      const i = out.findIndex((r) => r.id === s.id || (nome !== 'encomendas' && r.nome && s.nome && norm(r.nome) === norm(s.nome)));
      if (i >= 0) out[i] = { ...s, id: out[i].id }; else out.push(s);
    }
    return out;
  };
  S.produtos = mesclar(S.produtos, j.produtos, 'produtos');
  S.combos = mesclar(S.combos, j.combos, 'combos');
  S.encomendas = mesclar(S.encomendas, j.encomendas, 'encomendas');
  S.custos = j.custos || {};
  S.vendas = j.vendas || [];
  S.dados = Object.assign({}, VAZIO.dados, j.dados || {});
}

/* Salva um produto/combo/encomenda (vale a alteração mais recente, igual ao PDV) e sincroniza. */
export function salvarRegistro(tabela, rec) {
  rec.atualizado = Date.now(); rec._sujo = true;
  const l = S[tabela];
  const i = l.findIndex((x) => x.id === rec.id);
  if (i >= 0) l[i] = rec; else l.push(rec);
  persistir(); avisar();
  return sincronizar(true);
}

/* Escritas diretas na planilha (materiais, receitas, entradas, produção...). Devolve a resposta. */
export async function escrever(acao, dados) {
  const j = await chamar({ acao, ...dados });
  if (j.dados) S.dados = Object.assign({}, VAZIO.dados, j.dados);
  persistir(); avisar();
  // custos mudam quando receitas/materiais mudam: busca de novo (rápido no modo demo)
  if (['salvarReceita', 'salvarMaterial', 'entradaMP'].includes(acao)) await sincronizar(true);
  return j;
}
