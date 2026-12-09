# Painel Caxi

Painel de gestão para o computador. Usa a **mesma planilha** e o **mesmo Apps Script** do [PDV Caxi](../pdv-caxi), sem mudar nada no jeito que o PDV funciona.
Por ser um PWA, instala como app do Windows: no Chrome/Edge, abra o link e clique em **Instalar** (ícone ⊕ na barra de endereço). Ele abre numa janela própria.

## Abas
- **Dashboard**: faturamento, **contribuição para o caixa** (faturamento − custo da matéria-prima), margem, vendas, ticket médio, itens e descontos, todos comparados ao período anterior.
  - Gráfico por dia de venda, semana ou mês.
  - **Ranking de produtos** por contribuição, faturamento, quantidade ou margem.
  - **Comprados juntos**: pares de produtos que saem na mesma venda, com botão para virar combo.
  - Vendas por pagamento, por feira e por dia da semana, e combos vendidos.
  - Tabela completa por produto, que pode ser exportada em CSV.
  - Alertas: encomendas atrasadas ou próximas, valores a receber, matéria-prima em falta, produtos sem receita.
- **Encomendas**:
  - **Calendário** (mês ou semana): arraste para mudar a data; clique duas vezes num dia para criar uma encomenda.
  - **Quadro** por status: arraste entre as colunas.
  - **Lista** com o total a receber.
  - **Plano de produção**: o que produzir e qual matéria-prima falta para as encomendas.
  - Mensagens prontas de WhatsApp.
  - Horário, retirada/entrega, endereço, prioridade e anotações internas ficam na aba nova **Encomendas Detalhes**. A aba **Encomendas** do PDV continua igual.
- **Produtos**:
  - Preço e preço com desconto a partir da 2ª unidade.
  - **Montador de receita** (materiais que "rendem" ou que cada produto "usa"; dá para criar uma matéria-prima nova ali mesmo, numa janela por cima), com custo, contribuição, margem e preço sugerido para uma margem desejada.
  - Ajuste de estoque.
  - **Combos**, com economia para o cliente e margem.
- **Matéria-prima e estoque**:
  - Cadastro e edição de materiais (custo do pacote, quantidade por pacote, link e mínimo).
  - Estoque de produtos.
  - **Compras** (aba Entradas MP), podendo atualizar o custo.
  - **Produção** (aba Produção), mostrando o consumo antes de confirmar.
  - **Lista de compras**: abaixo do mínimo + o que falta para as encomendas.
- **Clique direito**: mostra as ações do que está embaixo do mouse (encomenda, produto, matéria-prima, dia do calendário…) e os atalhos do painel. Em campos de texto continua o menu normal de copiar/colar; **Shift + clique direito** abre o menu do navegador.
- **Conexão**: URL e código de acesso (os mesmos do PDV), modo demonstração e instalação do script.

## Ligar na planilha (uma vez)
1. Planilha → **Extensões → Apps Script**.
2. No *Código.gs* do PDV, troque a linha `default: return json_({ ok: false, erro: 'Ação desconhecida…` pelo trecho que a aba **Conexão** mostra. Se colar a versão nova do `apps-script.gs` do PDV, o trecho já vem nela.
3. **＋ → Script**, com o nome `painel`: cole o conteúdo de `painel.gs`.
4. **Implantar → Gerenciar implantações → lápis → Nova versão → Implantar**. A URL não muda.

## Como o painel escreve na planilha
- Produtos, combos e encomendas: pelo mesmo sincronismo do PDV (abas App Produtos, App Combos e Encomendas). Vale a alteração mais recente.
- Produto novo: entra na Base de produtos e no Estoque pelo cadastro automático do PDV. A receita vai para a aba **Receitas**, que monta a grade da Base.
- Matéria-prima nova: é escrita logo abaixo da lista da aba Materiais e entra nas faixas das fórmulas (Materiais, grade da Base e Estoque), como no menu PDV → Incluir materiais novos.
- Compras e produção: uma linha nova em Entradas MP / Produção. Para apagar uma, o painel só limpa a linha, assim as fórmulas não são afetadas.
- O painel não altera as abas Vendas nem Vendas a cadastrar: só lê as duas.

## Testar no computador
```
node serve.js
```
e abra http://localhost:5174. Sem planilha conectada, o painel abre em **modo demonstração**, com dados fictícios salvos só no navegador.
