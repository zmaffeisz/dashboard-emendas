---
name: lancar-contrato
description: Lança no Supabase de produção (contratos-dag) contratos de aquisição já assinados, a partir dos PDFs do contrato, da proposta e das notas de empenho — o equivalente a "Gerar contrato" em Licitações em andamento, incluindo fornecedor, fiscais, itens, empenhos, vínculos e rateio das emendas. Use quando o usuário pedir para lançar/cadastrar/registrar contratos, empenhos ou "gerar contrato" de um processo licitatório.
---

# Lançar contrato(s) de aquisição no sistema

Replica o que o botão **Gerar contrato** (aba Licitações em andamento) faz, mais o
lançamento dos empenhos. Só vale para o Supabase **`qpvgpfwuurqcqprnpxua`** (`contratos-dag`).
O projeto `djtwoesmgeetnrztyvzw` é legado e **nunca** recebe escrita.

## 1. Documentos necessários (peça o que faltar ANTES de qualquer escrita)

Por contrato:
- **Contrato assinado (PDF do SEI):** nº SIAM/ano, nº do processo SEI (CPL), pregão, razão social,
  CNPJ, objeto, valor total, vigência, data da última assinatura, fiscais (cláusula de fiscalização),
  emendas citadas, nº dos empenhos citados na cláusula de pagamento.
- **Proposta da empresa:** itens, marca, modelo (se houver), quantidade e valor unitário.
- **Notas de empenho (NE):** número, data, emenda (C.Apl), nº da despesa (campo "Desp"), valor.
- **E-mail da empresa** (se não constar na proposta/contrato, perguntar).

Extração de PDF: `python -I` com `pypdf`; imprimir em arquivo UTF-8 (o console do Windows
quebra acentos; usar `PYTHONIOENCODING=utf-8` e ler o arquivo). PDF sem texto = pedir outro arquivo.

## 2. Conferências ANTES de aplicar (somente leitura)

1. Achar o processo: `processos.identificador` = CPL/SEI do contrato. Não existir contrato nem
   empenho para ele (`contratos.processo_id`, `empenhos.processo_id`, `empenhos.numero`).
2. Listar `itens` do processo (status `em licitação`, `contrato_id` nulo, `emenda_id`, `qtde`,
   `valor_estimado`). Soma das quantidades = quantidade da proposta.
3. Fornecedor: procurar por `fornecedores.cnpj_normalizado` (só dígitos); criar se não existir.
4. **Regra de ouro do empenho:** um empenho é de **uma emenda e um contrato**, mas pode ter vários
   itens. Para cada NE, a soma `qtde × valor contratado` dos itens daquela emenda tem que ser
   **igual** ao valor da NE. Se não fechar, **pare e avise** (provável rateio proporcional errado
   entre emendas, como nos contratos 410–415): não lance, monte a tabela do problema.
5. Soma dos itens = valor total do contrato = soma das NEs (líquidas de anulações).
6. Item com **complemento** (`licitacao_item_recursos` tipo COMPLEMENTO, outra emenda): não dá para
   inferir a divisão — perguntar ao usuário.
7. Item sem proposta (deserto/fracassado): não contratar; fica fora (conta como resolvido).
8. Mostrar ao usuário o resumo (contrato, itens, empenhos, vínculos) quando houver qualquer dúvida.
   Se tudo fechar exato e o usuário já mandou lançar, pode aplicar.

## 3. Lançamento (um único `DO $$ ... $$`, transacional, com `RAISE EXCEPTION` nas conferências)

Ordem **importa** (o gatilho `trg_bloquear_rateio_apos_formalizacao` bloqueia mexer no rateio
depois que o item tem `contrato_id`; por isso o rateio é ajustado **antes**):

1. `fornecedores` (se novo): `cnpj_normalizado`, `razao_social`.
2. `contratos`: `cpl`, `prestador`, `objeto`, `fornecedor_id`, `tipo_instrumento='CONTRATO'`,
   `numero_contrato` ('452/2026'), `cnpj` (formatado), `email_empresa`, `secao='SUEQ - EQUIP'`,
   `secao_id=1`, `status='VIGENTE'`, `data_assinatura`, `valor_inicial`/`valor_atual` (texto
   '93.932,60'), `valor_inicial_num`/`valor_atual_num`/`valor_total_num`, `fiscalizacao` (nomes
   separados por vírgula), `obs` (pregão, emendas, vigência), `data_atualizacao` (DD/MM/AAAA),
   `processo_id`, `categoria_id` (copiar de `processos.categoria_id`). Valores monetários: usar os `*_num`.
3. `contratos_fiscalizadores`: `contrato_id`, `cpl`, `nome`, `data_inicio` (= assinatura), um por fiscal.
4. **Rateio (obrigatório):** `UPDATE licitacao_item_recursos SET valor_alocado = round(qtde*valor_contratado,2)`
   para o recurso `PRINCIPAL`/`ATIVO` de cada item contratado — **antes** do passo 5.
   Sem isso a aba Emendas mostra "Total executado" pelo valor estimado e a emenda parece estourada.
5. `itens`: `contrato_id`, `fornecedor_id`, `valor_contratado` (unitário), `marca`, `modelo`,
   `status='contratado'`.
6. `empenhos`: `numero`, `numero_normalizado`, `ano`, `processo_id`, `contrato_id`, `fornecedor_id`,
   `emenda_id`, `fonte_tipo='emenda'`, `fonte_descricao='EM 190/2026'`, `valor_empenhado`,
   `valor_anulado` (0 ou o anulado), `saldo_empenho=0`, `data_emissao`, `numero_despesa` (campo "Desp"
   da NE, sem zeros à esquerda se o padrão do banco for assim — conferir um existente), `status='emitido'`,
   `secao_id=1`, `observacoes` (anulações/complementos, se houver).
7. `empenho_itens`: `empenho_id`, `item_id`, `emenda_id`, `quantidade_vinculada`, `valor_vinculado`
   (= `qtde × valor_contratado`). O item vai para o empenho da **sua** emenda.
   - Item dividido entre dois empenhos da mesma emenda (anulação/complemento): quantidade fracionada
     proporcional ao valor, como feito nos contratos 410–415.
8. Conferências finais dentro do bloco (abortam tudo se falharem):
   - soma dos itens = valor do contrato; soma líquida dos empenhos = valor do contrato;
   - por item: `sum(valor_vinculado) = qtde × valor_contratado`;
   - por empenho: `sum(valor_vinculado) = valor_empenhado − valor_anulado`;
   - vínculo só dentro da mesma emenda e do mesmo contrato;
   - por item: `sum(licitacao_item_recursos.valor_alocado ATIVO) = qtde × valor_contratado`.

## 4. Depois de aplicar

- Consultar `vw_emendas_saldo` das emendas envolvidas: `saldo_remanescente` não pode ficar negativo
  por causa do lançamento; `total_executado` deve bater com o contratado real.
- Conferir que o gatilho de rateio continua ativo: `select tgenabled from pg_trigger where
  tgname='trg_bloquear_rateio_apos_formalizacao'` deve dar `O`.
- Se algum esquema/DDL for alterado: rodar `get_advisors`. Lançamento de dados não exige.
- Entregar ao usuário: tabela por contrato (itens, empenhos, valor), o que ficou em branco
  (modelo, início da vigência — depende da Autorização de Fornecimento) e pedir **Ctrl+F5**
  na aba Emendas e Contratos para conferir.
- Relatar com fidelidade: o que foi conferido no banco e o que não foi visto na tela logada.

## 5. Correções comuns

- **Valor do item só numa emenda, sem o complemento:** apagar a linha `emenda_itens` do complemento
  (status "COMPLEMENTO FINANCEIRO"), o recurso `COMPLEMENTO` em `licitacao_item_recursos` e voltar o
  `PRINCIPAL` para o valor inteiro. Item já contratado → o gatilho bloqueia; só desligar o gatilho
  **dentro de uma transação, religar na mesma, e avisar o usuário**. Antes, checar que nenhuma tabela
  (`empenho_itens`, `nota_fiscal_itens`, `atas_execucao`…) depende da linha.
- **Rateio divergente de contrato já lançado:** mesma regra — igualar `valor_alocado` ao
  `qtde × valor_contratado` do item.

## 6. Nunca

- Escrever no projeto legado `djtwoesmgeetnrztyvzw`.
- Lançar empenho que não fecha com os itens da emenda sem avisar.
- Desligar gatilhos/travas fora de uma transação ou sem contar ao usuário.
- Apagar dados sem olhar o alvo antes.
