/**
 * Painel Caxi (desktop) — arquivo EXTRA do Apps Script da planilha.
 *
 * Como instalar (uma vez):
 *   Extensões > Apps Script > "+" ao lado de Arquivos > Script > nome: painel > cole este código > salvar.
 *   Depois: Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar (a URL não muda).
 *
 * Este arquivo NÃO substitui o código do PDV (Código.gs): só acrescenta ações novas.
 * O doPost do PDV chama painelAcao_() para as ações que ele não conhece.
 * Usa as funções e constantes do Código.gs (TABELAS, base_, blocoBase_, cadastrarNovos_ ...).
 */
const PAINEL_VERSAO = 1;
const ABA_ENC_DET = 'Encomendas Detalhes';
const CAB_ENC_DET = ['ID da encomenda', 'Horário', 'Retirada / Entrega', 'Endereço', 'Prioridade', 'Anotações internas', 'Atualizado em'];

function painelAcao_(ss, body) {
  switch (body.acao) {
    case 'painel': return painelTudo_(ss, body);
    case 'salvarMaterial': return painelEscrita_(ss, () => pnSalvarMaterial_(ss, body.material || {}));
    case 'salvarReceita': return painelEscrita_(ss, () => pnSalvarReceita_(ss, body.produto, body.linhas || []));
    case 'entradaMP': return painelEscrita_(ss, () => pnEntradaMP_(ss, body.entrada || {}));
    case 'producao': return painelEscrita_(ss, () => pnProducao_(ss, body.producao || {}));
    case 'excluirLinha': return painelEscrita_(ss, () => pnExcluirLinha_(ss, body));
    case 'ajusteEstoque': return painelEscrita_(ss, () => pnAjusteEstoque_(ss, body.produto, body.valor));
    case 'encDetalhes': return painelEscrita_(ss, () => pnEncDetalhes_(ss, body.detalhes || {}));
    default: return null;
  }
}

/* Escreve, recalcula e devolve os dados atualizados (uma ida e volta só). */
function painelEscrita_(ss, fn) {
  const r = fn() || {};
  SpreadsheetApp.flush();
  return Object.assign({ ok: true, dados: painelDados_(ss) }, r);
}

/* Mesma sincronização do PDV (ação "sync") + tudo o que o painel precisa. */
function painelTudo_(ss, body) {
  const mud = body.mudancas || {};
  const doApp = (mud.produtos || []).filter(p => p && !p.excluido).map(p => ({ id: p.id, nome: p.nome }));
  const cadastrados = cadastrarMateriaisSeguro_(ss).concat(cadastrarNovosSeguro_(ss, doApp));
  moverCadastradas_(ss);
  const res = sincronizar_(ss, mud);
  res.cadastrados = cadastrados;
  res.vendas = listarVendas_(ss, body.de, body.ate).linhas;
  res.dados = painelDados_(ss);
  res.painel = PAINEL_VERSAO;
  return res;
}

/* ---------- Leitura ---------- */
function painelDados_(ss) {
  const tz = ss.getSpreadsheetTimeZone();
  const iso = (v) => (v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || ''));
  const out = { tz, materiais: [], produtosEstoque: [], receitas: [], entradas: [], producao: [], encDetalhes: {}, aCadastrar: [] };

  // Materiais (linhas dentro da faixa usada pelas fórmulas) + colunas do Estoque
  const bm = blocoMateriais_(ss);
  const shM = ss.getSheetByName(ABA_MATERIAIS);
  const nM = bm.fim - bm.ini + 1;
  const rgM = shM.getRange(bm.ini, 1, nM, 7);
  const vM = rgM.getValues();
  const links = shM.getRange(bm.ini, 5, nM, 1).getRichTextValues();
  const est = pnEstoqueMateriais_(ss);
  vM.forEach((r, i) => {
    const nome = String(r[0]).trim();
    if (!nome) return;
    const e = est[nome.toLowerCase()] || {};
    const rt = links[i][0];
    out.materiais.push({
      linha: bm.ini + i, nome, unidade: String(r[1]), custoTotal: num_(r[2]), custoUnit: num_(r[3]),
      link: (rt && rt.getLinkUrl()) || (/^https?:/i.test(String(r[4])) ? String(r[4]) : ''),
      qtdPacote: num_(r[6]) || 1, entradas: num_(e.entradas), consumido: num_(e.consumido), estoque: num_(e.estoque),
      minimo: e.minimo === '' || e.minimo === undefined ? null : num_(e.minimo), status: String(e.status || ''), valor: num_(e.valor),
    });
  });

  // Produtos no Estoque
  const shE = ss.getSheetByName(ABA_ESTOQUE);
  const hProd = pnLinhaTitulo_(shE, 'Produto');
  if (hProd) {
    const b = blocoBase_(ss.getSheetByName(ABA_BASE));
    const n = b.fim - b.ini + 1;
    shE.getRange(hProd + 1, 1, n, 9).getValues().forEach((r) => {
      const nome = String(r[0]).trim();
      if (!nome) return;
      out.produtosEstoque.push({ nome, produzido: num_(r[1]), vendido: num_(r[2]), emEstoque: num_(r[3]),
        podeFabricar: typeof r[4] === 'number' ? r[4] : null, gargalo: String(r[5] || ''), custo: num_(r[6]),
        valor: num_(r[7]), ajuste: num_(r[8]) });
    });
  }

  // Receitas
  const shR = ss.getSheetByName(ABA_RECEITAS);
  if (shR && shR.getLastRow() >= 2) {
    shR.getRange(2, 1, shR.getLastRow() - 1, 7).getValues().forEach((r, i) => {
      if (!String(r[0]).trim() && !String(r[1]).trim()) return;
      out.receitas.push({ linha: i + 2, produto: String(r[0]).trim(), material: String(r[1]).trim(), rende: num_(r[2]) || null,
        usa: num_(r[3]) || null, fracao: num_(r[4]), custo: num_(r[5]), situacao: String(r[6] || '') });
    });
  }

  // Entradas MP e Produção (histórico)
  const shEn = ss.getSheetByName(ABA_ENTRADAS);
  const ultEn = pnUltimaLinha_(shEn, 2);
  if (ultEn >= 2) {
    shEn.getRange(2, 1, ultEn - 1, 7).getValues().forEach((r, i) => {
      if (!String(r[1]).trim()) return;
      out.entradas.push({ linha: i + 2, data: iso(r[0]), material: String(r[1]).trim(), pacotes: num_(r[2]), avulsas: num_(r[3]),
        unidades: num_(r[4]), valor: num_(r[5]), obs: String(r[6] || '') });
    });
  }
  const shP = ss.getSheetByName(ABA_PRODUCAO);
  const ultP = pnUltimaLinha_(shP, 2);
  if (ultP >= 2) {
    shP.getRange(2, 1, ultP - 1, 4).getValues().forEach((r, i) => {
      if (!String(r[1]).trim()) return;
      out.producao.push({ linha: i + 2, data: iso(r[0]), produto: String(r[1]).trim(), qtd: num_(r[2]), obs: String(r[3] || '') });
    });
  }

  // Detalhes extras das encomendas
  const shD = ss.getSheetByName(ABA_ENC_DET);
  if (shD && shD.getLastRow() >= 2) {
    shD.getRange(2, 1, shD.getLastRow() - 1, CAB_ENC_DET.length).getValues().forEach((r) => {
      const id = String(r[0]).trim();
      if (!id) return;
      out.encDetalhes[id] = { horario: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'HH:mm') : String(r[1] || ''),
        tipo: String(r[2] || ''), endereco: String(r[3] || ''), prioridade: String(r[4] || ''), notas: String(r[5] || ''),
        atualizado: ms_(r[6]) };
    });
  }

  // Vendas a cadastrar (produtos fora da Base)
  const shC = ss.getSheetByName(ABA_A_CADASTRAR);
  if (shC && shC.getLastRow() >= 2) {
    shC.getRange(2, 1, shC.getLastRow() - 1, 7).getValues().forEach((r) => {
      if (String(r[3]).trim()) out.aCadastrar.push({ data: iso(r[0]), produto: String(r[3]).trim(), qtd: num_(r[4]), total: num_(r[6]) });
    });
  }
  return out;
}

function pnLinhaTitulo_(sh, titulo) {
  if (!sh || sh.getLastRow() < 1) return 0;
  const col = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0]).trim());
  return col.indexOf(titulo) + 1;
}

/* Estoque > seção de matéria prima, por nome de material (minúsculo). */
function pnEstoqueMateriais_(ss) {
  const sh = ss.getSheetByName(ABA_ESTOQUE);
  const h = pnLinhaTitulo_(sh, 'Material');
  const out = {};
  if (!h) return out;
  const bm = blocoMateriais_(ss);
  const n = bm.fim - bm.ini + 1;
  sh.getRange(h + 1, 1, n, 10).getValues().forEach((r, i) => {
    const nome = String(r[0]).trim().toLowerCase();
    if (nome) out[nome] = { linha: h + 1 + i, entradas: r[3], consumido: r[4], estoque: r[5], minimo: r[7], status: r[8], valor: r[9] };
  });
  return out;
}

/* Última linha com algo na coluna col (as abas têm ARRAYFORMULA, então getLastRow não serve). */
function pnUltimaLinha_(sh, col) {
  if (!sh || sh.getMaxRows() < 2) return 1;
  const v = sh.getRange(1, col, sh.getMaxRows(), 1).getValues();
  for (let i = v.length - 1; i >= 1; i--) if (String(v[i][0]).trim() !== '') return i + 1;
  return 1;
}

/* ---------- Materiais ---------- */
function pnSalvarMaterial_(ss, m) {
  const nome = String(m.nome || '').trim();
  if (!nome) throw new Error('Material sem nome.');
  const orig = String(m.nomeOriginal || '').trim();
  const bm = blocoMateriais_(ss);
  const shM = ss.getSheetByName(ABA_MATERIAIS);
  const nomes = shM.getRange(bm.ini, 1, bm.fim - bm.ini + 1, 1).getValues().map(r => String(r[0]).trim().toLowerCase());
  const iOrig = orig ? nomes.indexOf(orig.toLowerCase()) : -1;
  const iNovo = nomes.indexOf(nome.toLowerCase());
  if (iNovo >= 0 && iNovo !== iOrig) throw new Error('Já existe um material chamado "' + nome + '".');
  if (orig && iOrig < 0) throw new Error('Não achei o material "' + orig + '" na aba Materiais.');

  let linha;
  if (iOrig >= 0) {
    linha = bm.ini + iOrig;
    shM.getRange(linha, 1, 1, 3).setValues([[nome, m.unidade || '', num_(m.custoTotal) || '']]);
    shM.getRange(linha, 7).setValue(num_(m.qtdPacote) || 1);
    if (orig !== nome) { // renomear: mesma lógica do onEdit (que não roda quando o script escreve)
      [[ABA_RECEITAS, 2], [ABA_ENTRADAS, 2]].forEach(([aba, col]) => {
        const s = ss.getSheetByName(aba);
        if (s && s.getLastRow() > 0) s.getRange(1, col, s.getLastRow(), 1).createTextFinder(orig).matchEntireCell(true).replaceAllWith(nome);
      });
      const cab = ss.getSheetByName(ABA_BASE).getRange(2, COL_MAT + iOrig);
      if (!cab.getFormula()) cab.setValue(nome);
    }
  } else {
    // novo: escreve logo abaixo da lista e deixa o cadastro do PDV colocar dentro das faixas
    // primeira linha vazia logo abaixo da lista (o cadastro do PDV olha até 20 linhas abaixo)
    const abaixo = shM.getRange(bm.fim + 1, 1, 20, 1).getValues();
    const i0 = abaixo.findIndex(r => !String(r[0]).trim());
    if (i0 < 0) throw new Error("Não há linha vazia logo abaixo da lista da aba Materiais.");
    const l = bm.fim + 1 + i0;
    shM.getRange(l, 1, 1, 3).setValues([[nome, m.unidade || '', num_(m.custoTotal) || '']]);
    shM.getRange(l, 7).setValue(num_(m.qtdPacote) || 1);
    const novos = cadastrarMateriais_(ss);
    if (novos.map(s => s.toLowerCase()).indexOf(nome.toLowerCase()) < 0) throw new Error('Não consegui incluir o material na faixa da planilha.');
    const bm2 = blocoMateriais_(ss);
    const nomes2 = shM.getRange(bm2.ini, 1, bm2.fim - bm2.ini + 1, 1).getValues().map(r => String(r[0]).trim().toLowerCase());
    linha = bm2.ini + nomes2.indexOf(nome.toLowerCase());
  }

  // Link (🔗 clicável)
  const cel = shM.getRange(linha, 5);
  if (m.link) cel.setRichTextValue(SpreadsheetApp.newRichTextValue().setText('🔗').setLinkUrl(String(m.link)).build());
  else if (m.link === '') cel.clearContent();

  // Mínimo (aba Estoque)
  SpreadsheetApp.flush();
  if (m.minimo !== undefined) {
    const e = pnEstoqueMateriais_(ss)[nome.toLowerCase()];
    if (e) ss.getSheetByName(ABA_ESTOQUE).getRange(e.linha, 8).setValue(m.minimo === null || m.minimo === '' ? '' : num_(m.minimo));
  }
  return { material: nome };
}

/* ---------- Receitas: troca todas as linhas de um produto ---------- */
function pnSalvarReceita_(ss, produto, linhas) {
  produto = String(produto || '').trim();
  if (!produto) throw new Error('Receita sem produto.');
  if (!nomeNaBase_(base_(ss), produto)) cadastrarNovos_(ss, [{ nome: produto }]);
  const nomeBase = nomeNaBase_(base_(ss), produto) || produto;
  let sh = ss.getSheetByName(ABA_RECEITAS);
  if (!sh) { criarReceitas_(ss); sh = ss.getSheetByName(ABA_RECEITAS); }
  const ult = pnUltimaLinha_(sh, 1);
  const atuais = ult >= 2 ? sh.getRange(2, 1, ult - 1, 4).getValues() : [];
  const alvo = nomeBase.toLowerCase();
  const ficam = atuais.filter(r => (String(r[0]).trim() || String(r[1]).trim()) && String(r[0]).trim().toLowerCase() !== alvo);
  const novas = (linhas || []).filter(l => l && String(l.material || '').trim()).map(l => {
    const usa = num_(l.usa), rende = num_(l.rende);
    return [nomeBase, String(l.material).trim(), usa > 0 ? '' : (rende || ''), usa > 0 ? usa : ''];
  });
  const todas = ficam.concat(novas);
  if (atuais.length) sh.getRange(2, 1, atuais.length, 4).clearContent();
  if (todas.length) sh.getRange(2, 1, todas.length, 4).setValues(todas);
  const r = aplicarReceitas_(ss);
  return { produto: nomeBase, problemas: r.problemas };
}

/* ---------- Entradas MP / Produção ---------- */
function pnEntradaMP_(ss, e) {
  const sh = ss.getSheetByName(ABA_ENTRADAS);
  const material = String(e.material || '').trim();
  if (!material) throw new Error('Escolha o material.');
  const l = pnUltimaLinha_(sh, 2) + 1;
  if (l > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  const tz = ss.getSpreadsheetTimeZone();
  sh.getRange(l, 1, 1, 4).setValues([[data_(e.data || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), tz), material,
    num_(e.pacotes) || '', num_(e.avulsas) || '']]);
  sh.getRange(l, 6, 1, 2).setValues([[num_(e.valor) || '', e.obs || '']]);
  if (e.atualizarCusto && num_(e.pacotes) > 0 && num_(e.valor) > 0) {
    const bm = blocoMateriais_(ss);
    const shM = ss.getSheetByName(ABA_MATERIAIS);
    const nomes = shM.getRange(bm.ini, 1, bm.fim - bm.ini + 1, 1).getValues().map(r => String(r[0]).trim().toLowerCase());
    const i = nomes.indexOf(material.toLowerCase());
    if (i >= 0) shM.getRange(bm.ini + i, 3).setValue(Math.round(num_(e.valor) / num_(e.pacotes) * 100) / 100);
  }
  return { linha: l };
}

function pnProducao_(ss, p) {
  const sh = ss.getSheetByName(ABA_PRODUCAO);
  const nome = nomeNaBase_(base_(ss), p.produto);
  if (!nome) throw new Error('O produto "' + p.produto + '" não está na Base de produtos.');
  const l = pnUltimaLinha_(sh, 2) + 1;
  if (l > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  const tz = ss.getSpreadsheetTimeZone();
  sh.getRange(l, 1, 1, 4).setValues([[data_(p.data || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), tz), nome,
    num_(p.qtd), p.obs || '']]);
  return { linha: l };
}

/* Apaga uma linha de Entradas MP ou Produção, conferindo que é a linha certa. */
function pnExcluirLinha_(ss, b) {
  const aba = b.aba === 'producao' ? ABA_PRODUCAO : b.aba === 'entradas' ? ABA_ENTRADAS : null;
  if (!aba) throw new Error('Aba inválida.');
  const sh = ss.getSheetByName(aba);
  const l = Number(b.linha);
  if (!(l >= 2)) throw new Error('Linha inválida.');
  const nome = String(sh.getRange(l, 2).getValue()).trim();
  if (nome.toLowerCase() !== String(b.nome || '').trim().toLowerCase()) throw new Error('A planilha mudou: atualize e tente de novo.');
  // só limpa (não apaga a linha) para não mexer nas fórmulas da coluna E de Entradas MP
  if (aba === ABA_ENTRADAS) { sh.getRange(l, 1, 1, 4).clearContent(); sh.getRange(l, 6, 1, 2).clearContent(); }
  else sh.getRange(l, 1, 1, 4).clearContent();
  return {};
}

function pnAjusteEstoque_(ss, produto, valor) {
  const sh = ss.getSheetByName(ABA_ESTOQUE);
  const h = pnLinhaTitulo_(sh, 'Produto');
  if (!h) throw new Error('Não achei a seção de produtos do Estoque.');
  const col = sh.getRange(h + 1, 1, Math.max(sh.getLastRow() - h, 1), 1).getValues().map(r => String(r[0]).trim().toLowerCase());
  const i = col.indexOf(String(produto || '').trim().toLowerCase());
  if (i < 0) throw new Error('Produto não está no Estoque.');
  sh.getRange(h + 1 + i, 9).setValue(valor === '' || valor === null ? '' : num_(valor));
  return {};
}

/* ---------- Encomendas: detalhes extras numa aba própria (a aba Encomendas do PDV não muda) ---------- */
function pnEncDetalhes_(ss, d) {
  const id = String(d.id || '').trim();
  if (!id) throw new Error('Encomenda sem ID.');
  let sh = ss.getSheetByName(ABA_ENC_DET);
  if (!sh) {
    sh = ss.insertSheet(ABA_ENC_DET);
    sh.getRange(1, 1, 1, CAB_ENC_DET.length).setValues([CAB_ENC_DET]).setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
    sh.getRange(2, 7, sh.getMaxRows() - 1, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss');
    sh.getRange(2, 2, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  }
  const linha = [id, d.horario || '', d.tipo || '', d.endereco || '', d.prioridade || '', d.notas || '', new Date()];
  const n = sh.getLastRow();
  const ids = n >= 2 ? sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0]).trim()) : [];
  const i = ids.indexOf(id);
  sh.getRange(i >= 0 ? i + 2 : n + 1, 1, 1, linha.length).setValues([linha]);
  return {};
}
