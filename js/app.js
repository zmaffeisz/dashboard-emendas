import { store } from "./state/store.js";
import { createUnidadesCadastro } from "./modules/cadastros/unidades.js?v=20260930-1";
import { createRequisicaoWorkspace } from "./modules/execucao/requisicao.workspace.js?v=20261001-1";
import * as contratosModule from "./modules/contratos/contratos.service.js?v=20261126-1";
import { createFinanceiroWorkspace } from "./modules/contratos/financeiro.workspace.js?v=20261119-historico-1";
import { gerarRelatorioEmendaDocx } from "./modules/emendas/relatorio-emenda-docx.js?v=20261208-4";

window.gerarRelatorioEmendaDocx = gerarRelatorioEmendaDocx;

export const appArchitecture = {
  mode: "static-vanilla",
  legacyScripts: true,
  store,
  contratosModule
};

window.ContratosModule = contratosModule;
window.RequisicaoMateriais = createRequisicaoWorkspace({
  sb, esc: _sanEsc, toast, ensureLib,
  rows: () => confirmacaoRows, selecionados: _confRowsSelecionados,
  podeEditar: _confPodeEditarRow, usuario: () => currentUser, perfil: () => currentProfile,
  render: renderConfirmacoes, abrirEmail: url => { window.location.href = url; }
});
window.UnidadesCadastro = createUnidadesCadastro({
  sb, esc: _sanEsc, toast,
  podeEditar: () => !bloquearSeVisualiz('cadastros'),
  invalidar: () => { _unidadesAtivasCache = null; }
});
window.ContratosFinanceiro = createFinanceiroWorkspace(window.ctFinanceiroAdapter);
