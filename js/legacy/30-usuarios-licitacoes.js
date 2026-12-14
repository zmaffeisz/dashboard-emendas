// ═══ USUÁRIOS ═══
let _usuariosCache = [];
const PERM_TABS = [
  {key:'dashboard', label:'Emendas'},
  {key:'saldo-emendas', label:'Saldo das Emendas'},
  {key:'consulta', label:'Consulta rápida'},
  {key:'chamados', label:'Chamados Antigos'},
  {key:'chamados-novos', label:'Chamados novos'},
  {key:'fiscalizacao', label:'Fiscalização de Contratos'},
  {key:'inventario-ac', label:'Inventário'},
  {key:'atas', label:'Atas Rp Vigentes'},
  {key:'contratos', label:'Contratos em execução'},
  {key:'notas-fiscais', label:'Notas Fiscais'},
  {key:'licitacoes', label:'Licitações em andamento'},
  {key:'itens', label:'Controle de Entregas'},
  {key:'empenhos', label:'Empenhos'},
  {key:'sancoes', label:'Sanções'},
  {key:'planilhas', label:'Planilhas'},
];
let _udUserId = null;
function _defaultPerm(tabKey, papel){
  // Modelo de dois papéis: admin vê/edita tudo; usuário comum vê por padrão
  // (exceto abas administrativas) e só edita se liberado.
  if(papel==='admin') return {can_view:true, can_edit:true};
  return {can_view: tabKey==='dashboard', can_edit:false}; // conta nova: só vê Emendas
}
async function abrirDetalheUsuario(userId){
  const p=_usuariosCache.find(u=>u.id===userId);
  if(!p) return;
  _udUserId=userId;
  document.getElementById('ud-nome-input').value=p.nome||'';
  document.getElementById('ud-nome').textContent=p.nome||'—';
  document.getElementById('ud-email').textContent=p.email||'';
  document.getElementById('ud-papel').value=(p.papel==='admin')?'admin':'visualizador';
  document.getElementById('ud-escopo').value=p.escopo_organizacional==='divisao'?'divisao':'secao';
  const divisaoId=p.divisao_id||_secoesOrganizacionais.find(s=>String(s.id)===String(p.secao_id||''))?.divisao_id||'';
  document.getElementById('ud-divisao').innerHTML=_divisaoOptions(divisaoId);
  document.getElementById('ud-divisao').value=divisaoId?String(divisaoId):'';
  document.getElementById('ud-secao').innerHTML=_secaoOptions(p.secao_id||'',{todas:true,divisaoId});
  document.getElementById('ud-secao').value=p.secao_id?String(p.secao_id):'';
  _udPapelChange();
  const aprovadoEl=document.getElementById('ud-aprovado');
  if(aprovadoEl) aprovadoEl.checked = p.aprovado !== false;
  const excluirEl=document.getElementById('ud-excluir');
  if(excluirEl){
    excluirEl.style.display = p.id===currentUser?.id ? 'none' : 'inline-flex';
    excluirEl.disabled = p.id===currentUser?.id;
  }
  const msg=document.getElementById('ud-msg'); msg.className='fmsg'; msg.textContent='';
  const body=document.getElementById('ud-perms-body');
  body.innerHTML='<tr><td colspan="3" style="padding:10px;color:var(--text3);font-size:12px">Carregando...</td></tr>';
  document.getElementById('modal-usuario-detalhe').classList.add('active');
  let perms=[];
  try{ const {data}=await sb.from('user_tab_permissions').select('*').eq('user_id',userId); perms=data||[]; }catch(e){ perms=[]; }
  body.innerHTML=PERM_TABS.map(t=>{
    const found=perms.find(x=>x.tab_key===t.key);
    const def=found?{can_view:!!found.can_view,can_edit:!!found.can_edit}:_defaultPerm(t.key,p.papel);
    return `<tr style="border-bottom:1px solid var(--border)">
      <td style="padding:7px 8px">${t.label}</td>
      <td style="padding:7px 8px;text-align:center"><input type="checkbox" id="udv-${t.key}" ${def.can_view?'checked':''} onchange="_udSyncEdit('${t.key}')" style="accent-color:var(--blue);width:15px;height:15px;cursor:pointer"></td>
      <td style="padding:7px 8px;text-align:center"><input type="checkbox" id="ude-${t.key}" ${def.can_edit?'checked':''} ${def.can_view?'':'disabled'} style="accent-color:var(--blue);width:15px;height:15px;cursor:pointer"></td>
    </tr>`;
  }).join('');
}
function _udEscopoChange(){
  const admin=document.getElementById('ud-papel')?.value==='admin';
  const divisao=document.getElementById('ud-escopo')?.value==='divisao';
  const divisaoWrap=document.getElementById('ud-divisao-wrap'); if(divisaoWrap) divisaoWrap.style.display=admin?'none':'flex';
  const secaoWrap=document.getElementById('ud-secao-wrap'); if(secaoWrap) secaoWrap.style.display=admin||divisao?'none':'flex';
}
function _udPapelChange(){
  const admin=document.getElementById('ud-papel')?.value==='admin';
  const orgWrap=document.getElementById('ud-org-wrap'); if(orgWrap) orgWrap.style.display=admin?'none':'grid';
  const nota=document.getElementById('ud-admin-org-nota'); if(nota) nota.style.display=admin?'block':'none';
  _udEscopoChange();
}
function _udDivisaoChange(){
  const divisaoId=document.getElementById('ud-divisao')?.value||'';
  const secao=document.getElementById('ud-secao'); if(!secao) return;
  const atual=secao.value;
  secao.innerHTML=_secaoOptions(atual,{todas:true,divisaoId});
  if(![...secao.options].some(o=>o.value===atual)) secao.value='';
}
function _udSyncEdit(key){
  const v=document.getElementById('udv-'+key);
  const e=document.getElementById('ude-'+key);
  if(!v||!e) return;
  if(!v.checked){ e.checked=false; e.disabled=true; } else { e.disabled=false; }
}
function fecharDetalheUsuario(){ document.getElementById('modal-usuario-detalhe').classList.remove('active'); _udUserId=null; }
async function salvarPermissoesUsuario(){
  if(bloquearSeVisualiz()) return;
  if(!_udUserId) return;
  const btn=document.getElementById('ud-salvar');
  const msg=document.getElementById('ud-msg');
  btn.disabled=true; btn.textContent='Salvando...';
  const novoNome=(document.getElementById('ud-nome-input')?.value||'').trim();
  const novoPapel=document.getElementById('ud-papel').value;
  const aprovado=!!document.getElementById('ud-aprovado')?.checked;
  const escopo=document.getElementById('ud-escopo').value;
  const divisaoId=novoPapel==='admin'?null:Number(document.getElementById('ud-divisao').value||0);
  const secaoId=novoPapel!=='admin'&&escopo==='secao'?Number(document.getElementById('ud-secao').value||0):null;
  if(novoPapel!=='admin'&&!divisaoId){msg.textContent='Selecione a divisão do usuário.';msg.className='fmsg err';btn.disabled=false;btn.textContent='Salvar permissões';return;}
  if(novoPapel!=='admin'&&escopo==='secao'&&!secaoId){msg.textContent='Selecione a seção do usuário.';msg.className='fmsg err';btn.disabled=false;btn.textContent='Salvar permissões';return;}
  const org=novoPapel==='admin'
    ?{escopo_organizacional:'divisao',divisao_id:null,secao_id:null,contexto_modo:'global',contexto_divisao_id:null,contexto_secao_id:null}
    :{escopo_organizacional:escopo,divisao_id:divisaoId,secao_id:secaoId,contexto_modo:escopo==='divisao'?'divisao':'secao',contexto_divisao_id:divisaoId,contexto_secao_id:secaoId};
  const {data:upd,error:errPapel}=await sb.from('profiles').update({nome:novoNome||null,papel:novoPapel,aprovado,...org}).eq('id',_udUserId).select();
  if(errPapel){ msg.textContent='Erro ao salvar papel: '+errPapel.message; msg.className='fmsg err'; btn.disabled=false; btn.textContent='Salvar permissões'; return; }
  if(!upd || upd.length===0){ msg.textContent='⚠️ Sem permissão para alterar este usuário (verifique a política RLS de profiles).'; msg.className='fmsg err'; btn.disabled=false; btn.textContent='Salvar permissões'; return; }
  const rows=PERM_TABS.map(t=>({
    user_id:_udUserId, tab_key:t.key,
    can_view:document.getElementById('udv-'+t.key).checked,
    can_edit:document.getElementById('ude-'+t.key).checked,
  }));
  const {error}=await sb.from('user_tab_permissions').upsert(rows,{onConflict:'user_id,tab_key'});
  if(error){ msg.textContent='Erro ao salvar permissões: '+error.message+' — confirme que a tabela user_tab_permissions existe no Supabase.'; msg.className='fmsg err'; btn.disabled=false; btn.textContent='Salvar permissões'; return; }
  msg.textContent='✓ Permissões salvas com sucesso.'; msg.className='fmsg ok';
  btn.disabled=false; btn.textContent='Salvar permissões';
  carregarUsuarios();
  setTimeout(()=>fecharDetalheUsuario(),900);
}

async function excluirUsuario(userId, email){
  if(bloquearSeVisualiz('usuarios')) return;
  if(!userId) return;
  const p=_usuariosCache.find(u=>u.id===userId);
  const alvoEmail=email || p?.email || 'este usuario';
  if(userId===currentUser?.id){
    alert('Por seguranca, voce nao pode excluir a propria conta por aqui.');
    return;
  }
  const pergunta='Excluir a conta de '+alvoEmail+'?\n\nIsso remove o login no Supabase Auth e o perfil do usuario. Esta acao nao pode ser desfeita pela tela.';
  const ok=window.uiConfirm ? await uiConfirm(pergunta) : confirm(pergunta);
  if(!ok) return;
  const msg=document.getElementById('ud-msg');
  const btn=document.getElementById('ud-excluir');
  if(btn){ btn.disabled=true; btn.textContent='Excluindo...'; }
  const {error}=await sb.rpc('admin_delete_user',{p_user_id:userId});
  if(error){
    if(msg){ msg.textContent='Erro ao excluir conta: '+error.message; msg.className='fmsg err'; }
    else alert('Erro ao excluir conta: '+error.message);
    if(btn){ btn.disabled=false; btn.textContent='Excluir conta'; }
    return;
  }
  if(btn){ btn.disabled=false; btn.textContent='Excluir conta'; }
  if(window.toast) toast('Conta excluida.','ok');
  if(_udUserId===userId) fecharDetalheUsuario();
  carregarUsuarios();
}

async function carregarUsuarios(){
  document.getElementById("usuarios-loading").style.display="block";
  document.getElementById("usuarios-table").style.display="none";
  const {data:profiles,error}=await sb.from("profiles").select("*").order("nome");
  if(error){
    document.getElementById("usuarios-loading").textContent="Erro ao carregar usuários.";
    return;
  }
  _usuariosCache = profiles;
  const papelLabel=p=>p==='admin'?'Administrador':'Usuário';
  const papelCor=p=>p==='admin'?"var(--red-text)":"var(--text2)";
  const papelBg=p=>p==='admin'?"var(--red-bg)":"var(--surface2)";
  const statusLabel=p=>p.aprovado===false?'Pendente':'Aprovado';
  const statusCor=p=>p.aprovado===false?'var(--amber)':'var(--green)';
  const statusBg=p=>p.aprovado===false?'var(--amber-bg)':'var(--green-bg)';
  document.getElementById("usuarios-body").innerHTML=profiles.map(p=>`
    <tr style="border-bottom:1px solid var(--border)">
      <td style="padding:10px 12px;font-weight:500">${_sanEsc(p.nome||"")||"&#8212;"}</td>
      <td style="padding:10px 12px;color:var(--text2);font-size:12px">${_sanEsc(p.email||"")}</td>
      <td style="padding:10px 12px">
        <span style="font-size:11px;padding:3px 10px;border-radius:20px;font-weight:500;background:${papelBg(p.papel)};color:${papelCor(p.papel)}">${papelLabel(p.papel)}</span>
      </td>
      <td style="padding:10px 12px">
        <span style="font-size:11px;padding:3px 10px;border-radius:20px;font-weight:600;background:${statusBg(p)};color:${statusCor(p)}">${statusLabel(p)}</span>
      </td>
      <td style="padding:10px 12px">
        <select id="papel-${p.id}" style="font-size:12px;padding:5px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text)">
          <option value="visualizador"${p.papel!=="admin"?" selected":""}>Usuário</option>
          <option value="admin"${p.papel==="admin"?" selected":""}>Administrador</option>
        </select>
      </td>
      <td style="padding:10px 12px;white-space:nowrap">
        <div style="display:flex;gap:6px;align-items:center">
          ${p.id===currentUser?.id?'<span style="font-size:11px;color:var(--text3)">(você)</span>':`<button onclick="alterarPapel('${p.id}','${p.email}')" style="font-size:12px;padding:5px 12px;border-radius:var(--radius-sm);border:none;background:var(--blue);color:#fff;cursor:pointer">Salvar papel</button>`}
          ${p.aprovado===false?`<button onclick="abrirDetalheUsuario('${p.id}')" style="font-size:12px;padding:5px 12px;border-radius:var(--radius-sm);border:none;background:var(--green);color:#fff;cursor:pointer">Configurar e aprovar</button>`:''}
          ${p.id===currentUser?.id?'':`<button onclick="excluirUsuario('${p.id}')" style="font-size:12px;padding:5px 12px;border-radius:var(--radius-sm);border:1px solid var(--red);background:var(--surface);color:var(--red);cursor:pointer">Excluir</button>`}
          <button onclick="enviarResetSenha('${p.email}')" style="font-size:12px;padding:5px 12px;border-radius:var(--radius-sm);border:1px solid var(--border);background:var(--surface);color:var(--text2);cursor:pointer" title="Enviar e-mail de redefinição de senha">📧 Reset senha</button>
          <button onclick="abrirDetalheUsuario('${p.id}')" style="font-size:12px;padding:5px 12px;border-radius:var(--radius-sm);border:1px solid var(--border);background:var(--surface);color:var(--text2);cursor:pointer">⚙️ Permissões</button>
        </div>
      </td>
    </tr>`).join("");
  document.getElementById("usuarios-loading").style.display="none";
  document.getElementById("usuarios-table").style.display="block";
}

// ═══ ABA LICITAÇÕES (processos) ═══
let _licitacoesCache=[];
let _procEditId=null;
let _procSaldoCache={};
let _procEditOldByEmenda={};
let _licOcorrenciasByItem={};
let _categoriasLicitacaoCache=[];
function _categoriaLicitacaoChave(valor){
  return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ');
}
function procCategoriaChange(){
  const nova=document.getElementById('proc-categoria')?.value==='__nova__';
  const wrap=document.getElementById('proc-categoria-nova-wrap');
  const input=document.getElementById('proc-categoria-nova');
  if(wrap) wrap.style.display=nova?'flex':'none';
  if(input){ input.required=nova; if(!nova) input.value=''; }
}
async function _carregarCategoriasLicitacao(){
  const {data,error}=await sb.from('categorias_licitacao').select('id,nome,nome_chave,ordem,ativo,revisado').order('ordem').order('nome');
  if(error) throw error;
  _categoriasLicitacaoCache=data||[];
  return _categoriasLicitacaoCache;
}
async function _preencherSelectCategoriaProcesso(selecionada=''){
  if(!_categoriasLicitacaoCache.length) await _carregarCategoriasLicitacao();
  const sel=document.getElementById('proc-categoria'); if(!sel) return;
  const opcoes=_categoriasLicitacaoCache.filter(c=>c.ativo!==false||String(c.id)===String(selecionada));
  sel.innerHTML='<option value="">Selecione...</option>'+opcoes.map(c=>`<option value="${c.id}"${String(c.id)===String(selecionada)?' selected':''}>${_sanEsc(c.nome)}${c.ativo===false?' (inativa)':''}</option>`).join('')+'<option value="__nova__">＋ Criar nova categoria...</option>';
  sel.value=selecionada?String(selecionada):'';
  procCategoriaChange();
}
async function _resolverCategoriaProcesso(){
  const selecionada=document.getElementById('proc-categoria')?.value||'';
  if(selecionada&&selecionada!=='__nova__') return Number(selecionada);
  if(selecionada!=='__nova__') throw new Error('Selecione a categoria da licitação.');
  const input=document.getElementById('proc-categoria-nova');
  const nome=String(input?.value||'').trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
  if(nome.length<2) throw new Error('Informe o nome da nova categoria.');
  const chave=_categoriaLicitacaoChave(nome);
  const existente=_categoriasLicitacaoCache.find(c=>_categoriaLicitacaoChave(c.nome_chave||c.nome)===chave);
  if(existente) return Number(existente.id);
  const proximaOrdem=Math.max(0,..._categoriasLicitacaoCache.map(c=>Number(c.ordem)||0))+1;
  const {data,error}=await sb.from('categorias_licitacao').insert({nome,ordem:proximaOrdem,ativo:true,revisado:!!_isAdmin()}).select('id,nome,nome_chave,ordem,ativo,revisado').single();
  if(error) throw error;
  _categoriasLicitacaoCache.push(data);
  return Number(data.id);
}
function _procLinkPublicoSeguro(valor){
  const texto=String(valor||'').trim();
  if(!texto) return '';
  try{
    const url=new URL(texto);
    return (url.protocol==='http:'||url.protocol==='https:')?url.href:'';
  }catch(_){ return ''; }
}
function _procIdentificadorHtml(processo){
  const texto=_sanEsc(processo?.identificador||('#'+(processo?.id||'')));
  const ehSei=String(processo?.tipo||'').toUpperCase()==='SEI';
  if(!ehSei) return texto;
  const link=_procLinkPublicoSeguro(processo?.link_publico_sei);
  if(!link) return `<span class="processo-sei-sem-link" onclick="event.stopPropagation()" title="Nenhum link público vinculado a este processo SEI">${texto}</span>`;
  return `<a class="processo-sei-link" href="${_sanEsc(link)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="Abrir processo SEI público em uma nova aba" aria-label="Abrir processo SEI ${texto} em uma nova aba">${texto}<span class="processo-sei-link-icone" aria-hidden="true">↗</span></a>`;
}
async function loadLicitacoes(){
  const box=document.getElementById('lic-lista');
  if(box) box.innerHTML='<div style="padding:1rem;color:var(--text3)"><span class="spinner"></span> Carregando...</div>';
  try{
    const [proc,so,itens,secretarias,planejamentos,ocorrencias,categorias]=await Promise.all([
      sb.from('vw_processos_resumo').select('*').order('identificador'),
      sb.from('status_opcoes').select('id,nome,ordem,orgao,automatico').eq('contexto','licitacao').eq('ativo',true).order('ordem'),
      _cpFetchAllItens(),
      sb.from('secretarias').select('id,sigla,nome').eq('ativo',true).order('sigla'),
      sb.from('ata_planejamento_emendas')
        .select('id,processo_id,processo_item_id,emenda_id,emenda_item_id,quantidade_prevista,status,contrato_id,ata_item_id,ata_execucao_id,emendas(emenda,ano,parlamentar),emenda_itens(item,qtde,unidade_beneficiada,unidade_entrega)')
        .neq('status','CANCELADO'),
      sb.from('licitacao_item_ocorrencias')
        .select('id,item_id,processo_id,tipo,numero_pregao,numero_lote,data_ocorrencia,observacao,documento_path,documento_nome,valor_unitario_snapshot,quantidade_snapshot,valor_total_snapshot,created_at')
        .order('created_at',{ascending:false}),
      sb.from('categorias_licitacao').select('id,nome,nome_chave,ordem,ativo,revisado').order('ordem').order('nome')
    ]);
    if(proc.error) throw proc.error;
    if(so.error) throw so.error;
    if(secretarias.error) throw secretarias.error;
    if(planejamentos.error) throw planejamentos.error;
    if(categorias.error) throw categorias.error;
    _licitacoesCache=proc.data||[];
    _categoriasLicitacaoCache=categorias.data||[];
    _cpStatusOpts=so.data||[]; _cpStatusById={}; _cpStatusOpts.forEach(s=>_cpStatusById[s.id]=s);
    _cpSecretarias=secretarias.data||[]; _cpSecretariaById={}; _cpSecretarias.forEach(s=>_cpSecretariaById[s.id]=s);
    const filtro=document.getElementById('lic-f-orgao');
    if(filtro){
      const atuais=[...filtro.selectedOptions].map(o=>o.value).filter(Boolean);
      filtro.innerHTML=_cpSecretarias.map(s=>`<option value="${_sanEsc(s.sigla)}">${_sanEsc(s.sigla)} — ${_sanEsc(s.nome)}</option>`).join('');
      [...filtro.options].forEach(o=>o.selected=atuais.includes(o.value));
      if(typeof enhanceMultiSelect==='function') enhanceMultiSelect(filtro,{placeholder:'Pesquisar secretarias...'});
    }
    const filtroCategoria=document.getElementById('lic-f-categoria');
    if(filtroCategoria){
      const atuais=[...filtroCategoria.selectedOptions].map(o=>o.value).filter(Boolean);
      filtroCategoria.innerHTML='<option value="__sem__">Sem categoria</option>'+_categoriasLicitacaoCache.filter(c=>c.ativo!==false).map(c=>`<option value="${c.id}">${_sanEsc(c.nome)}</option>`).join('');
      [...filtroCategoria.options].forEach(o=>o.selected=atuais.includes(o.value));
      if(typeof enhanceMultiSelect==='function') enhanceMultiSelect(filtroCategoria,{placeholder:'Pesquisar categorias...'});
    }
    const filtroEsfera=document.getElementById('lic-f-esfera');
    if(filtroEsfera&&!filtroEsfera.dataset.enhanced&&typeof enhanceMultiSelect==='function'){
      filtroEsfera.dataset.enhanced='1';
      enhanceMultiSelect(filtroEsfera,{placeholder:'Todas as esferas'});
    }
    const {carregarSituacoesAquisicoes}=await import('../modules/licitacoes/licitacoes-fluxo.js');
    _cpItens=await carregarSituacoesAquisicoes(sb,itens||[],_licitacoesCache,_flowStatusFromFlow);
    _ataPlanejamentosLicitacao=planejamentos.data||[];
    try{
      const {data:emTipos}=await sb.from('emendas').select('id,tipo');
      _licEmendaTipoById={}; (emTipos||[]).forEach(e=>{ _licEmendaTipoById[String(e.id)]=String(e.tipo||'').toUpperCase(); });
    }catch(_){ _licEmendaTipoById={}; }
    _licOcorrenciasByItem={};
    if(ocorrencias.error) throw ocorrencias.error;
    (ocorrencias.data||[]).forEach(o=>{ _licOcorrenciasByItem[String(o.item_id)]=o; });
  }catch(e){ if(box) box.innerHTML='<div style="padding:1rem;color:var(--red)">Erro: '+_sanEsc(e.message||e)+'</div>'; return; }
  renderLicitacoes();
}
function filtrarLicitacoes(){ renderLicitacoes(); }
function _licSecretariasSelecionadas(){
  return [...(document.getElementById('lic-f-orgao')?.selectedOptions||[])].map(o=>o.value).filter(Boolean);
}
function _licCorrespondeSecretaria(itens,secretarias){
  return !secretarias.length||itens.some(i=>secretarias.includes(_cpSituacao(i).orgao));
}
function _licItemExecutado(i){ if(i._situacaoFluxo) return false; const s=_cpStatusById[i.status_lic_id]; return !!(s&&s.automatico); }
function _licItemContratado(i){ return !!i.contrato_id; }
function _licProcessoContratado(processo,todosItens,naLic){
  // Cadastros de contratos existentes podem ter somente o cabeçalho do processo.
  // Havendo itens, preservar os saldos ainda não contratados na licitação.
  // Item DESERTO/FRACASSADO conta como resolvido, igual ao contratado: o processo
  // sai de "em andamento" quando não resta nenhum item pendente.
  if(!todosItens.length) return Number(processo.n_contratos||0)>0;
  return naLic.length>0&&naLic.every(_licItemResolvido);
}
function _licItemOcorrencia(i){ return i?_licOcorrenciasByItem[String(i.id)]||null:null; }
function _licItemEncerrado(i){ return !!_licItemOcorrencia(i); }
function _licItemResolvido(i){ return _licItemContratado(i)||_licItemEncerrado(i); }
let _licEmendaTipoById={};
function _licEsferasSelecionadas(){
  return [...(document.getElementById('lic-f-esfera')?.selectedOptions||[])].map(o=>o.value).filter(Boolean);
}
function _licProcessoTemEsfera(processoId,itens,esferas){
  if(!esferas||!esferas.length) return true;
  const ok=id=>id&&esferas.includes(_licEmendaTipoById[String(id)]);
  if((itens||[]).some(i=>ok(i?.emenda_id))) return true;
  return _ataPlanejamentosLicitacao.some(v=>String(v.processo_id)===String(processoId)&&ok(v.emenda_id));
}
function _licProcessoTemEmendaVinculada(processoId,itens=[]){
  if((itens||[]).some(i=>i?.emenda_id||i?.emenda_item_id)) return true;
  return _ataPlanejamentosLicitacao.some(v=>String(v.processo_id)===String(processoId)&&(v.emenda_id||v.emenda_item_id));
}
function _licProcessosVisiveis(){
  const busca=(document.getElementById('lic-busca')?.value||'').toLowerCase();
  const fTipo=document.getElementById('lic-f-tipo')?.value||'';
  const fCategorias=[...(document.getElementById('lic-f-categoria')?.selectedOptions||[])].map(o=>o.value).filter(Boolean);
  const fOrgaos=_licSecretariasSelecionadas();
  const incluirContratados=document.getElementById('lic-f-contratados')?.checked||false;
  const somenteComEmenda=document.getElementById('lic-f-emenda')?.checked||false;
  const porProc={}; _cpItens.forEach(it=>{ (porProc[it.processo_id]=porProc[it.processo_id]||[]).push(it); });
  return _licitacoesCache.map(p=>{
    const todosItens=porProc[p.id]||[];
    const itensServico=_procServicoPeriodicoItens(p);
    const naLic=todosItens.filter(i=>!_licItemExecutado(i));
    const fullyContratado=_licProcessoContratado(p,todosItens,naLic);
    return {p,todosItens,naLic,itensServico,fullyContratado,gone:todosItens.length>0&&naLic.length===0};
  }).filter(x=>{
    if(x.gone||(x.fullyContratado&&!incluirContratados)) return false;
    const p=x.p;
    if(somenteComEmenda&&!_licProcessoTemEmendaVinculada(p.id,x.todosItens)) return false;
    if(!_licProcessoTemEsfera(p.id,x.todosItens,_licEsferasSelecionadas())) return false;
    if(fTipo&&(p.tipo||'')!==fTipo) return false;
    if(fCategorias.length&&!((!p.categoria_id&&fCategorias.includes('__sem__'))||fCategorias.includes(String(p.categoria_id||'')))) return false;
    if(!_licCorrespondeSecretaria(x.naLic.length?x.naLic:x.itensServico,fOrgaos)) return false;
    if(busca){ const hay=[p.identificador,p.objeto,p.tipo,p.tipo_servico,p.categoria_licitacao].concat(x.naLic.flatMap(i=>[i.descricao,i.codigo_siam,i.unidade_medida])).concat(x.itensServico.flatMap(i=>[i.descricao,i.codigo_siam])).filter(Boolean).join(' ').toLowerCase(); if(!hay.includes(busca)) return false; }
    return true;
  });
}
function renderLicitacoes(){
  const box=document.getElementById('lic-lista'); if(!box) return;
  const busca=(document.getElementById('lic-busca')?.value||'').toLowerCase();
  const fTipo=document.getElementById('lic-f-tipo')?.value||'';
  const fCategorias=[...(document.getElementById('lic-f-categoria')?.selectedOptions||[])].map(o=>o.value).filter(Boolean);
  const fOrgaos=_licSecretariasSelecionadas();
  const incluirContratados=document.getElementById('lic-f-contratados')?.checked||false;
  const somenteComEmenda=document.getElementById('lic-f-emenda')?.checked||false;
  const podeEd=podeEditar('contratos');
  const porProc={}; _cpItens.forEach(it=>{ (porProc[it.processo_id]=porProc[it.processo_id]||[]).push(it); });
  let mostrados=0;
  // por processo: itens que ainda estão na licitação = NÃO executados (entregue/execução/executado saem da aba)
  const info=_licitacoesCache.map(p=>{
    const todosItens=porProc[p.id]||[];
    const itensServico=_procServicoPeriodicoItens(p);
    const naLic=todosItens.filter(i=>!_licItemExecutado(i));            // pendentes + já contratados
    const pendentes=naLic.filter(i=>!_licItemContratado(i)&&!_licItemEncerrado(i));
    const fullyContratado=_licProcessoContratado(p,todosItens,naLic);
    return {p, todosItens, naLic, pendentes, itensServico, totContratado:naLic.filter(_licItemContratado).length, fullyContratado, gone:todosItens.length>0 && naLic.length===0};
  });
  const ocultos=info.filter(x=>x.fullyContratado).length;
  const base=info.filter(x=>{
    if(x.gone) return false;                                  // todos os itens já saíram (executados)
    if(x.fullyContratado && !incluirContratados) return false; // 100% virou contrato → some por padrão
    const p=x.p;
    if(somenteComEmenda&&!_licProcessoTemEmendaVinculada(p.id,x.todosItens)) return false;
    if(!_licProcessoTemEsfera(p.id,x.todosItens,_licEsferasSelecionadas())) return false;
    if(fTipo && (p.tipo||'')!==fTipo) return false;
    if(fCategorias.length&&!((!p.categoria_id&&fCategorias.includes('__sem__'))||fCategorias.includes(String(p.categoria_id||'')))) return false;
    if(!_licCorrespondeSecretaria(x.naLic.length?x.naLic:x.itensServico,fOrgaos)) return false;
    if(busca){ const hay=[p.identificador,p.objeto,p.tipo,p.tipo_servico,p.categoria_licitacao].concat(x.naLic.flatMap(i=>[i.descricao,i.codigo_siam,i.unidade_medida])).concat(_procServicoPeriodicoItens(p).flatMap(i=>[i.descricao,i.codigo_siam])).filter(Boolean).join(' ').toLowerCase(); if(!hay.includes(busca)) return false; }
    return true;
  });
  const _ocultos=incluirContratados?0:ocultos;
  const html=base.map(x=>{
    const p=x.p; mostrados++;
    const podeExcluir=podeEd && !Number(p.n_contratos||0) && !x.naLic.some(_licItemEncerrado);
    const items=x.naLic;
    const itensEditaveis=items.filter(i=>!_cpSituacao(i).auto&&!_licItemContratado(i)&&!_licItemEncerrado(i));
    const itensComOcorrencia=items.filter(_licItemEncerrado);
    const itensServico=x.itensServico;
    const totalItensExibidos=items.length||itensServico.length;
    const itensDoTotal=items.length?items:itensServico;
    const tipoChave=items.length?'item':'servico';
    const itensOcultosProcesso=itensDoTotal.filter((it,idx)=>_cpHiddenItemKeys.has(_cpVisualItemKey(p.id,items.length?it.id:idx,tipoChave))).length;
    const totalProcesso=itensDoTotal.reduce((soma,it,idx)=>{
      const itemId=items.length?it.id:idx;
      if(_cpHiddenItemKeys.has(_cpVisualItemKey(p.id,itemId,tipoChave))) return soma;
      return soma+((items.length?_licItemValorTotal(it):_licServicoValorGlobalItem(it,p))||0);
    },0);
    const servicoPeriodico=!items.length&&itensServico.length>0;
    const valorPeriodoContrato=servicoPeriodico?(_licNumero(_procProcessoEhTrimestral(p)?p.servico_trimestral_valor_trimestral:p.servico_mensal_valor_mensal)??itensServico.reduce((soma,it)=>soma+(_licItemValorTotal(it)||0),0)):null;
    const quantidadePeriodosContrato=servicoPeriodico?_licServicoQuantidadePeriodos(p):null;
    const periodoContratoLabel=servicoPeriodico?(_procProcessoEhTrimestral(p)?'Trimestral':'Mensal'):'';
    const mostrarOcultos=!!_cpShowHiddenByProcess[p.id];
    // Aquisições mostram o andamento real; contratação continua sendo um filtro,
    // não um substituto para o estágio de recebimento/entrega.
    const roll=x.fullyContratado&&x.totContratado>0&&!items.some(i=>i._situacaoFluxo)
      ? {nome:'CONTRATADO',orgao:null,auto:false,contratado:true}
      : itensComOcorrencia.length&&!itensEditaveis.length
      ? {nome:[...new Set(itensComOcorrencia.map(i=>_licItemOcorrencia(i).tipo))].join(' / '),orgao:null,auto:false,ocorrencia:true}
      : ((items.length||itensServico.length)?_cpRollup(items.length?items:itensServico):{nome:'sem itens',orgao:null,auto:false});
    const aberto=!!_cpExpanded[p.id];
    const tipoServicoInfo=(p.natureza==='SERVIÇO'&&p.tipo_servico)?` · ${_sanEsc(p.tipo_servico)}`:'';
    const tituloSc=p.sc?` title="SC: ${_sanEsc(p.sc)}"`:'';
    const acoesProcesso=[
      {label:'✏️ Editar processo',onclick:`abrirEditarProcesso(${p.id})`},
      podeExcluir?{label:'🗑️ Excluir processo',onclick:`excluirProcesso(${p.id})`,danger:true}:null,
      podeEd&&itensEditaveis.length?{label:'⚠ Fracassar/Desertar itens',onclick:`abrirModalOcorrenciaLicitacao(${p.id})`,danger:true,divider:true}:null,
      podeEd&&(itensEditaveis.length||(!items.length&&itensServico.length))?{label:'📄 Gerar contrato',onclick:`gerarContratoDoProcesso(${p.id})`,divider:true}:null,
    ];
    let bloco=`<div class="lic-process-card"${tituloSc} style="border:1px solid var(--border);border-radius:8px;margin-bottom:8px;overflow:hidden;background:var(--surface);text-transform:uppercase">
      <div class="lic-process-card-header" style="display:flex;align-items:center;gap:10px;padding:11px 13px;background:var(--surface2)">
        <span onclick="cpToggle(${p.id})" class="chevron${aberto?' open':''}" style="font-size:13px;color:var(--text3);cursor:pointer">▶</span>
        <div onclick="cpToggle(${p.id})" style="flex:1;min-width:0;cursor:pointer">
          <div class="lic-process-heading"><div class="lic-process-ident"><div>${_procIdentificadorHtml(p)}</div><span class="lic-process-total">${p.natureza==='LOCAÇÃO'?'Total mensal considerado':'Total considerado'}: ${fmtFull(totalProcesso)}${p.natureza==='LOCAÇÃO'&&p.locacao_meses?` · ${p.locacao_meses} meses · Global considerado: ${fmtFull(totalProcesso*Number(p.locacao_meses))}`:''}</span>${valorPeriodoContrato!==null?`<span class="lic-process-period-total">${periodoContratoLabel} do contrato: ${fmtFull(valorPeriodoContrato)}${quantidadePeriodosContrato?` · ${quantidadePeriodosContrato} ${_procProcessoEhTrimestral(p)?'ciclos':'meses'}`:''}</span>`:''}</div><span class="lic-process-object">— ${_sanEsc((p.objeto||'').slice(0,64))}</span></div>
          <div style="font-size:11px;color:var(--text3)">${_sanEsc(p.tipo||'')} · ${_sanEsc(p.natureza||'')}${tipoServicoInfo} · ${_sanEsc(p.categoria_licitacao||'SEM CATEGORIA')} · ${totalItensExibidos} ${totalItensExibidos===1?'item':'itens'}</div>
        </div>
        ${_cpStatusBadge(roll)}
        ${kebabMenuHtml(acoesProcesso)}
      </div>`;
    if(aberto){
      if(podeEd&&(itensEditaveis.length||(!items.length&&itensServico.length))){
        const bulkFn=items.length?'cpBulkApply':'cpBulkApplyServicoMensal';
        bloco+=`<div style="display:flex;align-items:center;gap:8px;padding:8px 13px;background:rgba(55,138,221,.08);border-top:1px solid var(--border)">
          <span style="font-size:12px;color:var(--text2);white-space:nowrap">Aplicar a todos:</span>
          <select id="cp-bulk-secretaria-${p.id}" data-search="off" style="width:165px;flex:0 0 165px;font-size:12px;padding:5px 8px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--text)"><option value="">Secretaria...</option>${_cpSecretariaOptions()}</select>
          <input id="cp-bulk-texto-${p.id}" type="text" maxlength="55" placeholder="Situação (até 55 caracteres)" style="flex:1 1 260px;min-width:220px;font-size:12px;padding:5px 8px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--text)">
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text2);white-space:nowrap">DESDE <input id="cp-bulk-desde-${p.id}" type="date" value="${_cpDataInput(new Date().toISOString())}" style="font-size:12px;padding:4px 6px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--text)"></label>
          <button onclick="${bulkFn}(${p.id})" style="font-size:12px;padding:5px 12px;border-radius:4px;border:none;background:var(--green);color:#fff;cursor:pointer">Aplicar</button>
        </div>`;
      }
      bloco+=`<div class="lic-items-table-wrap"><table class="lic-items-table"><thead><tr><th>Item</th><th class="num">Quantidade</th><th class="money">${p.natureza==='LOCAÇÃO'?'Valor mensal unitário':'Valor unitário'}</th><th class="money">${p.natureza==='LOCAÇÃO'?'Valor mensal total':'Valor total'}</th><th>Acompanhamento</th><th class="actions">Ações</th></tr></thead><tbody>`;
      if(!items.length&&itensServico.length){
        itensServico.forEach((it,idx)=>{
          const chave=_cpVisualItemKey(p.id,idx,'servico');
          const itemOculto=_cpHiddenItemKeys.has(chave);
          if(itemOculto&&!mostrarOcultos) return;
          const qtd=_licItemQuantidade(it);
          const unit=_licItemValorUnitario(it);
          const valorPeriodo=_licItemValorTotal(it);
          const totalItem=_licServicoValorGlobalItem(it,p);
          const quantidadePeriodos=_licServicoQuantidadePeriodos(p);
          const trimestral=_procProcessoEhTrimestral(p);
          const periodoLabel=trimestral?'trimestral':'mensal';
          const cur=_cpStatusById[it.status_lic_id];
          const editando=_cpEditingItemKeys.has(chave);
          let ctrl;
          if(cur&&cur.automatico){
            ctrl=`<span class="lic-item-automatic"><span></span>${_sanEsc(cur.nome)} 🔒</span>${_cpDesdeResumoHtml(it)}`;
          }else if(podeEd&&editando){
            ctrl=_cpSituacaoEditor(`cp-serv-secretaria-${p.id}-${idx}`,`cp-serv-texto-${p.id}-${idx}`,it,`cpSalvarSituacaoServicoMensal(${p.id},${idx})`,{desdeId:`cp-serv-desde-${p.id}-${idx}`,cancelar:`cpToggleItemEditor(${p.id},${idx},'servico')`});
          }else{
            ctrl=_cpSituacaoResumoHtml(it);
          }
          bloco+=`<tr class="${itemOculto?'is-hidden-from-total':''}">
            <td><div class="lic-item-description">${_sanEsc(it.descricao||'—')} <span class="lic-item-kind">serviço ${periodoLabel}</span></div>${_procCodigoSiamHtml(it.codigo_siam)}${_licUnidadesHtml(it)}</td>
            <td class="num">${qtd??'—'}${it.unidade_medida?`<small>${_sanEsc(it.unidade_medida)}</small>`:''}</td>
            <td class="money">${_licValorHtml(unit)}</td>
            <td class="money total">${_licValorHtml(totalItem)}${valorPeriodo!==null&&quantidadePeriodos>1?`<small class="lic-money-period">${trimestral?'Trimestral':'Mensal'}: ${_licValorHtml(valorPeriodo)} × ${quantidadePeriodos} ${trimestral?'ciclos':'meses'}</small>`:''}</td>
            <td class="status">${ctrl}</td>
            <td class="actions"><div class="lic-item-actions">${podeEd&&!cur?.automatico?`<button type="button" class="lic-item-btn" onclick="cpToggleItemEditor(${p.id},${idx},'servico')">${editando?'Fechar edição':'Editar item'}</button>`:''}<button type="button" class="lic-item-btn ${itemOculto?'include':'hide'}" onclick="cpToggleItemOculto(${p.id},${idx},'servico')">${itemOculto?'Reincluir no total':'Ocultar do total'}</button></div></td>
          </tr>`;
        });
      }
      items.forEach(it=>{
        const chave=_cpVisualItemKey(p.id,it.id);
        const itemOculto=_cpHiddenItemKeys.has(chave);
        if(itemOculto&&!mostrarOcultos) return;
        const cur=_cpStatusById[it.status_lic_id];
        const ocorrencia=_licItemOcorrencia(it);
        const exc=['fracassado','deserto','cancelado','suspenso','transferido'].includes((it.status||'').toLowerCase())?it.status:'';
        const editavel=podeEd&&!_licItemContratado(it)&&!ocorrencia&&!_cpSituacao(it).auto;
        const editando=editavel&&_cpEditingItemKeys.has(chave);
        const qtd=_licItemQuantidade(it);
        const unit=_licItemValorUnitario(it);
        const totalItem=_licItemValorTotal(it);
        let ctrl;
        if(ocorrencia){
          ctrl=`<div class="lic-item-occurrence">${_sanEsc(ocorrencia.tipo)} 🔒</div><div class="lic-item-status-meta">Pregão ${_sanEsc(ocorrencia.numero_pregao)} · lote ${_sanEsc(ocorrencia.numero_lote)} · ${_sanEsc(_cpDataCurta(ocorrencia.data_ocorrencia)||'—')}</div><button type="button" onclick="abrirDocumentoOcorrenciaLicitacao('${ocorrencia.id}')" class="lic-item-btn danger">📎 ${_sanEsc(ocorrencia.documento_nome||'Ver documento')}</button>`;
        } else if(it._situacaoFluxo){
          ctrl=`<span class="lic-item-automatic"><span></span>${_sanEsc(_cpSituacao(it).nome)} 🔒</span>${_cpDesdeResumoHtml(it)}`;
        } else if(_licItemContratado(it)){
          ctrl=`<span class="lic-item-contracted">✔ virou contrato 🔒</span>${_cpDesdeResumoHtml(it)}`;
        } else if(cur&&cur.automatico){
          ctrl=`<span class="lic-item-automatic"><span></span>${_sanEsc(cur.nome)} 🔒</span>${_cpDesdeResumoHtml(it)}`;
        } else if(editando){
          ctrl=_cpSituacaoEditor(`cp-secretaria-${it.id}`,`cp-texto-${it.id}`,it,`cpSalvarSituacaoItem('${it.id}')`,{desdeId:`cp-desde-${it.id}`,cancelar:`cpToggleItemEditor(${p.id},'${it.id}')`});
        } else {
          ctrl=_cpSituacaoResumoHtml(it);
        }
        const planos=p.natureza==='ATA DE RP'?_ataPlanejamentosLicitacao.filter(v=>String(v.processo_item_id)===String(it.id)):[];
        const planosHtml=planos.map(v=>{
          const em=v.emendas||{}, ei=v.emenda_itens||{};
          const unidade=_preferUnidadeExec(ei.unidade_beneficiada,ei.unidade_entrega,'sem unidade');
          const estado=v.status==='REQUISITADO'?'requisição criada':(v.status==='ATA_VIGENTE_AGUARDANDO_REQUISICAO'?'Ata vigente — aguardando requisição':'planejamento');
          return `<div style="margin-top:5px;padding:5px 7px;border-left:3px solid var(--blue);background:rgba(55,138,221,.07);font-size:10px;color:var(--text2)"><b>Emenda ${_sanEsc(em.emenda||'?')}${em.ano?('/'+_sanEsc(em.ano)):''}</b> · ${_sanEsc(unidade)} · ${_sanEsc(ei.item||'item')} · previsão ${v.quantidade_prevista} · ${_sanEsc(estado)}${podeEd&&v.status==='PLANEJAMENTO'?` <button type="button" onclick="cancelarPlanejamentoEmendaAta('${v.id}')" style="margin-left:5px;border:0;background:none;color:var(--red);cursor:pointer;font-size:10px">cancelar</button>`:''}</div>`;
        }).join('');
        const vincularAta=p.natureza==='ATA DE RP'&&podeEd&&!_licItemContratado(it)&&!ocorrencia?` <button type="button" onclick="abrirPlanejamentoEmendaAta(${p.id},'${it.id}')" style="margin-left:6px;font-size:10px;padding:3px 7px;border:1px solid var(--blue);border-radius:4px;background:var(--surface);color:var(--blue);cursor:pointer">Vincular Emenda</button>`:'';
        bloco+=`<tr class="${itemOculto?'is-hidden-from-total':''}${ocorrencia?' has-occurrence':''}">
          <td><div class="lic-item-description">${_sanEsc(it.descricao||'—')}${exc?` <span class="lic-item-exception">${_sanEsc(exc)}</span>`:''}${vincularAta}</div>${_procCodigoSiamHtml(it.codigo_siam)}${_procUnidadeMedidaHtml(it.unidade_medida)}${_licUnidadesHtml(it,planos)}${_licEmendasItemHtml(it,planos)}${planosHtml}</td>
          <td class="num">${qtd??'—'}${it.unidade_medida?`<small>${_sanEsc(it.unidade_medida)}</small>`:''}</td>
          <td class="money">${_licValorHtml(unit)}</td>
          <td class="money total">${_licValorHtml(totalItem)}</td>
          <td class="status">${ctrl}</td>
          <td class="actions"><div class="lic-item-actions">${editavel?`<button type="button" class="lic-item-btn" onclick="cpToggleItemEditor(${p.id},'${it.id}')">${editando?'Fechar edição':'Editar item'}</button>`:''}<button type="button" class="lic-item-btn ${itemOculto?'include':'hide'}" onclick="cpToggleItemOculto(${p.id},'${it.id}')">${itemOculto?'Reincluir no total':'Ocultar do total'}</button></div></td>
        </tr>`;
      });
      bloco+=`</tbody></table></div><div class="lic-process-footer"><div>${itensOcultosProcesso?`<button type="button" class="lic-item-btn" onclick="cpToggleMostrarOcultos(${p.id})">${mostrarOcultos?'Esconder novamente':`Mostrar ${itensOcultosProcesso} oculto${itensOcultosProcesso===1?'':'s'}`}</button><span>${itensOcultosProcesso} ${itensOcultosProcesso===1?'item fora':'itens fora'} do cálculo</span>`:'<span>Todos os itens estão no cálculo</span>'}</div><div class="lic-process-footer-values">${valorPeriodoContrato!==null?`<span>${periodoContratoLabel} do contrato: ${fmtFull(valorPeriodoContrato)}</span>`:''}<strong>Total considerado: ${fmtFull(totalProcesso)}</strong></div></div>`;
    }
    bloco+=`</div>`;
    return bloco;
  }).join('');
  box.innerHTML=html||'<div style="padding:1rem;text-align:center;color:var(--text3)">Nenhuma licitação em andamento</div>';
  const cnt=document.getElementById('lic-count');
  if(cnt) cnt.textContent=mostrados+' em andamento'+(_ocultos?` · ${_ocultos} já concluída${_ocultos!==1?'s':''} (contratada${_ocultos!==1?'s':''} ou encerrada${_ocultos!==1?'s':''}) oculta${_ocultos!==1?'s':''}`:'');
}
function _licExcelData(valor){ return valor?new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(valor))?valor+'T12:00:00':valor).toLocaleDateString('pt-BR'):''; }
function _licExcelAjustarColunas(ws,colunas,linhas){
  ws['!cols']=colunas.map((_,i)=>({wch:Math.min(55,Math.max(12,...linhas.slice(0,300).map(l=>String(l[i]??'').length))+2)}));
  if(linhas.length) ws['!autofilter']={ref:`A1:${XLSX.utils.encode_col(colunas.length-1)}${linhas.length+1}`};
}
async function exportarLicitacoesExcel(){
  const processos=_licProcessosVisiveis();
  if(!processos.length){ if(window.toast) toast('Nenhuma licitação visível para exportar.','info'); else alert('Nenhuma licitação visível para exportar.'); return; }
  await ensureLib('xlsx');
  const colunas=[
    'PROCESSO','TIPO','NATUREZA','CATEGORIA DA LICITAÇÃO','TIPO DE SERVIÇO','OBJETO','MODALIDADE','STATUS DO PROCESSO','SEÇÃO','SC','VALOR ESTIMADO DO PROCESSO','OBSERVAÇÃO DO PROCESSO','LINK PÚBLICO SEI',
    'ITEM','CÓDIGO SIAM','TIPO DA EMENDA','PARLAMENTAR','NÚMERO DA EMENDA','ANO DA EMENDA','UNIDADE DE MEDIDA','QUANTIDADE','VALOR UNITÁRIO ESTIMADO','VALOR TOTAL ESTIMADO','VALOR UNITÁRIO CONTRATADO','VALOR TOTAL CONTRATADO','PRAZO DE ENTREGA (DIAS)','UNIDADE DE DESTINO','FONTE DE RECURSO','DETALHE DA FONTE','STATUS INTERNO DO ITEM','SECRETARIA RESPONSÁVEL','SITUAÇÃO DETALHADA','SITUAÇÃO DESDE','ÚLTIMA ATUALIZAÇÃO','JÁ GEROU CONTRATO','OCORRÊNCIA','PREGÃO','LOTE','DATA DA OCORRÊNCIA','OBSERVAÇÃO DA OCORRÊNCIA','PLANEJAMENTO DE ATA','PERIODICIDADE DO SERVIÇO','VALOR DO PERÍODO'
  ];
  const linhas=[],linhasPlanejamento=[];
  processos.forEach(x=>{
    const p=x.p, itens=x.naLic.length?x.naLic:x.itensServico;
    (itens.length?itens:[null]).forEach(it=>{
      const situacao=it?_cpSituacao(it):{nome:'',orgao:''};
      const ocorrencia=it?_licItemOcorrencia(it):null;
      const planos=it?_ataPlanejamentosLicitacao.filter(v=>String(v.processo_item_id)===String(it.id)):[];
      const periodico=!x.naLic.length&&x.itensServico.length;
      const qtd=it?(it.qtde??it.quantidade??null):null;
      const unit=it?(it.valor_estimado??it.valor_unitario??null):null;
      const unitContratado=it?.valor_contratado??null;
      const emenda=it?.emendas||{};
      const valorPeriodo=periodico?(it?.valor_trimestral??it?.valor_mensal??(qtd!=null&&unit!=null?Number(qtd)*Number(unit):null)):null;
      const total=periodico?(valorPeriodo!=null?valorPeriodo*_licServicoQuantidadePeriodos(p):null):(qtd!=null&&unit!=null?Number(qtd)*Number(unit):null);
      const resumoPlanos=planos.map(v=>{ const em=v.emendas||{},ei=v.emenda_itens||{}; return `Emenda ${em.emenda||'?'}${em.ano?('/'+em.ano):''} · ${_preferUnidadeExec(ei.unidade_beneficiada,ei.unidade_entrega,'sem unidade')} · previsão ${v.quantidade_prevista??'—'} · ${v.status||'—'}`; }).join(' | ');
      linhas.push([
        p.identificador||'',p.tipo||'',p.natureza||'',p.categoria_licitacao||'',p.tipo_servico||'',p.objeto||'',p.modalidade||'',p.status||'',p.secao||'',p.sc||'',p.valor_estimado??null,p.observacao||'',p.link_publico_sei||'',
        it?.descricao||'',it?.codigo_siam||'',emenda.tipo||'',emenda.parlamentar||'',emenda.emenda||'',emenda.ano??'',it?.unidade_medida||'',qtd,unit,total,unitContratado,qtd!=null&&unitContratado!=null?Number(qtd)*Number(unitContratado):null,it?.prazo_entrega_dias??null,it?.unidades?.nome||'',it?.fonte_tipo||'',it?.fonte_descricao||'',it?.status||'',situacao.orgao||'',situacao.nome||'',_licExcelData(_cpSituacaoDesde(it)),_licExcelData(_cpSituacaoAtualizada(it)),it?.contrato_id?'Sim':'Não',ocorrencia?.tipo||'',ocorrencia?.numero_pregao||'',ocorrencia?.numero_lote||'',_licExcelData(ocorrencia?.data_ocorrencia),ocorrencia?.observacao||'',resumoPlanos,periodico?(String(p.tipo_servico||'').includes('TRIMESTRAL')?'Trimestral':'Mensal'):'',valorPeriodo
      ]);
      planos.forEach(v=>{ const em=v.emendas||{},ei=v.emenda_itens||{}; linhasPlanejamento.push([p.identificador||'',it?.descricao||'',em.emenda||'',em.ano||'',em.parlamentar||'',ei.item||'',_preferUnidadeExec(ei.unidade_beneficiada,ei.unidade_entrega,''),v.quantidade_prevista??null,v.status||'',v.contrato_id||'',v.ata_item_id||'',v.ata_execucao_id||'']); });
    });
  });
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([colunas,...linhas]);
  _licExcelAjustarColunas(ws,colunas,linhas);
  XLSX.utils.book_append_sheet(wb,ws,'Licitações filtradas');
  if(linhasPlanejamento.length){
    const colsPlano=['PROCESSO','ITEM DA LICITAÇÃO','EMENDA','ANO','PARLAMENTAR','ITEM DA EMENDA','UNIDADE','QUANTIDADE PREVISTA','STATUS','CONTRATO','ITEM DA ATA','EXECUÇÃO DA ATA'];
    const wsPlano=XLSX.utils.aoa_to_sheet([colsPlano,...linhasPlanejamento]);
    _licExcelAjustarColunas(wsPlano,colsPlano,linhasPlanejamento);
    XLSX.utils.book_append_sheet(wb,wsPlano,'Planejamento ATA');
  }
  XLSX.writeFile(wb,`licitacoes_filtradas_${new Date().toISOString().slice(0,10)}.xlsx`);
}
function _licExcelEmendasDoProcesso(processoId,itens=[]){
  const emendas=new Set();
  const adicionar=em=>{
    const numero=String(em?.emenda||'').trim();
    const ano=String(em?.ano||'').trim();
    if(numero) emendas.add(ano?`${numero}/${ano}`:numero);
  };
  (itens||[]).forEach(it=>adicionar(it?.emendas));
  _ataPlanejamentosLicitacao.filter(v=>String(v.processo_id)===String(processoId)).forEach(v=>adicionar(v?.emendas));
  return [...emendas].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true})).join(' | ');
}
function _licExcelSecretariaItem(item){
  if(item?._situacaoFluxo) return _cpSituacao(item).orgao||'';
  const secretaria=_cpSecretariaById[item?.status_lic_secretaria_id]||item?.secretarias;
  if(!secretaria) return _cpSituacao(item).orgao||'';
  return secretaria.nome?`${secretaria.sigla} — ${secretaria.nome}`:(secretaria.sigla||'');
}
async function exportarLicitacoesProcessosExcel(){
  const processos=_licProcessosVisiveis();
  if(!processos.length){ if(window.toast) toast('Nenhuma licitação visível para exportar.','info'); else alert('Nenhuma licitação visível para exportar.'); return; }
  await ensureLib('xlsx');
  const colunas=['PROCESSO','TÍTULO / OBJETO','TIPO','NATUREZA','CATEGORIA','EMENDAS VINCULADAS (NÚMERO/ANO)','SECRETARIA RESPONSÁVEL','SITUAÇÃO ATUAL','DESDE','STATUS CADASTRADO DO PROCESSO','SEÇÃO','SC','LINK PÚBLICO SEI'];
  const linhas=processos.map(x=>{
    const p=x.p;
    const itensAndamento=x.naLic.length?x.naLic:x.itensServico;
    const secretarias=[...new Set(itensAndamento.map(_licExcelSecretariaItem).filter(Boolean))];
    const situacoes=[...new Set(itensAndamento.map(it=>_cpSituacao(it).nome).filter(Boolean))];
    const datas=itensAndamento.map(_cpSituacaoDesde).filter(Boolean).map(d=>String(d).slice(0,10)).sort();
    return [
      p.identificador||'',p.objeto||'',p.tipo||'',p.natureza||'',p.categoria_licitacao||'',
      _licExcelEmendasDoProcesso(p.id,x.todosItens),secretarias.join(' | '),situacoes.join(' | '),
      datas.length?_licExcelData(datas[0]):'',p.status||'',p.secao||'',p.sc||'',p.link_publico_sei||''
    ];
  });
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([colunas,...linhas]);
  _licExcelAjustarColunas(ws,colunas,linhas);
  XLSX.utils.book_append_sheet(wb,ws,'Processos licitatórios');
  XLSX.writeFile(wb,`licitacoes_apenas_processos_${new Date().toISOString().slice(0,10)}.xlsx`);
}

let _licOcorrenciaContext=null;
const LIC_OCORRENCIA_BUCKET='licitacao-ocorrencias';
function _licOcorrenciaEnsureModal(){
  let modal=document.getElementById('modal-licitacao-ocorrencia');
  if(modal) return modal;
  modal=document.createElement('div');
  modal.id='modal-licitacao-ocorrencia';
  modal.className='modal-overlay';
  modal.style.cssText='align-items:flex-start;padding:2rem 1rem;overflow-y:auto';
  modal.innerHTML=`<div class="modal-box" style="width:min(900px,100%);max-width:900px">
    <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px">
      <div style="flex:1"><div class="modal-title" style="color:var(--red);margin-bottom:4px">Fracassar/Desertar itens</div><div id="lic-oco-processo" style="font-size:12px;color:var(--text2)"></div></div>
      <button type="button" onclick="fecharModalOcorrenciaLicitacao()" style="font-size:18px;background:none;border:0;color:var(--text3);cursor:pointer">✕</button>
    </div>
    <div style="padding:10px 12px;border:1px solid var(--red);border-radius:8px;background:var(--red-bg);color:var(--red-text);font-size:12px;margin-bottom:12px"><b>Atenção:</b> esta ação é definitiva. Os itens selecionados não poderão ser alterados, excluídos ou vinculados a contrato. O histórico e o documento serão preservados.</div>
    <div class="form-grid">
      <div class="form-group"><div class="form-label">Número do pregão *</div><input id="lic-oco-pregao" type="text" maxlength="100" placeholder="ex: 123/2026"></div>
      <div class="form-group"><div class="form-label">Data da ocorrência *</div><input id="lic-oco-data" type="date"></div>
      <div class="form-group full"><div class="form-label">Documento comprobatório * <span style="font-weight:400;color:var(--text3)">(PDF, JPG, PNG ou WEBP; até 10 MB)</span></div><input id="lic-oco-documento" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></div>
      <div class="form-group full"><div class="form-label">Observação</div><textarea id="lic-oco-observacao" rows="2" maxlength="1000" placeholder="Contexto adicional para a prestação de contas"></textarea></div>
    </div>
    <div style="font-size:12px;font-weight:700;margin:10px 0 6px">Selecione os itens e informe o resultado e o lote</div>
    <div id="lic-oco-itens" style="border:1px solid var(--border);border-radius:8px;overflow:hidden"></div>
    <div id="lic-oco-msg" class="fmsg" style="margin-top:10px"></div>
    <div class="modal-actions"><button type="button" onclick="fecharModalOcorrenciaLicitacao()">Cancelar</button><button type="button" class="btn-danger btn-solid" id="lic-oco-salvar" onclick="salvarOcorrenciaLicitacao()">Confirmar encerramento definitivo</button></div>
  </div>`;
  document.body.appendChild(modal);
  return modal;
}
function _licOcorrenciaHoje(){ return new Date().toISOString().slice(0,10); }
function _licOcorrenciaMsg(texto,tipo='err'){
  const el=document.getElementById('lic-oco-msg'); if(!el) return;
  el.textContent=texto||''; el.className='fmsg'+(texto?` ${tipo}`:'');
}
function abrirModalOcorrenciaLicitacao(processoId){
  if(!podeEditar('contratos')){ alert('Sem permissão para encerrar itens da licitação.'); return; }
  const processo=_licitacoesCache.find(p=>String(p.id)===String(processoId));
  const itens=_cpItens.filter(i=>String(i.processo_id)===String(processoId)&&!_cpSituacao(i).auto&&!_licItemContratado(i)&&!_licItemEncerrado(i));
  if(!processo||!itens.length){ if(window.toast) toast('Não há itens disponíveis para fracassar/desertar.','info'); return; }
  _licOcorrenciaContext={processo,itens};
  const modal=_licOcorrenciaEnsureModal();
  document.getElementById('lic-oco-processo').textContent=`${processo.identificador||('#'+processo.id)} — ${processo.objeto||'sem objeto'}`;
  document.getElementById('lic-oco-pregao').value='';
  document.getElementById('lic-oco-data').value=_licOcorrenciaHoje();
  document.getElementById('lic-oco-documento').value='';
  document.getElementById('lic-oco-observacao').value='';
  document.getElementById('lic-oco-itens').innerHTML=itens.map(it=>`<div class="lic-oco-item" data-id="${it.id}" style="display:grid;grid-template-columns:28px minmax(220px,1fr) 145px 170px;gap:8px;align-items:center;padding:9px 11px;border-top:1px solid var(--border)">
    <input type="checkbox" class="lic-oco-check" onchange="licOcorrenciaToggleItem(this)">
    <div><div style="font-size:12px;font-weight:700">${_sanEsc(it.descricao||'—')}</div><div style="font-size:10px;color:var(--text3)">Qtde ${it.qtde??'—'}</div></div>
    <select class="lic-oco-tipo" disabled><option value="FRACASSADO">FRACASSADO</option><option value="DESERTO">DESERTO</option></select>
    <input class="lic-oco-lote" type="text" maxlength="100" placeholder="Nº do lote *" disabled>
  </div>`).join('');
  const primeira=document.querySelector('#lic-oco-itens .lic-oco-item'); if(primeira) primeira.style.borderTop='0';
  _licOcorrenciaMsg('');
  modal.classList.add('active');
}
function licOcorrenciaToggleItem(check){
  const row=check.closest('.lic-oco-item'); if(!row) return;
  row.querySelectorAll('select,input.lic-oco-lote').forEach(el=>{el.disabled=!check.checked;});
  row.style.background=check.checked?'var(--red-bg)':'';
}
function fecharModalOcorrenciaLicitacao(){
  document.getElementById('modal-licitacao-ocorrencia')?.classList.remove('active');
  _licOcorrenciaContext=null;
}
function _licOcorrenciaMime(file){
  if(['application/pdf','image/jpeg','image/png','image/webp'].includes(file?.type)) return file.type;
  const ext=String(file?.name||'').split('.').pop().toLowerCase();
  return ({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'})[ext]||'';
}
function _licOcorrenciaNomeSeguro(nome){
  return String(nome||'documento').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(-160)||'documento';
}
async function salvarOcorrenciaLicitacao(){
  const ctx=_licOcorrenciaContext; if(!ctx) return;
  const numeroPregao=document.getElementById('lic-oco-pregao').value.trim();
  const data=document.getElementById('lic-oco-data').value;
  const observacao=document.getElementById('lic-oco-observacao').value.trim();
  const file=document.getElementById('lic-oco-documento').files?.[0];
  const mime=_licOcorrenciaMime(file);
  const selecionados=[...document.querySelectorAll('#lic-oco-itens .lic-oco-item')].filter(r=>r.querySelector('.lic-oco-check')?.checked).map(r=>({
    item_id:r.dataset.id,
    tipo:r.querySelector('.lic-oco-tipo').value,
    numero_lote:r.querySelector('.lic-oco-lote').value.trim()
  }));
  if(!numeroPregao){ _licOcorrenciaMsg('Informe o número do pregão.'); return; }
  if(!data){ _licOcorrenciaMsg('Informe a data da ocorrência.'); return; }
  if(!file){ _licOcorrenciaMsg('Anexe o documento comprobatório.'); return; }
  if(!mime){ _licOcorrenciaMsg('Formato inválido. Use PDF, JPG, PNG ou WEBP.'); return; }
  if(file.size<=0||file.size>10485760){ _licOcorrenciaMsg('O documento deve ter até 10 MB.'); return; }
  if(!selecionados.length){ _licOcorrenciaMsg('Selecione ao menos um item.'); return; }
  if(selecionados.some(i=>!i.numero_lote)){ _licOcorrenciaMsg('Informe o número do lote de cada item selecionado.'); return; }
  if(!await uiConfirm(`Encerrar definitivamente ${selecionados.length} item(ns) como FRACASSADO/DESERTO?\n\nEsta ação não poderá ser desfeita.`)) return;

  const btn=document.getElementById('lic-oco-salvar');
  const label=btn.textContent; btn.disabled=true; btn.textContent='Enviando documento...';
  const uuid=(globalThis.crypto&&typeof globalThis.crypto.randomUUID==='function')?globalThis.crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const path=`${ctx.processo.id}/${uuid}-${_licOcorrenciaNomeSeguro(file.name)}`;
  let enviado=false;
  try{
    const {error:uploadError}=await sb.storage.from(LIC_OCORRENCIA_BUCKET).upload(path,file,{contentType:mime,upsert:false});
    if(uploadError) throw uploadError;
    enviado=true; btn.textContent='Registrando ocorrências...';
    const {error}=await sb.rpc('registrar_licitacao_itens_ocorrencias',{
      p_processo_id:ctx.processo.id,
      p_numero_pregao:numeroPregao,
      p_data_ocorrencia:data,
      p_observacao:observacao||null,
      p_documento_path:path,
      p_documento_nome:file.name,
      p_documento_mime:mime,
      p_documento_tamanho:file.size,
      p_itens:selecionados
    });
    if(error) throw error;
    fecharModalOcorrenciaLicitacao();
    if(window.toast) toast(`${selecionados.length} item(ns) encerrado(s) definitivamente. O saldo das Emendas foi liberado.`,'ok');
    await loadLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){
    if(enviado){ try{ await sb.storage.from(LIC_OCORRENCIA_BUCKET).remove([path]); }catch(_){} }
    _licOcorrenciaMsg('Não foi possível concluir: '+(e.message||e));
  }finally{
    btn.disabled=false; btn.textContent=label;
  }
}
async function abrirDocumentoOcorrenciaLicitacao(ocorrenciaId){
  const ocorrencia=Object.values(_licOcorrenciasByItem).find(o=>String(o.id)===String(ocorrenciaId));
  if(!ocorrencia?.documento_path){ if(window.toast) toast('Documento não localizado.','err'); return; }
  const nova=window.open('','_blank','noopener');
  try{
    const {data,error}=await sb.storage.from(LIC_OCORRENCIA_BUCKET).createSignedUrl(ocorrencia.documento_path,300);
    if(error||!data?.signedUrl) throw error||new Error('Link não gerado.');
    if(nova) nova.location=data.signedUrl; else window.open(data.signedUrl,'_blank','noopener');
  }catch(e){ if(nova) nova.close(); if(window.toast) toast('Erro ao abrir documento: '+(e.message||e),'err'); }
}

let _ataPlanContext=null, _ataPlanEmendas=[];
function _ataPlanEnsureModal(){
  let modal=document.getElementById('modal-planejamento-emenda-ata');
  if(modal) return modal;
  modal=document.createElement('div');
  modal.id='modal-planejamento-emenda-ata'; modal.className='modal-overlay';
  modal.innerHTML=`<div class="modal-box" style="max-width:620px;width:100%">
    <div class="modal-title">Vincular Emenda à futura Ata</div>
    <p style="font-size:12px;color:var(--text2);margin:0 0 12px">Vínculo somente para planejamento e acompanhamento. Não cria requisição, AF, reserva nem consome saldo.</p>
    <div id="ata-plan-item" style="font-size:12px;font-weight:600;margin-bottom:10px"></div>
    <label class="field-label">Emenda</label><select id="ata-plan-emenda" onchange="ataPlanEmendaChange()" style="width:100%;margin-bottom:10px"><option value="">Selecione...</option></select>
    <label class="field-label">Item da Emenda</label><select id="ata-plan-emenda-item" style="width:100%;margin-bottom:10px"><option value="">Selecione...</option></select>
    <label class="field-label">Quantidade prevista</label><input id="ata-plan-qtde" type="number" min="0.0001" step="any" style="width:100%">
    <div id="ata-plan-msg" class="fmsg"></div>
    <div class="modal-actions"><button type="button" onclick="document.getElementById('modal-planejamento-emenda-ata').classList.remove('active')">Cancelar</button><button type="button" class="btn-primary" onclick="salvarPlanejamentoEmendaAta()">Salvar planejamento</button></div>
  </div>`;
  document.body.appendChild(modal); return modal;
}
async function abrirPlanejamentoEmendaAta(processoId,processoItemId){
  if(bloquearSeVisualiz('contratos')) return;
  const proc=_licitacoesCache.find(p=>String(p.id)===String(processoId));
  const item=_cpItens.find(i=>String(i.id)===String(processoItemId));
  if(!proc||!item||proc.natureza!=='ATA DE RP') return;
  _ataPlanContext={processoId:proc.id,processoItemId:item.id,secaoId:proc.secao_id||null,item};
  const modal=_ataPlanEnsureModal();
  document.getElementById('ata-plan-item').textContent=`Item/lote da futura Ata: ${item.descricao||'—'}`;
  document.getElementById('ata-plan-emenda-item').innerHTML='<option value="">Selecione...</option>';
  document.getElementById('ata-plan-qtde').value='';
  document.getElementById('ata-plan-msg').className='fmsg';
  const {data,error}=await sb.from('emendas').select('id,emenda,ano,parlamentar').order('ano',{ascending:false});
  if(error){ showMsg('ata-plan','Erro ao carregar emendas: '+error.message,'err'); return; }
  _ataPlanEmendas=data||[];
  document.getElementById('ata-plan-emenda').innerHTML='<option value="">Selecione...</option>'+_ataPlanEmendas.map(e=>`<option value="${e.id}">${_sanEsc(e.emenda||'?')}${e.ano?('/'+e.ano):''}${e.parlamentar?(' · '+_sanEsc(e.parlamentar)):''}</option>`).join('');
  modal.classList.add('active');
}
async function ataPlanEmendaChange(){
  const emendaId=document.getElementById('ata-plan-emenda')?.value;
  const sel=document.getElementById('ata-plan-emenda-item');
  sel.innerHTML='<option value="">Selecione...</option>'; if(!emendaId) return;
  const {data,error}=await sb.from('emenda_itens').select('id,item,qtde,unidade_beneficiada,unidade_entrega').eq('emenda_id',emendaId).order('item');
  if(error){ showMsg('ata-plan','Erro ao carregar itens: '+error.message,'err'); return; }
  const usados=await _neEmendaItensJaUsados((data||[]).map(i=>i.id));
  sel.innerHTML='<option value="">Selecione...</option>'+(data||[]).map(i=>{
    const usado=usados.has(String(i.id));
    const unidade=_preferUnidadeExec(i.unidade_beneficiada,i.unidade_entrega,'sem unidade');
    return `<option value="${i.id}" data-qtde="${i.qtde||''}" ${usado?'disabled':''}>${_sanEsc(i.item||'item')} · qtde ${i.qtde||'—'} · ${_sanEsc(unidade)}${usado?' · já vinculado':''}</option>`;
  }).join('');
}
async function salvarPlanejamentoEmendaAta(){
  const emendaId=document.getElementById('ata-plan-emenda')?.value||null;
  const itemSel=document.getElementById('ata-plan-emenda-item');
  const emendaItemId=itemSel?.value||null;
  const quantidade=Number(document.getElementById('ata-plan-qtde')?.value||0);
  const limite=Number(itemSel?.selectedOptions?.[0]?.dataset?.qtde||0);
  if(!_ataPlanContext||!emendaId||!emendaItemId||!quantidade){ showMsg('ata-plan','Selecione a Emenda, o item e informe a quantidade prevista.','err'); return; }
  if(limite&&quantidade>limite){ showMsg('ata-plan',`A quantidade prevista não pode superar a quantidade do item da Emenda (${limite}).`,'err'); return; }
  const btn=document.querySelector('#modal-planejamento-emenda-ata .btn-primary'); btn.disabled=true;
  const {error}=await sb.from('ata_planejamento_emendas').insert({processo_id:_ataPlanContext.processoId,processo_item_id:_ataPlanContext.processoItemId,emenda_id:emendaId,emenda_item_id:emendaItemId,secao_id:_ataPlanContext.secaoId,quantidade_prevista:quantidade,status:'PLANEJAMENTO'});
  btn.disabled=false;
  if(error){ showMsg('ata-plan','Erro ao salvar planejamento: '+error.message,'err'); return; }
  document.getElementById('modal-planejamento-emenda-ata').classList.remove('active');
  if(window.toast) toast('Vínculo de planejamento salvo. Nenhum saldo foi reservado.','ok');
  await loadLicitacoes();
  if(typeof loadData==='function'){ try{ await loadData(); }catch(_){} }
}
async function cancelarPlanejamentoEmendaAta(id){
  if(!await uiConfirm('Cancelar este vínculo de planejamento? Nenhuma execução será alterada.')) return;
  const {error}=await sb.from('ata_planejamento_emendas').update({status:'CANCELADO',updated_at:new Date().toISOString()}).eq('id',id).eq('status','PLANEJAMENTO');
  if(error){ if(window.toast) toast('Erro ao cancelar: '+error.message,'err'); return; }
  await loadLicitacoes();
  if(typeof loadData==='function'){ try{ await loadData(); }catch(_){} }
}

// ═══ CONTROLE DE PROCESSOS (gestão de status por item) ═══
let _cpProcessos=[], _cpItens=[], _cpStatusOpts=[], _cpStatusById={}, _cpSecretarias=[], _cpSecretariaById={}, _cpExpanded={};
let _ataPlanejamentosLicitacao=[];
const _cpHiddenStorageKey='licitacoes-itens-ocultos-v1';
let _cpHiddenItemKeys=new Set();
let _cpEditingItemKeys=new Set();
let _cpShowHiddenByProcess={};
try{
  const salvos=JSON.parse(sessionStorage.getItem(_cpHiddenStorageKey)||'[]');
  if(Array.isArray(salvos)) _cpHiddenItemKeys=new Set(salvos.map(String));
}catch(_){ }
function _cpVisualItemKey(pid,itemId,tipo='item'){ return `${tipo}:${pid}:${itemId}`; }
function _cpSalvarItensOcultos(){
  try{ sessionStorage.setItem(_cpHiddenStorageKey,JSON.stringify([..._cpHiddenItemKeys])); }catch(_){ }
}
function cpToggleItemOculto(pid,itemId,tipo='item'){
  const chave=_cpVisualItemKey(pid,itemId,tipo);
  if(_cpHiddenItemKeys.has(chave)) _cpHiddenItemKeys.delete(chave); else _cpHiddenItemKeys.add(chave);
  _cpEditingItemKeys.delete(chave);
  _cpSalvarItensOcultos();
  renderLicitacoes();
}
function cpToggleItemEditor(pid,itemId,tipo='item'){
  const chave=_cpVisualItemKey(pid,itemId,tipo);
  if(_cpEditingItemKeys.has(chave)) _cpEditingItemKeys.delete(chave); else _cpEditingItemKeys.add(chave);
  renderLicitacoes();
}
function cpToggleMostrarOcultos(pid){
  _cpShowHiddenByProcess[pid]=!_cpShowHiddenByProcess[pid];
  renderLicitacoes();
}
function _licNumero(valor){
  if(valor===null||valor===undefined||valor==='') return null;
  const numero=Number(valor);
  return Number.isFinite(numero)?numero:null;
}
function _licItemQuantidade(item){ return _licNumero(item?.qtde??item?.quantidade); }
function _licItemValorUnitario(item){ return _licNumero(item?.valor_contratado??item?.valor_estimado??item?.valor_unitario); }
function _licItemValorTotal(item){
  const quantidade=_licItemQuantidade(item),unitario=_licItemValorUnitario(item);
  return quantidade===null||unitario===null?null:quantidade*unitario;
}
function _licServicoQuantidadePeriodos(processo){
  const trimestral=_procProcessoEhTrimestral(processo);
  const quantidade=_licNumero(trimestral?processo?.servico_trimestral_ciclos:processo?.servico_mensal_meses);
  if(quantidade&&quantidade>0) return quantidade;
  const valorPeriodo=_licNumero(trimestral?processo?.servico_trimestral_valor_trimestral:processo?.servico_mensal_valor_mensal);
  const valorGlobal=_licNumero(trimestral?processo?.servico_trimestral_valor_global:processo?.servico_mensal_valor_global);
  const calculada=valorPeriodo&&valorGlobal?valorGlobal/valorPeriodo:null;
  return calculada&&Number.isFinite(calculada)&&calculada>0?calculada:1;
}
function _licServicoValorGlobalItem(item,processo){
  const valorPeriodo=_licItemValorTotal(item);
  return valorPeriodo===null?null:valorPeriodo*_licServicoQuantidadePeriodos(processo);
}
function _licValorHtml(valor){ return valor===null?'—':fmtFull(valor); }
function _licUnidadesBeneficiadas(item,planos=[]){
  const nomes=[];
  const adicionar=valor=>{ const nome=String(valor||'').trim(); if(nome&&!nomes.includes(nome)) nomes.push(nome); };
  adicionar(item?.unidades?.nome);
  adicionar(item?.unidade_destino);
  planos.forEach(v=>{
    const ei=v?.emenda_itens||{};
    adicionar(_preferUnidadeExec(ei.unidade_beneficiada,ei.unidade_entrega,''));
  });
  return nomes;
}
function _licUnidadesHtml(item,planos=[]){
  const nomes=_licUnidadesBeneficiadas(item,planos);
  return nomes.length?`<div class="lic-item-beneficiadas" title="Unidade beneficiada ou de destino">📍 ${nomes.map(_sanEsc).join(' · ')}</div>`:'';
}
function _licEmendasItemHtml(item,planos=[]){
  const numeros=[];
  const adicionar=em=>{
    const numero=String(em?.emenda||'').trim();
    const ano=String(em?.ano||'').trim();
    if(!numero) return;
    const numeroAno=ano&&!numero.includes('/'+ano)?`${numero}/${ano}`:numero;
    if(!numeros.includes(numeroAno)) numeros.push(numeroAno);
  };
  adicionar(item?.emendas);
  (planos||[]).forEach(v=>adicionar(v?.emendas));
  return numeros.length?`<div class="lic-item-emendas">Emenda ${numeros.map(_sanEsc).join(' · ')}</div>`:'';
}
function _cpSituacaoDesde(item){ return item?._situacaoFluxo?item._situacaoFluxo.desde:item?.status_lic_desde; }
function _cpSituacaoAtualizada(item){ return item?._situacaoFluxo?item._situacaoFluxo.atualizadoEm:item?.status_lic_atualizado_em; }
function _cpDesdeResumoHtml(item,dataAlternativa=null){
  const data=dataAlternativa||_cpSituacaoDesde(item), atualizada=_cpSituacaoAtualizada(item);
  return `<div class="lic-item-status-meta">Desde ${_sanEsc(_cpDataCurta(data)||'—')}${data?` · ${_sanEsc(_cpDesde(data)||'')}`:''}${atualizada?` · atualizado em ${_sanEsc(_cpDataCurta(atualizada)||'—')}`:''}</div>`;
}
function _cpSituacaoResumoHtml(item){
  const situacao=_cpSituacao(item);
  const secretaria=_cpSecretariaById[item?.status_lic_secretaria_id]||item?.secretarias;
  const secretariaNome=secretaria?.sigla||situacao.orgao||'Sem secretaria';
  const texto=situacao.auto?situacao.nome:(String(item?.status_lic_texto||'').trim()||(situacao.nome||'Indefinido'));
  return `<div class="lic-item-status-readonly"><span>${_sanEsc(secretariaNome)}</span><strong>${_sanEsc(texto)}</strong></div>${_cpDesdeResumoHtml(item)}`;
}
function _cpOrgaoCor(o){ return o==='SEAD'?'#d8a730':(o==='CONTROLADORIA'?'#7c5cd6':'var(--blue)'); }
async function _cpFetchAllItens(){
  let all=[], from=0; const size=1000;
  while(true){
    const {data,error}=await sb.from('itens')
      .select('id,processo_id,descricao,codigo_siam,unidade_medida,qtde,valor_estimado,valor_contratado,prazo_entrega_dias,fonte_tipo,fonte_descricao,emenda_id,emenda_item_id,unidade_destino_id,status,status_lic_id,status_lic_secretaria_id,status_lic_texto,status_lic_desde,contrato_id,secretarias(sigla),unidades(nome),emendas(tipo,parlamentar,emenda,ano)')
      .not('processo_id','is',null).order('processo_id').range(from,from+size-1);
    if(error) throw error;
    all=all.concat(data||[]);
    if(!data||data.length<size) break;
    from+=size;
  }
  const atualizadoPorItem={};
  try{
    let hist=[], hfrom=0;
    while(true){
      const {data,error}=await sb.from('itens_status_historico').select('item_id,created_at').not('item_id','is',null).order('created_at',{ascending:false}).range(hfrom,hfrom+size-1);
      if(error) throw error;
      hist=hist.concat(data||[]);
      if(!data||data.length<size) break;
      hfrom+=size;
    }
    hist.forEach(h=>{ if(atualizadoPorItem[h.item_id]===undefined) atualizadoPorItem[h.item_id]=h.created_at; });
  }catch(_){ }
  all.forEach(it=>{ it.status_lic_atualizado_em=atualizadoPorItem[it.id]||null; });
  return all;
}
function _cpSecretariaOptions(selecionada=''){ return _cpSecretarias.map(s=>`<option value="${s.id}"${String(s.id)===String(selecionada)?' selected':''}>${_sanEsc(s.sigla)} — ${_sanEsc(s.nome)}</option>`).join(''); }
function _cpSituacao(item){
  const ocorrencia=_licItemOcorrencia(item);
  if(ocorrencia) return {nome:ocorrencia.tipo,orgao:null,auto:true,ocorrencia:true};
  if(item?._situacaoFluxo) return item._situacaoFluxo;
  const auto=_cpStatusById[item?.status_lic_id];
  if(auto&&auto.automatico) return {nome:auto.nome,orgao:auto.orgao,auto:true};
  const sec=_cpSecretariaById[item?.status_lic_secretaria_id]||item?.secretarias;
  const texto=String(item?.status_lic_texto||'').trim();
  if(sec&&texto) return {nome:`${sec.sigla} – ${texto}`,orgao:sec.sigla,auto:false};
  return auto?{nome:auto.nome,orgao:auto.orgao,auto:false}:{nome:'Indefinido',orgao:null,auto:false};
}
function _cpSituacaoEditor(secretariaId,textoId,item,acao,opcoes={}){
  const sec=item?.status_lic_secretaria_id||'';
  const texto=_sanEsc(String(item?.status_lic_texto||'')).replace(/"/g,'&quot;');
  const desdeId=opcoes.desdeId||'';
  const desde=desdeId?`<label class="lic-item-editor-date">Desde <input id="${desdeId}" type="date" value="${_cpDataInput(item?.status_lic_desde)}"></label>`:'';
  const cancelar=opcoes.cancelar?`<button type="button" class="lic-item-btn" onclick="${opcoes.cancelar}">Cancelar</button>`:'';
  return `<div class="lic-item-editor"><select id="${secretariaId}" data-search="off"><option value="">Secretaria...</option>${_cpSecretariaOptions(sec)}</select><input id="${textoId}" type="text" maxlength="55" value="${texto}" placeholder="Situação (até 55 caracteres)">${desde}<div class="lic-item-editor-actions"><button type="button" class="lic-item-btn primary" onclick="${acao}">Salvar</button>${cancelar}</div></div>`;
}
function _cpRollup(items){
  const situacoes=[...new Set(items.map(i=>_cpSituacao(i).nome))];
  if(situacoes.length===1) return _cpSituacao(items[0]);
  return {nome:'Vários', orgao:null, auto:false};
}
function _cpStatusBadge(r){
  const cor = r.ocorrencia ? 'var(--red)' : (r.contratado ? 'var(--green)' : (r.nome==='Indefinido' ? 'var(--text3)' : (r.nome==='Vários' ? 'var(--text2)' : _cpOrgaoCor(r.orgao))));
  const dot = r.auto?'<span style="width:7px;height:7px;border-radius:50%;background:var(--blue);display:inline-block;margin-right:5px"></span>':'';
  return `<span style="display:inline-flex;align-items:center;font-size:11px;font-weight:600;color:${cor};background:${r.ocorrencia?'var(--red-bg)':'var(--surface2)'};border:1px solid ${r.ocorrencia?'var(--red)':'var(--border)'};padding:3px 9px;border-radius:20px">${dot}${_sanEsc(r.nome)}</span>`;
}
function _cpDesde(d){ if(!d) return ''; const dias=Math.floor((Date.now()-new Date(d).getTime())/86400000); return dias<=0?'hoje':('há '+dias+'d'); }
function _cpDataInput(d){ return d?String(d).slice(0,10):''; }
function _cpDataCurta(d){ return _licExcelData(d); }
function cpToggle(pid){ _cpExpanded[pid]=!_cpExpanded[pid]; renderLicitacoes(); }
async function _cpGravarStatus(itemId, secretariaId, texto, desde){
  const itemAtual=_cpItens.find(i=>String(i.id)===String(itemId));
  if(itemAtual&&(_cpSituacao(itemAtual).auto||_licItemContratado(itemAtual))) throw new Error('A situação deste item é controlada pelo fluxo de execução.');
  const secretaria=_cpSecretariaById[secretariaId];
  const situacao=String(texto||'').trim();
  if(!secretaria||!situacao) throw new Error('Informe a secretaria e a situação.');
  if(situacao.length>55) throw new Error('A situação pode ter no máximo 55 caracteres.');
  const agora=desde?new Date(desde+'T12:00:00').toISOString():new Date().toISOString();
  const {error}=await sb.from('itens').update({status_lic_id:null,status_lic_secretaria_id:Number(secretariaId),status_lic_texto:situacao,status_lic_desde:agora}).eq('id',itemId);
  if(error) throw error;
  try{ await sb.from('itens_status_historico').insert({item_id:itemId, status_id:null, status_nome:`${secretaria.sigla} – ${situacao}`, mudado_por:currentUser?.id||null, origem:'manual'}); }catch(_){}
  const local=_cpItens.find(i=>String(i.id)===String(itemId)); if(local){ local.status_lic_id=null; local.status_lic_secretaria_id=Number(secretariaId); local.secretarias={sigla:secretaria.sigla}; local.status_lic_texto=situacao; local.status_lic_desde=agora; local.status_lic_atualizado_em=new Date().toISOString(); }
}
async function cpSalvarSituacaoItem(itemId){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const secretariaId=document.getElementById(`cp-secretaria-${itemId}`)?.value||'';
  const texto=document.getElementById(`cp-texto-${itemId}`)?.value||'';
  const desde=document.getElementById(`cp-desde-${itemId}`)?.value||'';
  try{ await _cpGravarStatus(itemId,secretariaId,texto,desde||null); _cpEditingItemKeys.delete(_cpVisualItemKey(_cpItens.find(i=>String(i.id)===String(itemId))?.processo_id,itemId)); renderLicitacoes(); if(typeof loadData==='function') await loadData(); }
  catch(e){ alert('Erro ao salvar: '+(e.message||e)); }
}
async function cpSetItemStatus(itemId, val, desde){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const statusId=val?Number(val):null;
  try{
    await _cpGravarStatus(itemId, statusId, '', desde||null);
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro ao salvar: '+(e.message||e)); renderLicitacoes(); }
}
async function cpSetItemDesde(itemId, val){
  if(!podeEditar('contratos')){ alert('Sem permissÃ£o.'); return; }
  const item=_cpItens.find(i=>String(i.id)===String(itemId));
  if(!item) return;
  try{
    await _cpGravarStatus(itemId, item.status_lic_secretaria_id, item.status_lic_texto, val||null);
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro ao salvar a data: '+(e.message||e)); renderLicitacoes(); }
}
async function cpBulkApply(pid){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const secretariaId=document.getElementById('cp-bulk-secretaria-'+pid)?.value||'';
  const texto=document.getElementById('cp-bulk-texto-'+pid)?.value||'';
  const val=''; // compatibilidade com a mensagem de confirmação legada abaixo
  if(!secretariaId||!String(texto).trim()){ alert('Informe a secretaria e a situação para aplicar.'); return; }
  if(String(texto).trim().length>55){ alert('A situação pode ter no máximo 55 caracteres.'); return; }
  const desde=document.getElementById('cp-bulk-desde-'+pid)?.value||'';
  if(!desde){ alert('Informe a data "Desde" para aplicar o status.'); return; }
  const alvos=_cpItens.filter(i=>String(i.processo_id)===String(pid) && !_cpSituacao(i).auto && !_licItemContratado(i) && !_licItemEncerrado(i));
  if(!alvos.length){ alert('Nenhum item editável neste processo (os já contratados/executados são controlados em outras abas).'); return; }
  if(!confirm(`Aplicar "${_cpSecretariaById[secretariaId]?.sigla} – ${String(texto).trim()}" desde ${desde.split('-').reverse().join('/')} a ${alvos.length} item(ns)?`)) return;
  try{
    for(const it of alvos){ await _cpGravarStatus(it.id, secretariaId, texto, desde); }
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro: '+(e.message||e)); renderLicitacoes(); }
}
async function _cpGravarStatusServicoMensal(pid, indice, secretariaId, texto, desde){
  const processo=_licitacoesCache.find(p=>String(p.id)===String(pid));
  if(!processo) throw new Error('Processo não encontrado.');
  const trimestral=_procProcessoEhTrimestral(processo);
  const coluna=trimestral?'servico_trimestral_itens':'servico_mensal_itens';
  const itens=_procServicoMensalItensFromValor(processo[coluna]).map(it=>({...it}));
  const item=itens[indice];
  if(!item) throw new Error('Item de serviço não encontrado.');
  const agora=desde?new Date(desde+'T12:00:00').toISOString():new Date().toISOString();
  const secretaria=_cpSecretariaById[secretariaId];
  const situacao=String(texto||'').trim();
  if(!secretaria||!situacao) throw new Error('Informe a secretaria e a situação.');
  if(situacao.length>55) throw new Error('A situação pode ter no máximo 55 caracteres.');
  item.status_lic_id=null;
  item.status_lic_secretaria_id=Number(secretariaId);
  item.status_lic_texto=situacao;
  item.status_lic_desde=agora;
  item.status_lic_atualizado_em=new Date().toISOString();
  const {error}=await sb.from('processos').update({[coluna]:itens}).eq('id',pid);
  if(error) throw error;
  processo[coluna]=itens;
}
async function cpSalvarSituacaoServicoMensal(pid, indice){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const secretariaId=document.getElementById(`cp-serv-secretaria-${pid}-${indice}`)?.value||'';
  const texto=document.getElementById(`cp-serv-texto-${pid}-${indice}`)?.value||'';
  const desde=document.getElementById(`cp-serv-desde-${pid}-${indice}`)?.value||'';
  try{ await _cpGravarStatusServicoMensal(pid,Number(indice),secretariaId,texto,desde||null); _cpEditingItemKeys.delete(_cpVisualItemKey(pid,indice,'servico')); renderLicitacoes(); if(typeof loadData==='function') await loadData(); }
  catch(e){ alert('Erro ao salvar: '+(e.message||e)); }
}
async function cpSetServicoMensalItemStatus(pid, indice, val, desde){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  try{
    await _cpGravarStatusServicoMensal(pid, Number(indice), val?Number(val):null, '', desde||null);
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro ao salvar: '+(e.message||e)); renderLicitacoes(); }
}
async function cpSetServicoMensalItemDesde(pid, indice, desde){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const processo=_licitacoesCache.find(p=>String(p.id)===String(pid));
  const item=_procServicoPeriodicoItens(processo)[Number(indice)];
  if(!item) return;
  try{
    await _cpGravarStatusServicoMensal(pid, Number(indice), item.status_lic_secretaria_id, item.status_lic_texto, desde||null);
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro ao salvar a data: '+(e.message||e)); renderLicitacoes(); }
}
async function cpBulkApplyServicoMensal(pid){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const secretariaId=document.getElementById('cp-bulk-secretaria-'+pid)?.value||'';
  const texto=document.getElementById('cp-bulk-texto-'+pid)?.value||'';
  const val=''; // compatibilidade com a mensagem de confirmação legada abaixo
  if(!secretariaId||!String(texto).trim()){ alert('Informe a secretaria e a situação para aplicar.'); return; }
  if(String(texto).trim().length>55){ alert('A situação pode ter no máximo 55 caracteres.'); return; }
  const desde=document.getElementById('cp-bulk-desde-'+pid)?.value||'';
  if(!desde){ alert('Informe a data "Desde" para aplicar o status.'); return; }
  const processo=_licitacoesCache.find(p=>String(p.id)===String(pid));
  const itens=_procServicoPeriodicoItens(processo);
  if(!itens.length){ alert('Nenhum item de serviço encontrado neste processo.'); return; }
  if(!confirm(`Aplicar "${_cpStatusById[Number(val)]?.nome}" desde ${desde.split('-').reverse().join('/')} a ${itens.length} item(ns) de serviço?`)) return;
  try{
    for(let indice=0;indice<itens.length;indice++) await _cpGravarStatusServicoMensal(pid, indice, secretariaId, texto, desde);
    renderLicitacoes();
    if(typeof loadData==='function') await loadData();
  }catch(e){ alert('Erro: '+(e.message||e)); renderLicitacoes(); }
}

async function preencherSelectStatusProcesso(){
  const sel=document.getElementById('proc-status'); if(!sel) return;
  const FALLBACK=['Em elaboração','Aguardando abertura','Em andamento','Aguardando homologação','Homologado','Contratado','Suspenso','Cancelado','Concluído'];
  const {data,error}=await sb.from('status_opcoes').select('nome').eq('contexto','processo').eq('ativo',true).order('ordem');
  const lista=((!error&&data&&data.length)?data.map(s=>s.nome):FALLBACK);
  sel.innerHTML='<option value="">Selecione...</option>'+lista.map(s=>`<option>${_sanEsc(s)}</option>`).join('');
}
async function abrirNovoProcesso(opcoes={}){
  if(!podeEditar('contratos')&&!_isAdmin()){alert('Sem permissão.');return;}
  const itensEmenda=Array.isArray(opcoes.itensEmenda)?opcoes.itensEmenda:[];
  _procEditId=null;
  document.getElementById('proc-valor').dataset.calculadoPorItens='';
  document.getElementById('proc-locacao-meses').value='';
  document.getElementById('proc-locacao-valor-mensal').value='';
  document.getElementById('proc-titulo').textContent='➕ Novo processo';
  ['proc-identificador','proc-sei-link','proc-tipo-outro','proc-sc','proc-objeto','proc-modalidade','proc-valor','proc-obs'].forEach(id=>document.getElementById(id).value='');
  _procServicoMensalIds().forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
  const ciclosEl=document.getElementById('proc-serv-trimestral-ciclos'); if(ciclosEl) ciclosEl.value='';
  document.getElementById('proc-serv-mensal-itens-lista').innerHTML='';
  document.getElementById('proc-tipo').value='';
  _procTipoChange();
  document.getElementById('proc-natureza').value=opcoes.natureza||'';
  document.getElementById('proc-categoria-nova').value='';
  await _preencherSelectCategoriaProcesso('');
  document.getElementById('proc-tipo-servico').value='';
  const demandaMesesEl=document.getElementById('proc-serv-demanda-meses'); if(demandaMesesEl) demandaMesesEl.value='';
  await preencherSelectStatusProcesso();
  await preencherSelectSecoes('proc-secao', false);
  await _procCarregarUnidadesMedidaUsadas();
  aplicarSecaoTextoFormulario('proc-secao');
  _procItensLoaded=[];
  _procSaldoCache={};
  _procEditOldByEmenda={};
  document.getElementById('proc-itens-lista').innerHTML='';
  const saldoResumo=document.getElementById('proc-emenda-saldo-resumo'); if(saldoResumo){saldoResumo.style.display='none';saldoResumo.innerHTML='';}
  const _impBox=document.getElementById('proc-import-box'); if(_impBox){_impBox.style.display='none';_impBox.innerHTML='';}
  procNaturezaChange();
  if(itensEmenda.length){
    itensEmenda.forEach(item=>procAddItemRow(item,{adiarAtualizacao:true}));
    _renderProcItensVazio();
    _recalcProcValorEstimado();
    _procAplicarModoAta();
  }else{
    _renderProcItensVazio();
  }
  document.getElementById('proc-msg').className='fmsg';
  document.getElementById('modal-processo').classList.add('active');
}
async function abrirEditarProcesso(id){
  const p=_licitacoesCache.find(x=>String(x.id)===String(id)); if(!p) return;
  _procEditId=p.id;
  document.getElementById('proc-valor').dataset.calculadoPorItens='';
  document.getElementById('proc-itens-lista').innerHTML='';
  _procSaldoCache={};
  _procEditOldByEmenda={};
  document.getElementById('proc-titulo').textContent='✏️ Editar processo';
  document.getElementById('proc-identificador').value=p.identificador||'';
  document.getElementById('proc-sei-link').value=p.link_publico_sei||'';
  const tipoPadrao=['CPL','SEI'].includes(p.tipo)?p.tipo:(p.tipo?'OUTRO':'');
  document.getElementById('proc-tipo').value=tipoPadrao;
  document.getElementById('proc-tipo-outro').value=tipoPadrao==='OUTRO'?(p.tipo||''):'';
  document.getElementById('proc-sc').value=p.sc||'';
  _procTipoChange();
  document.getElementById('proc-natureza').value=p.natureza||'';
  document.getElementById('proc-locacao-meses').value=p.locacao_meses??'';
  document.getElementById('proc-categoria-nova').value='';
  await _preencherSelectCategoriaProcesso(p.categoria_id||'');
  const tipoServicoSelect=document.getElementById('proc-tipo-servico');
  if(p.tipo_servico==='Serviço por escopo fechado'&&![...tipoServicoSelect.options].some(o=>o.value===p.tipo_servico)) { const legado=new Option('Serviço por escopo fechado — legado',p.tipo_servico); legado.disabled=true; tipoServicoSelect.add(legado); }
  tipoServicoSelect.value=p.tipo_servico||'';
  _procCarregarServicoMensalItens(p);
  const trimestral=_procProcessoEhTrimestral(p);
  document.getElementById('proc-serv-mensal-meses').value=trimestral?(p.servico_trimestral_meses??''):(p.servico_mensal_meses??'');
  document.getElementById('proc-serv-mensal-valor-mensal').value=trimestral?(p.servico_trimestral_valor_trimestral??''):(p.servico_mensal_valor_mensal??'');
  document.getElementById('proc-serv-mensal-valor-global').value=trimestral?(p.servico_trimestral_valor_global??''):(p.servico_mensal_valor_global??'');
  const ciclosEl=document.getElementById('proc-serv-trimestral-ciclos'); if(ciclosEl) ciclosEl.value=trimestral?(p.servico_trimestral_ciclos??''):'';
  const demandaMesesEl=document.getElementById('proc-serv-demanda-meses'); if(demandaMesesEl) demandaMesesEl.value=p.servico_demanda_meses??'';
  document.getElementById('proc-objeto').value=p.objeto||'';
  document.getElementById('proc-modalidade').value=p.modalidade||'';
  document.getElementById('proc-valor').value=p.valor_estimado??'';
  document.getElementById('proc-obs').value=p.observacao||'';
  preencherSelectStatusProcesso().then(()=>{document.getElementById('proc-status').value=p.status||'';});
  preencherSelectSecoes('proc-secao', false, p.secao).then(()=>aplicarSecaoTextoFormulario('proc-secao',p.secao||''));
  await _procCarregarUnidadesMedidaUsadas();
  const _impBox=document.getElementById('proc-import-box'); if(_impBox){_impBox.style.display='none';_impBox.innerHTML='';}
  procNaturezaChange();
  procRecalcServicoMensal();
  _carregarProcItens(p.id);
  document.getElementById('proc-msg').className='fmsg';
  document.getElementById('modal-processo').classList.add('active');
}
async function excluirProcesso(id){
  if(!podeEditar('contratos')){ alert('Sem permissão.'); return; }
  const p=_licitacoesCache.find(x=>String(x.id)===String(id));
  if(!p) return;
  let previa;
  try{
    const {data,error}=await sb.rpc('excluir_processo_licitacao',{p_processo_id:p.id,p_dry_run:true});
    if(error) throw error;
    previa=data||{};
  }catch(e){ alert('Não foi possível verificar a exclusão: '+(e.message||e)); return; }
  const counts=previa.counts||{};
  if(previa.blocked){
    alert('Este processo não pode ser excluído porque já possui registros operacionais (contrato/ATA, empenho, nota fiscal, entrega ou execução).');
    return;
  }
  const nItens=Number(previa.itens||0);
  const msg='Excluir o processo "'+(p.identificador||('#'+p.id))+'"?\n\n'+
    'O vínculo dos itens de emenda será desfeito e '+nItens+' item(ns) técnico(s) da licitação serão removidos.\n\nEsta ação não pode ser desfeita.';
  if(!confirm(msg)) return;
  try{
    const {error}=await sb.rpc('excluir_processo_licitacao',{p_processo_id:p.id,p_dry_run:false});
    if(error) throw error;
    alert('Processo excluído.');
    await loadLicitacoes();
    if(typeof loadData==='function') await loadData();
    if(typeof loadAtas==='function') await loadAtas();
  }catch(e){ alert('Erro ao excluir processo: '+(e.message||e)); }
}
// SEI = somente números e separadores (. / -). CPL e demais tipos podem ter letras.
function _procTipoChange(){
  const tipo=document.getElementById('proc-tipo')?.value||'';
  const outro=tipo==='OUTRO';
  const wrap=document.getElementById('proc-tipo-outro-wrap');
  if(wrap) wrap.style.display=outro?'flex':'none';
  const linkWrap=document.getElementById('proc-sei-link-wrap');
  const linkInput=document.getElementById('proc-sei-link');
  if(linkWrap) linkWrap.style.display=tipo==='SEI'?'flex':'none';
  if(linkInput) linkInput.required=tipo==='SEI';
  _procIdentFiltrar();
}
function _procIdentFiltrar(){
  const inp=document.getElementById('proc-identificador'); if(!inp) return;
  _procCodigoNumericoFiltrar(inp);
}
function _procCodigoNumericoFiltrar(inp){
  if(!inp) return;
  const limpo=inp.value.replace(/[^0-9./-]/g,'');
  if(limpo!==inp.value){
    const p=inp.selectionStart;
    const removidos=inp.value.length-limpo.length;
    inp.value=limpo;
    try{ inp.setSelectionRange(Math.max(0,p-removidos),Math.max(0,p-removidos)); }catch(_){}
  }
}
let _procSalvando=false;
async function salvarProcesso(){
  if(_procSalvando) return;
  _procSalvando=true;
  const btn=document.querySelector('#modal-processo .btn-primary');
  if(btn) btn.disabled=true;
  try{ await _salvarProcessoValidado(); }
  catch(e){ showMsg('proc','Erro ao salvar: '+(e.message||e),'err'); }
  finally{ _procSalvando=false; if(btn) btn.disabled=false; }
}
async function _salvarProcessoValidado(){
  const ident=document.getElementById('proc-identificador').value.trim();
  const tipoSelecionado=document.getElementById('proc-tipo').value;
  const tipoOutro=document.getElementById('proc-tipo-outro')?.value.trim()||'';
  const tipo=tipoSelecionado==='OUTRO'?tipoOutro:tipoSelecionado;
  const linkSeiInformado=document.getElementById('proc-sei-link')?.value.trim()||'';
  const linkPublicoSei=tipo==='SEI'?_procLinkPublicoSeguro(linkSeiInformado):null;
  const sc=document.getElementById('proc-sc')?.value.trim()||null;
  const status=document.getElementById('proc-status')?.value||null;
  const natureza=document.getElementById('proc-natureza').value;
  const categoriaSelecionada=document.getElementById('proc-categoria')?.value||'';
  const tipoServico=document.getElementById('proc-tipo-servico')?.value||'';
  const servicoMensal=_procLerServicoMensal();
  const servicoDemandaMeses=Number(document.getElementById('proc-serv-demanda-meses')?.value||0);
  const secao=document.getElementById('proc-secao').value;
  const secaoId=_secoesOrganizacionais.find(s=>s.sigla===secao)?.id||null;
  const objeto=document.getElementById('proc-objeto').value.trim();
  if(!ident||!tipo||!natureza||!categoriaSelecionada||!secao||!objeto){showMsg('proc','Preencha os campos obrigatórios (*): Identificador, Tipo, Natureza, Categoria, Seção e Objeto.','err');return;}
  if(tipo==='SEI'&&!linkSeiInformado){showMsg('proc','Informe o link público do processo SEI.','err');document.getElementById('proc-sei-link')?.focus();return;}
  if(tipo==='SEI'&&!linkPublicoSei){showMsg('proc','O link público do processo SEI deve começar com http:// ou https:// e não pode conter espaços.','err');document.getElementById('proc-sei-link')?.focus();return;}
  if(natureza==='SERVIÇO'&&!tipoServico){showMsg('proc','Preencha o campo obrigatório (*): Tipo do serviço.','err');return;}
  if(_procEhServicoPeriodicoFixo()&&!_procServicoMensalValido(servicoMensal)){showMsg('proc',`Preencha todos os campos obrigatórios do Serviço ${_procEhServicoTrimestralFixo()?'trimestral':'mensal'} valor fixo.`,'err');return;}
  if(tipo==='SEI' && /[A-Za-zÀ-ÿ]/.test(ident)){showMsg('proc','Processo SEI: o identificador deve conter apenas números e separadores (. / -), sem letras.','err');return;}
  if(_procEhServicoDemanda()&&!document.querySelectorAll('#proc-itens-lista .proc-item-card').length){showMsg('proc','Servico por demanda/execucao precisa de pelo menos 1 item cadastrado.','err');return;}
  if(_procEhServicoDemanda()&&servicoDemandaMeses<=0){showMsg('proc','Informe a vigencia em meses do servico por demanda/execucao.','err');return;}
  const erroLocacao=_procValidarItensLocacao();
  if(erroLocacao){showMsg('proc',erroLocacao,'err');return;}
  const erroPrazo=_procValidarPrazosEntrega(natureza);
  if(erroPrazo){showMsg('proc',erroPrazo,'err');return;}
  const usaItens=natureza==='AQUISIÇÃO'||natureza==='ATA DE RP'||natureza==='LOCAÇÃO'||_procUsaItensServico();
  let itensPreparados;
  try{ if(usaItens) itensPreparados=_prepararProcItens(natureza); }
  catch(e){ showMsg('proc',e.message||String(e),'err'); return; }
  let categoriaId;
  try{ categoriaId=await _resolverCategoriaProcesso(); }
  catch(e){ showMsg('proc','Categoria: '+(e.message||e),'err'); return; }
  const dados={
    identificador:ident,
    tipo,
    link_publico_sei:linkPublicoSei,
    sc,
    natureza,
    categoria_id:categoriaId,
    tipo_servico:natureza==='SERVIÇO'?tipoServico:null,
    objeto,
    modalidade:document.getElementById('proc-modalidade').value.trim()||null,
    status,
    secao,
    secao_id:secaoId,
    valor_estimado:_procEhServicoPeriodicoFixo()?servicoMensal.servico_mensal_valor_global:(document.getElementById('proc-valor').value?Number(document.getElementById('proc-valor').value):null),
    servico_mensal_itens:_procEhServicoMensalFixo()?servicoMensal.servico_mensal_itens:null,
    servico_mensal_meses:_procEhServicoMensalFixo()?servicoMensal.servico_mensal_meses:null,
    servico_mensal_valor_mensal:_procEhServicoMensalFixo()?servicoMensal.servico_mensal_valor_mensal:null,
    servico_mensal_valor_global:_procEhServicoMensalFixo()?servicoMensal.servico_mensal_valor_global:null,
    servico_trimestral_itens:_procEhServicoTrimestralFixo()?servicoMensal.servico_mensal_itens:null,
    servico_trimestral_meses:_procEhServicoTrimestralFixo()?servicoMensal.servico_mensal_meses:null,
    servico_trimestral_ciclos:_procEhServicoTrimestralFixo()?servicoMensal.servico_trimestral_ciclos:null,
    servico_trimestral_valor_trimestral:_procEhServicoTrimestralFixo()?servicoMensal.servico_mensal_valor_mensal:null,
    servico_trimestral_valor_global:_procEhServicoTrimestralFixo()?servicoMensal.servico_mensal_valor_global:null,
    servico_demanda_meses:_procEhServicoDemanda()?servicoDemandaMeses:null,
    locacao_meses:_procEhLocacao()?Number(document.getElementById('proc-locacao-meses').value):null,
    observacao:document.getElementById('proc-obs').value.trim()||null,
  };
  const btn=document.querySelector('#modal-processo .btn-primary'); btn.disabled=true;
  const res=_procEditId
    ? await sb.from('processos').update(dados).eq('id',_procEditId).select('id').single()
    : await sb.from('processos').insert(dados).select('id').single();
  if(res.error){btn.disabled=false;showMsg('proc','Erro: '+res.error.message,'err');return;}
  const procId=res.data?.id||_procEditId;
  // O cadastro já existe: qualquer tentativa posterior deve atualizar este mesmo ID.
  _procEditId=procId;
  if(usaItens){
    try{ await _persistProcItens(procId, natureza, itensPreparados); }
    catch(e){ btn.disabled=false; showMsg('proc','Processo salvo, mas erro nos itens: '+(e.message||e),'err'); await loadLicitacoes(); return; }
  }
  btn.disabled=false;
  showMsg('proc','✓ Salvo!','ok');
  await loadLicitacoes();
  setTimeout(()=>document.getElementById('modal-processo').classList.remove('active'),700);
}
// ═══ ITENS PREVISTOS DO PROCESSO (Fase 1) ═══
let _procItensLoaded=[];
const PROC_TIPO_SERVICO_DEMANDA_NORM='servico por demanda/execucao';
const PROC_FONTES=[['emenda','Emenda'],['recurso_proprio','Recurso próprio'],['outra','Outro']];
const PROC_UNIDADES_MEDIDA=[
  ['UN','UNIDADE','Contagem','fralda, cadeira, equipamento'],['PÇ','PEÇA','Contagem','material, componente'],['PAR','PAR','Contagem','luvas especiais, peças pareadas'],['DZ','DÚZIA','Contagem','materiais fornecidos por dúzia'],['CTO','CENTO','Contagem','copos, descartáveis'],['MIL','MILHEIRO','Contagem','impressos, embalagens'],['CJ','CONJUNTO','Contagem','instrumental, mobiliário'],['JG','JOGO','Contagem','instrumental, ferramentas'],['KIT','KIT','Contagem','kits odontológicos, testes'],
  ['BL','BLOCO','Apresentação','formulários, papel'],['CX','CAIXA','Apresentação','medicamentos, luvas, materiais'],['EMB','EMBALAGEM','Apresentação','dietas, insumos'],['FD','FARDO','Apresentação','papel, limpeza'],['FR','FRASCO','Apresentação','produtos líquidos'],['GL','GALÃO','Apresentação','produtos de limpeza'],['LT','LATA','Apresentação','dietas, fórmulas'],['PCT','PACOTE','Apresentação','descartáveis, escritório'],['POT','POTE','Apresentação','produtos diversos'],['RL','ROLO','Apresentação','papel, gaze, filme'],['SC','SACO','Apresentação','resíduos, materiais'],['SACH','SACHÊ','Apresentação','dieta, medicamentos'],['SER','SERINGA','Apresentação','insumos médicos'],['TB','TUBO','Apresentação','creme, gel, materiais'],['VD','VIDRO','Apresentação','produtos acondicionados'],['AMP','AMPOLA','Apresentação','medicamentos'],['BLST','BLISTER','Apresentação','medicamentos, material'],['BOB','BOBINA','Apresentação','papel, plástico'],['CART','CARTELA','Apresentação','testes, medicamentos'],['ENV','ENVELOPE','Apresentação','materiais esterilizados'],['FOL','FOLHA','Apresentação','papel, impressos'],['BIS','BISNAGA','Apresentação','cremes, géis'],['CAPS','CÁPSULA','Apresentação','medicamentos'],['COMP','COMPRIMIDO','Apresentação','medicamentos'],['DOSE','DOSE','Apresentação','medicamentos, vacinas'],
  ['G','GRAMA','Massa','dieta em pó, material'],['KG','QUILOGRAMA','Massa','alimentos, produtos químicos'],['MG','MILIGRAMA','Massa','medicamentos'],['MCG','MICROGRAMA','Massa','medicamentos'],['T','TONELADA','Massa','grandes volumes'],['ML','MILILITRO','Volume','medicamentos, soluções'],['L','LITRO','Volume','dieta, limpeza, líquidos'],['M³','METRO CÚBICO','Volume','gases, água'],['MM','MILÍMETRO','Comprimento','materiais técnicos'],['CM','CENTÍMETRO','Comprimento','materiais diversos'],['M','METRO','Comprimento','mangueira, tecido, cabo'],['KM','QUILÔMETRO','Comprimento','casos específicos'],['CM²','CENTÍMETRO QUADRADO','Área','curativos'],['M²','METRO QUADRADO','Área','revestimento, serviços'],
  ['ML/M','MILILITRO POR METRO','Composta','casos técnicos'],['G/M²','GRAMA POR METRO QUADRADO','Composta','papel, tecido'],['MG/ML','MILIGRAMA POR MILILITRO','Concentração','medicamentos'],['MG/G','MILIGRAMA POR GRAMA','Concentração','medicamentos'],['%','PORCENTAGEM','Concentração','soluções'],['UI','UNIDADE INTERNACIONAL','Potência','medicamentos'],['UI/ML','UNIDADE INTERNACIONAL POR ML','Concentração','medicamentos'],
  ['TESTE','TESTE','Fornecimento','testes diagnósticos'],['TIRA','TIRA','Fornecimento','glicemia, testes'],['DISCO','DISCO','Fornecimento','odontologia, laboratório'],['PLACA','PLACA','Fornecimento','laboratório, odontologia'],['REFIL','REFIL','Fornecimento','limpeza, equipamentos'],['CARTUCHO','CARTUCHO','Fornecimento','impressão, reagentes'],['RESMA','RESMA','Fornecimento','papel'],['FITA','FITA','Fornecimento','hospitalar, escritório'],['LENÇO','LENÇO','Fornecimento','higiene'],['ABSORVENTE','ABSORVENTE','Fornecimento','higiene'],['AVENTAL','AVENTAL','Fornecimento','EPI, hospitalar']
].map(([codigo,nome,categoria,exemplos])=>({codigo,nome,categoria,exemplos,valor:codigo===nome?nome:`${codigo} — ${nome}`}));
const _procUnidadesMedidaPersonalizadas=new Set();
let _procUnidadesMedidaCarregadas=false;
function _procNormalizarBusca(valor){ return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' '); }
function _procDistanciaTexto(a,b){
  a=_procNormalizarBusca(a); b=_procNormalizarBusca(b);
  const linha=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    let anterior=linha[0]; linha[0]=i;
    for(let j=1;j<=b.length;j++){
      const atual=linha[j];
      linha[j]=Math.min(linha[j]+1,linha[j-1]+1,anterior+(a[i-1]===b[j-1]?0:1));
      anterior=atual;
    }
  }
  return linha[b.length];
}
function _procRegistrarUnidadeMedida(valor){
  const texto=String(valor||'').trim(); if(!texto) return;
  const normal=_procNormalizarBusca(texto);
  const padrao=PROC_UNIDADES_MEDIDA.some(u=>[_procNormalizarBusca(u.valor),_procNormalizarBusca(u.codigo),_procNormalizarBusca(u.nome)].includes(normal));
  if(!padrao) _procUnidadesMedidaPersonalizadas.add(texto);
}
async function _procCarregarUnidadesMedidaUsadas(){
  if(_procUnidadesMedidaCarregadas) return;
  const {data,error}=await sb.from('itens').select('unidade_medida').not('unidade_medida','is',null).limit(1000);
  if(error){ console.warn('Unidades de medida já usadas:',error.message); return; }
  (data||[]).forEach(i=>_procRegistrarUnidadeMedida(i.unidade_medida));
  _procUnidadesMedidaCarregadas=true;
}
function _procUnidadeMedidaValor(valor){
  const texto=String(valor||'').trim().replace(/\s+/g,' ').slice(0,80), normal=_procNormalizarBusca(texto);
  const padrao=PROC_UNIDADES_MEDIDA.find(u=>[_procNormalizarBusca(u.valor),_procNormalizarBusca(u.codigo),_procNormalizarBusca(u.nome)].includes(normal));
  return padrao?padrao.valor:texto.toLocaleUpperCase('pt-BR');
}
function _procUnidadesMedidaFiltrar(consulta){
  const q=_procNormalizarBusca(consulta);
  const personalizadas=[..._procUnidadesMedidaPersonalizadas].map(valor=>({codigo:'',nome:valor,categoria:'Personalizada',exemplos:'',valor}));
  if(!q) return [...PROC_UNIDADES_MEDIDA,...personalizadas].slice(0,30);
  return [...PROC_UNIDADES_MEDIDA,...personalizadas].map(u=>{
    const codigo=_procNormalizarBusca(u.codigo), nome=_procNormalizarBusca(u.nome), termos=_procNormalizarBusca(`${u.codigo} ${u.nome} ${u.categoria} ${u.exemplos}`);
    let score=99;
    if(q===codigo) score=0; else if(q===nome||q===_procNormalizarBusca(u.valor)) score=1;
    else if(codigo.startsWith(q)) score=2; else if(nome.startsWith(q)) score=3;
    else if(termos.split(/[^A-Z0-9%³²/]+/).some(t=>t.startsWith(q))) score=4;
    else if(termos.includes(q)) score=5;
    else if(q.length>=3){ const limite=Math.max(1,Math.ceil(q.length/4)); const d=Math.min(_procDistanciaTexto(q,codigo),_procDistanciaTexto(q,nome)); if(d<=limite) score=6+d; }
    return {u,score};
  }).filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.u.valor.localeCompare(b.u.valor,'pt-BR')).slice(0,20).map(x=>x.u);
}
function _procRenderUnidadesMedida(input){
  const menu=input?.closest('.pi-unidade-medida-wrap')?.querySelector('.pi-unidade-medida-menu'); if(!menu) return;
  const encontrados=_procUnidadesMedidaFiltrar(input.value), normal=_procNormalizarBusca(input.value);
  const exato=[...PROC_UNIDADES_MEDIDA,...[..._procUnidadesMedidaPersonalizadas].map(valor=>({valor,codigo:'',nome:valor}))].some(u=>[_procNormalizarBusca(u.valor),_procNormalizarBusca(u.codigo),_procNormalizarBusca(u.nome)].includes(normal));
  const opcoes=encontrados.map(u=>`<button type="button" class="pi-unidade-medida-opcao" data-um-value="${_sanEsc(u.valor).replace(/"/g,'&quot;')}" onmousedown="event.preventDefault()" onclick="_procEscolherUnidadeMedida(this)"><b>${_sanEsc(u.valor)}</b><small>${_sanEsc(u.categoria)}${u.exemplos?' · '+_sanEsc(u.exemplos):''}</small></button>`).join('');
  const criar=input.value.trim()&&!exato?`<button type="button" class="pi-unidade-medida-opcao pi-unidade-medida-criar" data-um-value="${_sanEsc(_procUnidadeMedidaValor(input.value)).replace(/"/g,'&quot;')}" onmousedown="event.preventDefault()" onclick="_procEscolherUnidadeMedida(this)"><b>＋ Criar “${_sanEsc(_procUnidadeMedidaValor(input.value))}”</b><small>Nova unidade personalizada</small></button>`:'';
  menu.innerHTML=opcoes+criar||(input.value.trim()?'<div class="pi-unidade-medida-vazio">Nenhuma aproximação encontrada.</div>':'');
  menu.hidden=false; input.setAttribute('aria-expanded','true');
}
function _procEscolherUnidadeMedida(botao){
  const wrap=botao.closest('.pi-unidade-medida-wrap'), input=wrap?.querySelector('.pi-unidade-medida'); if(!input) return;
  input.value=_procUnidadeMedidaValor(botao.dataset.umValue); _procRegistrarUnidadeMedida(input.value);
  const menu=wrap.querySelector('.pi-unidade-medida-menu'); if(menu) menu.hidden=true;
  input.setAttribute('aria-expanded','false'); input.dispatchEvent(new Event('change',{bubbles:true}));
}
function _procUnidadeMedidaTecla(evento){
  const input=evento.currentTarget, menu=input.closest('.pi-unidade-medida-wrap')?.querySelector('.pi-unidade-medida-menu');
  if(evento.key==='Escape'){ if(menu) menu.hidden=true; input.setAttribute('aria-expanded','false'); return; }
  if(evento.key==='Enter'&&menu&&!menu.hidden){ const primeira=menu.querySelector('.pi-unidade-medida-opcao'); if(primeira){evento.preventDefault();_procEscolherUnidadeMedida(primeira);} }
}
function _procFecharUnidadeMedida(input){ setTimeout(()=>{ const menu=input?.closest('.pi-unidade-medida-wrap')?.querySelector('.pi-unidade-medida-menu'); if(menu) menu.hidden=true; input?.setAttribute('aria-expanded','false'); },120); }
function _procUnidadeMedidaHtml(valor){ return valor?`<span style="font-size:10px;color:var(--text3);white-space:nowrap">${_sanEsc(valor)}</span>`:''; }
const PROC_TIPO_SERVICO_MENSAL_FIXO='Serviço mensal valor fixo';
const PROC_TIPO_SERVICO_TRIMESTRAL_FIXO='Serviço trimestral valor fixo';
function _procCodigoSiam(valor){ return String(valor||'').trim().replace(/\s+/g,'')||null; }
function _procCodigoSiamValido(valor){
  const codigo=_procCodigoSiam(valor);
  return !codigo || (codigo.length<=50 && /^[0-9.-]+$/.test(codigo));
}
function _procCodigoSiamInput(input){
  if(!input) return;
  const codigo=String(input.value||'').replace(/\s+/g,'').replace(/[^0-9.-]/g,'').slice(0,50);
  if(input.value!==codigo) input.value=codigo;
  input.style.borderColor=_procCodigoSiamValido(codigo)?'':'var(--red)';
}
function _procCodigoSiamHtml(valor){
  const codigo=_procCodigoSiam(valor);
  return codigo?`<span style="font-size:10px;color:var(--blue);font-weight:600;white-space:nowrap">SIAM ${_sanEsc(codigo)}</span>`:'';
}
function _procServicoMensalIds(){
  return ['proc-serv-mensal-meses','proc-serv-mensal-valor-mensal','proc-serv-mensal-valor-global'];
}
function _procEhServicoMensalFixo(){
  return document.getElementById('proc-natureza')?.value==='SERVIÇO' && document.getElementById('proc-tipo-servico')?.value===PROC_TIPO_SERVICO_MENSAL_FIXO;
}
function _procEhServicoTrimestralFixo(){
  return document.getElementById('proc-natureza')?.value==='SERVIÇO' && document.getElementById('proc-tipo-servico')?.value===PROC_TIPO_SERVICO_TRIMESTRAL_FIXO;
}
function _procEhServicoPeriodicoFixo(){
  return _procEhServicoMensalFixo()||_procEhServicoTrimestralFixo();
}
// Itens e fontes da licitação são independentes do fluxo de execução/pagamento.
// Mensal/trimestral fixo continuam no cadastro periódico próprio.
function _procUsaItensServico(){
  return document.getElementById('proc-natureza')?.value==='SERVIÇO'&&!_procEhServicoPeriodicoFixo();
}
function _procProcessoEhTrimestral(p){
  return String(p?.tipo_servico||'')===PROC_TIPO_SERVICO_TRIMESTRAL_FIXO;
}
function _procServicoPeriodicoItens(p){
  return _procServicoMensalItensFromValor(_procProcessoEhTrimestral(p)?p?.servico_trimestral_itens:p?.servico_mensal_itens);
}
function _procEhServicoDemanda(){
  const tipo=String(document.getElementById('proc-tipo-servico')?.value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return document.getElementById('proc-natureza')?.value==='SERVIÇO' && tipo===PROC_TIPO_SERVICO_DEMANDA_NORM;
}
function _procSetValorEstimadoServicoMensal(readOnly){
  const valEl=document.getElementById('proc-valor');
  if(!valEl) return;
  if(readOnly){
    valEl.readOnly=true;
    valEl.placeholder=`calculado pelo serviço ${_procEhServicoTrimestralFixo()?'trimestral':'mensal'}`;
    valEl.style.background='var(--surface2)';
    valEl.style.opacity='.85';
  }else{
    valEl.readOnly=false;
    valEl.placeholder='ex: 50000';
    valEl.style.background='';
    valEl.style.opacity='';
  }
}
function _procServicoMensalItensFromValor(valor){
  if(Array.isArray(valor)) return valor;
  if(!valor) return [];
  if(typeof valor==='string'){
    try{
      const parsed=JSON.parse(valor);
      if(Array.isArray(parsed)) return parsed;
    }catch(_){}
    return [{descricao:valor, quantidade:null, valor_unitario:null}];
  }
  return [];
}
function _procCarregarServicoMensalItens(p){
  const lista=document.getElementById('proc-serv-mensal-itens-lista');
  if(!lista) return;
  lista.innerHTML='';
  const itens=_procServicoPeriodicoItens(p);
  if(itens.length){
    itens.forEach(item=>procAddServicoMensalItemRow({
      descricao:item.descricao||item.item||'',
      codigo_siam:item.codigo_siam||'',
      quantidade:item.quantidade??item.qtde??p.servico_mensal_qtd_itens??'',
      valor_unitario:item.valor_unitario??item.valorItem??p.servico_mensal_valor_item??''
    }));
  }else if(p.servico_mensal_qtd_itens||p.servico_mensal_valor_item){
    procAddServicoMensalItemRow({descricao:'', quantidade:p.servico_mensal_qtd_itens??'', valor_unitario:p.servico_mensal_valor_item??''});
  }
}
function _procLerTabelaColada(texto){
  const linhas=[], linha=[];
  let celula='', entreAspas=false;
  const textoSeguro=String(texto||'').replace(/\r\n/g,'\n').replace(/[\r\u000b\u000c\u2028\u2029]/g,'\n');
  for(let i=0;i<textoSeguro.length;i++){
    const char=textoSeguro[i];
    if(char==='"'){
      if(entreAspas&&textoSeguro[i+1]==='"'){ celula+='"'; i++; }
      else entreAspas=!entreAspas;
    }else if(char==='\t'&&!entreAspas){ linha.push(celula); celula=''; }
    else if(char==='\n'&&!entreAspas){ linha.push(celula); linhas.push(linha.splice(0)); celula=''; }
    else celula+=char;
  }
  linha.push(celula); linhas.push(linha);
  while(linhas.length&&linhas[linhas.length-1].every(valor=>!String(valor).trim())) linhas.pop();
  return linhas;
}
function _procLerClipboardPlanilha(evento){
  const html=evento?.clipboardData?.getData('text/html')||'';
  if(html){
    try{
      const doc=new DOMParser().parseFromString(html,'text/html');
      const tabela=[...doc.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll(':scope > th, :scope > td')].map(td=>(td.innerText||td.textContent||'').replace(/\u00a0/g,' ').trim())).filter(linha=>linha.length);
      if(tabela.length>1||tabela[0]?.length>1) return tabela;
    }catch(error){ console.warn('Não foi possível interpretar a tabela copiada; usando texto simples.',error); }
  }
  return _procLerTabelaColada(evento?.clipboardData?.getData('text/plain')||'');
}
function _procNumeroColado(valor){
  let texto=String(valor??'').trim().replace(/\u00a0/g,' ').replace(/R\$/gi,'').replace(/\s/g,'');
  if(!texto) return '';
  const negativo=/^\(.*\)$/.test(texto); texto=texto.replace(/[()]/g,'');
  const ultimaVirgula=texto.lastIndexOf(','), ultimoPonto=texto.lastIndexOf('.');
  if(ultimaVirgula>=0&&ultimoPonto>=0){
    texto=ultimaVirgula>ultimoPonto?texto.replace(/\./g,'').replace(',','.'):texto.replace(/,/g,'');
  }else if(ultimaVirgula>=0){ texto=texto.replace(/\./g,'').replace(',','.'); }
  else if(/^[-+]?\d{1,3}(\.\d{3})+$/.test(texto)){ texto=texto.replace(/\./g,''); }
  texto=texto.replace(/[^0-9.-]/g,'');
  const numero=Number(texto);
  return Number.isFinite(numero)?String(negativo?-numero:numero):'';
}
function _procCamposPlanilhaItens(){
  const base=['.pi-desc','.pi-qtde','.pi-unidade-medida','.pi-valor'];
  if(!_procUsaItensServico()&&!_procEhLocacao()) base.push('.pi-prazo');
  base.push('.pi-siam');
  if(!_procEhAta()) base.push('.pi-unidade','.pi-fonte');
  return base;
}
function _procEhCabecalhoPlanilha(linha){
  const primeira=_procNormalizarBusca(linha?.[0]);
  return primeira==='DESCRICAO'||primeira==='ITEM'||primeira==='DESCRICAO DO ITEM';
}
function _procAplicarValorColado(input,seletor,valor){
  const texto=String(valor??'').replace(/\u00a0/g,' ').trim();
  if(!texto){ input.value=''; return {ok:true}; }
  if(['.pi-qtde','.pi-valor','.pi-prazo','.smi-qtd','.smi-valor'].includes(seletor)){
    const numero=_procNumeroColado(texto); if(numero==='') return {ok:false,motivo:'valor numérico'};
    input.value=numero; return {ok:true};
  }
  if(seletor==='.pi-unidade-medida'){
    input.value=_procUnidadeMedidaValor(texto); _procRegistrarUnidadeMedida(input.value); return {ok:true};
  }
  if(seletor==='.pi-siam'||seletor==='.smi-siam'){
    const codigo=_procCodigoSiam(texto); if(!_procCodigoSiamValido(codigo)) return {ok:false,motivo:'Código SIAM'};
    input.value=codigo||''; _procCodigoSiamInput(input); return {ok:true};
  }
  if(seletor==='.pi-unidade'){
    const normal=_procNormalizarBusca(texto);
    const opcao=[...input.options].find(o=>o.value&&_procNormalizarBusca(o.textContent)===normal);
    if(!opcao) return {ok:false,motivo:`unidade de destino “${texto}”`};
    input.value=opcao.value; return {ok:true};
  }
  if(seletor==='.pi-fonte'){
    const mapa={'RECURSO PROPRIO':'recurso_proprio','RECURSO PROPRIO MUNICIPAL':'recurso_proprio','OUTRO':'outra','OUTRA':'outra','EMENDA':'emenda'};
    const fonte=mapa[_procNormalizarBusca(texto)];
    if(!fonte||fonte==='emenda') return {ok:false,motivo:fonte==='emenda'?'fonte Emenda (use “Puxar de emenda”)':`fonte de recurso “${texto}”`};
    input.value=fonte; procFonteChange(input); return {ok:true};
  }
  input.value=texto; return {ok:true};
}
function _procColarPlanilha(evento){
  const alvo=evento?.target;
  if(!(alvo instanceof HTMLInputElement)||alvo.readOnly||alvo.disabled) return;
  let tabela=_procLerClipboardPlanilha(evento);
  if(!tabela.length||(tabela.length===1&&tabela[0].length===1)) return;
  if(_procEhCabecalhoPlanilha(tabela[0])) tabela=tabela.slice(1);
  if(!tabela.length) return;
  const configuracoes=[
    {lista:'#proc-serv-mensal-itens-lista',card:'.proc-serv-mensal-item',campos:['.smi-desc','.smi-qtd','.smi-valor'],adicionar:()=>procAddServicoMensalItemRow(),finalizar:()=>procRecalcServicoMensal()},
    {lista:'#proc-itens-lista',card:'.proc-item-card',campos:_procCamposPlanilhaItens(),adicionar:()=>procAddItemRow(null,{adiarAtualizacao:true}),finalizar:()=>{_renderProcItensVazio();_recalcProcValorEstimado();_procAplicarModoAta();}}
  ];
  const config=configuracoes.find(item=>alvo.closest(item.lista)&&item.campos.some(seletor=>alvo.matches(seletor)));
  if(!config) return;
  let cards=[...document.querySelectorAll(`${config.lista} ${config.card}`)];
  const cardInicial=alvo.closest(config.card), linhaInicial=cards.indexOf(cardInicial);
  const colunaInicial=config.campos.findIndex(seletor=>alvo.matches(seletor));
  if(linhaInicial<0||colunaInicial<0) return;
  evento.preventDefault();
  while(cards.length<linhaInicial+tabela.length){ config.adicionar(); cards=[...document.querySelectorAll(`${config.lista} ${config.card}`)]; }
  let preenchidos=0, invalidos=0; const motivos=new Set();
  tabela.forEach((valores,deslocamentoLinha)=>{
    const card=cards[linhaInicial+deslocamentoLinha];
    valores.forEach((valor,deslocamentoColuna)=>{
      const indiceColuna=colunaInicial+deslocamentoColuna;
      const seletor=config.campos[indiceColuna]; if(!seletor) return;
      const input=card?.querySelector(seletor); if(!input||input.readOnly||input.disabled) return;
      const resultado=_procAplicarValorColado(input,seletor,valor);
      if(!resultado.ok){ invalidos++; if(resultado.motivo) motivos.add(resultado.motivo); return; }
      preenchidos++;
    });
  });
  config.finalizar();
  if(window.toast){
    if(invalidos) toast(`${preenchidos} campo(s) preenchido(s). ${invalidos} valor(es) não reconhecido(s)${motivos.size?': '+[...motivos].slice(0,3).join(', '):''}.`,'warning');
    else toast(`${preenchidos} campo(s) preenchido(s) a partir da planilha.`,'success');
  }
}
function procBaixarModeloItens(){
  const natureza=document.getElementById('proc-natureza')?.value;
  const tipo=natureza==='AQUISIÇÃO'?'aquisicao':(natureza==='ATA DE RP'?'ata':'');
  if(!tipo){ if(window.toast) toast('O modelo está disponível para Aquisição e ATA de RP.','warning'); return; }
  const link=document.createElement('a');
  link.href=`templates/modelo-itens-licitacao-${tipo}.xlsx`;
  link.download=`modelo-itens-licitacao-${tipo}.xlsx`;
  document.body.appendChild(link); link.click(); link.remove();
}
function procAddServicoMensalItemRow(item={}){
  const lista=document.getElementById('proc-serv-mensal-itens-lista');
  if(!lista) return;
  const row=document.createElement('div');
  row.className='proc-serv-mensal-item';
  if(item.status_lic_id!==undefined&&item.status_lic_id!==null) row.dataset.statusLicId=String(item.status_lic_id);
  if(item.status_lic_secretaria_id!==undefined&&item.status_lic_secretaria_id!==null) row.dataset.statusLicSecretariaId=String(item.status_lic_secretaria_id);
  if(item.status_lic_texto) row.dataset.statusLicTexto=String(item.status_lic_texto);
  if(item.status_lic_desde) row.dataset.statusLicDesde=String(item.status_lic_desde);
  if(item.status_lic_atualizado_em) row.dataset.statusLicAtualizadoEm=String(item.status_lic_atualizado_em);
  row.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;align-items:end;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px;background:var(--surface2);min-width:0;max-width:100%;box-sizing:border-box;width:100%';
  row.innerHTML=`<div><div class="form-label">Item *</div><input type="text" class="smi-desc" placeholder="Descreva o item" value="${_sanEsc(String(item.descricao||'')).replace(/"/g,'&quot;')}" oninput="procRecalcServicoMensal()" onpaste="_procColarPlanilha(event)"></div>
    <div><div class="form-label">Código SIAM <span style="font-weight:400;color:var(--text3)">(opcional)</span></div><input type="text" class="smi-siam" maxlength="50" inputmode="numeric" placeholder="000.00001.2491-01" value="${_sanEsc(String(item.codigo_siam||'')).replace(/"/g,'&quot;')}" oninput="_procCodigoSiamInput(this)"></div>
    <div><div class="form-label">Quantidade *</div><input type="number" class="smi-qtd" min="0" step="1" placeholder="ex: 2" value="${item.quantidade??''}" oninput="procRecalcServicoMensal()" onpaste="_procColarPlanilha(event)"></div>
    <div><div class="form-label">Valor unitário *</div><input type="number" class="smi-valor" min="0" step="0.01" placeholder="ex: 1500" value="${item.valor_unitario??''}" oninput="procRecalcServicoMensal()" onpaste="_procColarPlanilha(event)"></div>
    <button type="button" class="btn-secondary" onclick="procRemoveServicoMensalItemRow(this)" title="Remover item" style="font-size:12px;padding:7px 10px;width:100%">Remover</button>`;
  lista.appendChild(row);
  procRecalcServicoMensal();
}
function procRemoveServicoMensalItemRow(btn){
  btn.closest('.proc-serv-mensal-item')?.remove();
  procRecalcServicoMensal();
}
function _procEnsureServicoMensalItemRow(){
  const lista=document.getElementById('proc-serv-mensal-itens-lista');
  if(lista&&!lista.querySelector('.proc-serv-mensal-item')) procAddServicoMensalItemRow();
}
function _procLerServicoMensal(){
  const trimestral=_procEhServicoTrimestralFixo();
  const itens=[...document.querySelectorAll('#proc-serv-mensal-itens-lista .proc-serv-mensal-item')].map(row=>{
    const quantidadeTexto=String(row.querySelector('.smi-qtd')?.value??'').trim();
    const valorUnitarioTexto=String(row.querySelector('.smi-valor')?.value??'').trim();
    const quantidade=quantidadeTexto===''?null:Number(quantidadeTexto);
    const valorUnitario=valorUnitarioTexto===''?null:Number(valorUnitarioTexto);
    const valorPeriodo=quantidade!==null&&valorUnitario!==null?quantidade*valorUnitario:null;
    const item={
      descricao:(row.querySelector('.smi-desc')?.value||'').trim(),
      codigo_siam:_procCodigoSiam(row.querySelector('.smi-siam')?.value),
      quantidade:Number.isFinite(quantidade)?quantidade:null,
      valor_unitario:Number.isFinite(valorUnitario)?valorUnitario:null,
      valor_mensal:Number.isFinite(valorPeriodo)?valorPeriodo:null
    };
    if(trimestral){
      item.valor_trimestral=item.valor_mensal;
      delete item.valor_mensal;
    }
    if(row.dataset.statusLicId){
      item.status_lic_id=Number(row.dataset.statusLicId);
      item.status_lic_desde=row.dataset.statusLicDesde||null;
      item.status_lic_atualizado_em=row.dataset.statusLicAtualizadoEm||null;
    }
    if(row.dataset.statusLicSecretariaId){
      item.status_lic_secretaria_id=Number(row.dataset.statusLicSecretariaId);
      item.status_lic_texto=row.dataset.statusLicTexto||'';
      item.status_lic_desde=row.dataset.statusLicDesde||null;
      item.status_lic_atualizado_em=row.dataset.statusLicAtualizadoEm||null;
    }
    return item;
  });
  const meses=Number(document.getElementById('proc-serv-mensal-meses')?.value||0);
  const ciclos=trimestral&&meses>0?Math.ceil(meses/3):meses;
  const mensal=itens.reduce((s,item)=>s+(item.valor_trimestral||item.valor_mensal||0),0);
  const global=mensal*ciclos;
  return {
    servico_mensal_itens:itens,
    servico_mensal_meses:meses||null,
    servico_trimestral_ciclos:trimestral?(ciclos||null):null,
    servico_mensal_valor_mensal:mensal||null,
    servico_mensal_valor_global:global||null
  };
}
function _procServicoMensalValido(d){
  return !!(d.servico_mensal_itens.length && d.servico_mensal_itens.every(item=>{
    const valorPeriodo=item.valor_trimestral??item.valor_mensal;
    return item.descricao && _procCodigoSiamValido(item.codigo_siam) && Number.isFinite(item.quantidade) && item.quantidade>=0 && item.valor_unitario>0 && Number.isFinite(valorPeriodo) && valorPeriodo>=0;
  }) && d.servico_mensal_meses>0 && d.servico_mensal_valor_mensal>0 && d.servico_mensal_valor_global>0);
}
function procRecalcServicoMensal(){
  const d=_procLerServicoMensal();
  const mensalEl=document.getElementById('proc-serv-mensal-valor-mensal');
  const globalEl=document.getElementById('proc-serv-mensal-valor-global');
  const ciclosEl=document.getElementById('proc-serv-trimestral-ciclos');
  if(mensalEl) mensalEl.value=d.servico_mensal_valor_mensal?d.servico_mensal_valor_mensal.toFixed(2):'';
  if(globalEl) globalEl.value=d.servico_mensal_valor_global?d.servico_mensal_valor_global.toFixed(2):'';
  if(ciclosEl) ciclosEl.value=_procEhServicoTrimestralFixo()?(d.servico_trimestral_ciclos||''):'';
  if(_procEhServicoPeriodicoFixo()){
    const valEl=document.getElementById('proc-valor');
    if(valEl) valEl.value=d.servico_mensal_valor_global?d.servico_mensal_valor_global.toFixed(2):'';
  }
}
function procTipoServicoChange(){
  const mensal=_procEhServicoPeriodicoFixo();
  const trimestral=_procEhServicoTrimestralFixo();
  const demanda=_procEhServicoDemanda();
  const wrap=document.getElementById('proc-servico-mensal-wrap');
  if(wrap) wrap.style.display=mensal?'block':'none';
  const ciclosWrap=document.getElementById('proc-serv-trimestral-ciclos-wrap');
  if(ciclosWrap) ciclosWrap.style.display=trimestral?'flex':'none';
  const ciclosEl=document.getElementById('proc-serv-trimestral-ciclos'); if(ciclosEl&&!trimestral) ciclosEl.value='';
  const valorLabel=document.getElementById('proc-serv-periodico-valor-label');
  if(valorLabel) valorLabel.textContent=trimestral?'Valor Estimado Trimestral *':'Valor Estimado Mensal *';
  const demandaWrap=document.getElementById('proc-serv-demanda-meses-wrap');
  if(demandaWrap) demandaWrap.style.display=demanda?'block':'none';
  const demandaMeses=document.getElementById('proc-serv-demanda-meses');
  if(demandaMeses){
    demandaMeses.required=demanda;
    if(!demanda) demandaMeses.value='';
  }
  _procServicoMensalIds().forEach(id=>{
    const el=document.getElementById(id);
    if(!el) return;
    el.required=mensal;
    if(!mensal) el.value='';
  });
  if(mensal){
    _procEnsureServicoMensalItemRow();
    _procSetValorEstimadoServicoMensal(true);
    procRecalcServicoMensal();
  }else if(document.getElementById('proc-natureza')?.value==='SERVIÇO'){
    const lista=document.getElementById('proc-serv-mensal-itens-lista');
    if(lista) lista.innerHTML='';
    _procSetValorEstimadoServicoMensal(false);
  }else{
    const lista=document.getElementById('proc-serv-mensal-itens-lista');
    if(lista) lista.innerHTML='';
  }
  const itensSec=document.getElementById('proc-itens-section');
  if(itensSec&&document.getElementById('proc-natureza')?.value==='SERVIÇO'){
    itensSec.style.display=_procUsaItensServico()?'block':'none';
    if(!mensal){
      const valEl=document.getElementById('proc-valor');
      if(valEl){ valEl.readOnly=true; valEl.placeholder='soma automática dos itens'; }
      _recalcProcValorEstimado();
    }
  }
  _procAplicarModoAta();
}

function procNaturezaChange(){
  const nat=document.getElementById('proc-natureza').value;
  const show=(nat==='AQUISIÇÃO'||nat==='ATA DE RP'||nat==='LOCAÇÃO'||_procUsaItensServico());
  const showServico=(nat==='SERVIÇO');
  const tipoServicoWrap=document.getElementById('proc-tipo-servico-wrap');
  const tipoServico=document.getElementById('proc-tipo-servico');
  if(tipoServicoWrap) tipoServicoWrap.style.display=showServico?'block':'none';
  if(tipoServico){
    tipoServico.required=showServico;
    if(!showServico) tipoServico.value='';
  }
  const sec=document.getElementById('proc-itens-section');
  if(sec) sec.style.display=show?'block':'none';
  _procAplicarModoAta();
  const valEl=document.getElementById('proc-valor');
  if(valEl){
    if(show){ valEl.readOnly=true; valEl.placeholder=_procEhLocacao()?'total mensal × meses':(_procEhServicoDemanda()?'soma dos itens de demanda':'soma automática dos itens'); valEl.style.background='var(--surface2)'; valEl.style.opacity='.85'; _recalcProcValorEstimado(); }
    else { valEl.readOnly=false; valEl.placeholder='ex: 50000'; valEl.style.background=''; valEl.style.opacity=''; }
  }
  procTipoServicoChange();
}
function _recalcProcValorEstimado(){
  const nat=document.getElementById('proc-natureza').value;
  if(nat!=='AQUISIÇÃO'&&nat!=='ATA DE RP'&&nat!=='LOCAÇÃO'&&!_procUsaItensServico()) return;
  const cards=[...document.querySelectorAll('#proc-itens-lista .proc-item-card')];
  const el=document.getElementById('proc-valor');
  // Cadastros antigos de serviço podem ter apenas estimativa global, sem itens.
  if(_procUsaItensServico()&&!cards.length){
    if(el){
      if(el.dataset.calculadoPorItens==='1') el.value='';
      el.dataset.calculadoPorItens='';
      el.readOnly=false;
    }
    _renderProcEmendaSaldoResumo();
    return;
  }
  if(el&&_procUsaItensServico()) el.dataset.calculadoPorItens='1';
  let soma=0;
  cards.forEach(c=>{
    const q=parseFloat(c.querySelector('.pi-qtde')?.value)||0;
    const v=parseFloat(c.querySelector('.pi-valor')?.value)||0;
    soma+=q*v;
  });
  const mensal=document.getElementById('proc-locacao-valor-mensal');
  if(mensal) mensal.value=nat==='LOCAÇÃO'&&soma?soma.toFixed(2):'';
  const meses=Number(document.getElementById('proc-locacao-meses')?.value);
  const total=nat==='LOCAÇÃO'?(Number.isInteger(meses)&&meses>0?soma*meses:0):soma;
  if(el) el.value=total?total.toFixed(2):'';
  document.querySelectorAll('#proc-itens-lista .proc-item-card').forEach(procRecalcRateio);
  _renderProcEmendaSaldoResumo();
}
function _renderProcItensVazio(){
  const has=document.querySelectorAll('#proc-itens-lista .proc-item-card').length>0;
  const el=document.getElementById('proc-itens-vazio'); if(el) el.style.display=has?'none':'block';
}
// Item 3: ATA DE RP não exige emenda/unidade/fonte na criação do processo.
function _procEhAta(){ return document.getElementById('proc-natureza')?.value==='ATA DE RP'; }
function _procEhLocacao(){ return document.getElementById('proc-natureza')?.value==='LOCAÇÃO'; }
function _procValidarItensLocacao(){
  if(!_procEhLocacao()) return '';
  const meses=Number(document.getElementById('proc-locacao-meses')?.value);
  if(!Number.isInteger(meses)||meses<=0){
    document.getElementById('proc-locacao-meses')?.focus();
    return 'Informe a quantidade de meses da locação: um número inteiro maior que zero.';
  }
  const cards=[...document.querySelectorAll('#proc-itens-lista .proc-item-card')];
  if(!cards.length) return 'Locação precisa de pelo menos 1 item cadastrado.';
  for(const c of cards){
    if(c.dataset.terminal==='1') continue;
    const descricao=c.querySelector('.pi-desc')?.value.trim();
    const qtde=Number(c.querySelector('.pi-qtde')?.value);
    const valor=Number(c.querySelector('.pi-valor')?.value);
    if(!descricao||!Number.isFinite(qtde)||qtde<=0||!Number.isFinite(valor)||valor<=0) return 'Cada item da locação precisa de descrição, quantidade maior que zero e valor mensal unitário maior que zero.';
    if(!_procUnidadeMedidaValor(c.querySelector('.pi-unidade-medida')?.value)||!c.querySelector('.pi-fonte')?.value) return 'Informe a unidade de medida e a fonte de recurso de cada item da locação.';
    if(!_procCodigoSiamValido(_procCodigoSiam(c.querySelector('.pi-siam')?.value))) return `O Código SIAM do item "${descricao}" deve conter somente números, pontos e hífen.`;
  }
  return '';
}
function _procAplicarModoAta(){
  const ata=_procEhAta();
  const servico=_procUsaItensServico();
  const locacao=_procEhLocacao();
  const valorLabel=document.getElementById('proc-valor')?.closest('.form-group')?.querySelector('.form-label');
  if(valorLabel) valorLabel.textContent=locacao?'Valor global estimado (R$)':'Valor estimado (R$)';
  ['proc-locacao-meses-wrap','proc-locacao-mensal-wrap'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.style.display=locacao?'block':'none';
  });
  const meses=document.getElementById('proc-locacao-meses'); if(meses) meses.required=locacao;
  // botão "Puxar de emenda" some na ATA (vínculo de emenda só na execução da ata)
  const btn=document.getElementById('proc-btn-puxar-emenda'); if(btn) btn.style.display=ata?'none':'';
  const modelo=document.getElementById('proc-btn-modelo-itens'); if(modelo) modelo.style.display=(servico||locacao)?'none':'';
  const dicaModelo=document.getElementById('proc-itens-modelo-dica'); if(dicaModelo) dicaModelo.style.display=(servico||locacao)?'none':'';
  if(ata){ const box=document.getElementById('proc-import-box'); if(box){ box.style.display='none'; box.innerHTML=''; } }
  // dica do cabeçalho
  const hint=document.getElementById('proc-itens-hint');
  if(hint) hint.textContent=ata?'(ata de registro de preços — sem emenda/unidade/fonte nesta fase)':(servico?'(itens previstos do serviço; permite fonte de recurso de emenda)':(locacao?'(valor mensal por unidade; total mensal = quantidade × valor unitário; fonte obrigatória)':'(fonte de recurso obrigatória por item)'));
  // em cada card de item, oculta Unidade destino e a linha de Fonte
  document.querySelectorAll('#proc-itens-lista .proc-item-card').forEach(c=>{
    const p=c.querySelector('.pi-prazo-col'); if(p) p.style.display=(servico||locacao)?'none':'';
    const prazo=c.querySelector('.pi-prazo'); if(prazo) prazo.required=!servico&&!locacao;
    const valorLabel=c.querySelector('.pi-valor-label'); if(valorLabel) valorLabel.textContent=locacao?'Vl. mensal unit. *':'Vl. unit. estimado';
    const valor=c.querySelector('.pi-valor'); if(valor) valor.required=locacao;
    const u=c.querySelector('.pi-unidade-col'); if(u) u.style.display=ata?'none':'';
    const f=c.querySelector('.pi-fonte-row'); if(f) f.style.display=ata?'none':'';
  });
}
function _procFonteOpts(sel){
  const servico=_procUsaItensServico();
  const fonte=(sel==='sem_emenda'&&!servico||sel==='municipal')?'outra':sel;
  const fontes=servico?[['sem_emenda','Sem emenda'],...PROC_FONTES]:PROC_FONTES;
  return fontes.map(([v,l])=>`<option value="${v}"${fonte===v?' selected':''}>${l}</option>`).join('');
}
function _procEmendaOpts(sel){return '<option value="">Selecione a emenda...</option>'+(cachedEmendas||[]).map(e=>`<option value="${e.id}"${String(sel)===String(e.id)?' selected':''}>${_sanEsc(String(e.emenda))}${e.parlamentar?(' — '+_sanEsc(e.parlamentar)):''}</option>`).join('');}
function _procUnidadeOpts(sel){return '<option value="">— Unidade destino —</option>'+(cachedUnidades||[]).map(u=>`<option value="${u.id}"${String(sel)===String(u.id)?' selected':''}>${_sanEsc(u.nome)}</option>`).join('');}

function _procPrazoInput(input){
  if(!input) return;
  const prazo=Number(input.value);
  const valido=Number.isInteger(prazo)&&prazo>0;
  input.style.borderColor=input.value&&!valido?'var(--red)':'';
  input.setAttribute('aria-invalid',input.value&&!valido?'true':'false');
}
function _procValidarPrazosEntrega(natureza){
  if(natureza!=='AQUISIÇÃO'&&natureza!=='ATA DE RP') return '';
  const cards=[...document.querySelectorAll('#proc-itens-lista .proc-item-card')];
  for(const card of cards){
    const input=card.querySelector('.pi-prazo');
    const prazo=Number(input?.value);
    const valido=Number.isInteger(prazo)&&prazo>0;
    if(valido){ _procPrazoInput(input); continue; }
    if(input){
      input.style.borderColor='var(--red)';
      input.setAttribute('aria-invalid','true');
      input.focus();
    }
    const descricao=(card.querySelector('.pi-desc')?.value||'item sem descrição').trim();
    return `Informe o prazo de entrega em dias para o item "${descricao}". O prazo é obrigatório e deve ser maior que zero.`;
  }
  return '';
}

function _procUuid(){
  if(globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
    const r=Math.random()*16|0,v=c==='x'?r:(r&3|8); return v.toString(16);
  });
}
function _procEmendaInfo(id){ return (cachedEmendas||[]).find(e=>String(e.id)===String(id))||{}; }
function _procEmendaRotulo(id){
  const e=_procEmendaInfo(id);
  return e.emenda?`Emenda ${e.emenda}${e.ano?('/'+e.ano):''}${e.parlamentar?(' · '+e.parlamentar):''}`:'Emenda não identificada';
}
function _procRecursoRotulo(fonteTipo,fonteDescricao,emendaId){
  const tipo=String(fonteTipo||'emenda').toLowerCase();
  if(tipo==='emenda') return _procEmendaRotulo(emendaId);
  if(tipo==='recurso_proprio') return fonteDescricao||'Fonte 01 (recurso próprio)';
  return fonteDescricao||'Outra fonte';
}
function _procRecursoFonteTipoChange(sel){
  const row=sel.closest('.pi-recurso-row'); if(!row) return;
  const tipo=sel.value||'emenda';
  row.dataset.fonteTipo=tipo;
  row.dataset.emendaId='';
  const emendaWrap=row.querySelector('.pi-recurso-emenda-wrap');
  const descWrap=row.querySelector('.pi-recurso-desc-wrap');
  if(emendaWrap) emendaWrap.style.display=tipo==='emenda'?'block':'none';
  if(descWrap) descWrap.style.display=tipo==='outra'?'block':'none';
  procRecalcRateio(row.closest('.proc-item-card'));
  _renderProcEmendaSaldoResumo();
}
function _procRecursoRowHtml(recurso,bloqueado=false){
  const r=recurso||{}, tipo=String(r.tipo||'COMPLEMENTO').toUpperCase();
  const cancelado=String(r.status||'ATIVO').toUpperCase()==='CANCELADO';
  const existente=!!r.id, principal=tipo==='PRINCIPAL';
  const valor=Number(r.valor_alocado)||'';
  const emendaId=r.emenda_id||'';
  const fonteTipo=String(r.fonte_tipo||'emenda').toLowerCase();
  const fonteDescricao=r.fonte_descricao||'';
  const label=_procRecursoRotulo(fonteTipo,fonteDescricao,emendaId);
  const motivo=r.justificativa_cancelamento||'';
  const attr=(v)=>_sanEsc(String(v||'')).replace(/"/g,'&quot;');
  if(cancelado){
    return `<div class="pi-recurso-row pi-recurso-cancelado" data-recurso-id="${attr(r.id)}" data-emenda-id="${attr(emendaId)}" data-emenda-item-id="${attr(r.emenda_item_id)}" data-fonte-tipo="${attr(fonteTipo)}" data-fonte-descricao="${attr(fonteDescricao)}" data-tipo="${tipo}" data-status="CANCELADO" style="border:1px solid var(--red);background:var(--red-bg);border-radius:6px;padding:7px 9px;color:var(--red-text)">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span style="font-size:11px;font-weight:700">COMPLEMENTO CANCELADO · ${_sanEsc(label)}</span><strong style="white-space:nowrap">-${fmtFull(Number(r.valor_alocado)||0)}</strong></div>
      <div style="font-size:10px;margin-top:3px">Não consome saldo · Justificativa: ${_sanEsc(motivo||'não informada')}</div>
    </div>`;
  }
  const seletor=principal||existente
    ?`<div class="pi-recurso-emenda-label" style="font-size:11px;font-weight:600;padding:7px 8px;border:1px solid var(--border);border-radius:5px;background:var(--surface2)">${_sanEsc(label)}${principal?' <span style="color:var(--blue)">(principal)</span>':' <span style="color:var(--amber)">(complemento)</span>'}</div>`
    :`<div class="pi-recurso-fonte-grid" style="display:grid;grid-template-columns:190px minmax(210px,1fr);gap:7px">
        <select class="pi-recurso-fonte-tipo" onchange="_procRecursoFonteTipoChange(this)" style="font-size:11px;padding:6px 8px;border:1px solid var(--border);border-radius:5px;background:var(--surface);color:var(--text);width:100%">
          <option value="emenda"${fonteTipo==='emenda'?' selected':''}>Emenda</option>
          <option value="recurso_proprio"${fonteTipo==='recurso_proprio'?' selected':''}>Fonte 01 (recurso próprio)</option>
          <option value="outra"${fonteTipo==='outra'?' selected':''}>Outra fonte</option>
        </select>
        <div class="pi-recurso-emenda-wrap" style="display:${fonteTipo==='emenda'?'block':'none'}"><select class="pi-recurso-emenda" onchange="procRecalcRateio(this.closest('.proc-item-card'));_renderProcEmendaSaldoResumo()" style="font-size:11px;padding:6px 8px;border:1px solid var(--border);border-radius:5px;background:var(--surface);color:var(--text);width:100%">${_procEmendaOpts(emendaId)}</select></div>
        <div class="pi-recurso-desc-wrap" style="display:${fonteTipo==='outra'?'block':'none'}"><input type="text" class="pi-recurso-fonte-desc" maxlength="160" placeholder="Descreva a outra fonte" value="${attr(fonteDescricao)}" style="font-size:11px;padding:6px 8px;border:1px solid var(--border);border-radius:5px;background:var(--surface);color:var(--text);width:100%;box-sizing:border-box"></div>
      </div>`;
  const acao=principal||bloqueado?'':`<button type="button" onclick="${existente?'procCancelarComplemento(this)':'procRemoveComplemento(this)'}" title="${existente?'Cancelar complemento e preservar histórico':'Remover complemento ainda não salvo'}" style="border:1px solid var(--red);background:var(--surface);color:var(--red);border-radius:5px;padding:5px 8px;cursor:pointer">${existente?'Cancelar':'Remover'}</button>`;
  return `<div class="pi-recurso-row" data-recurso-id="${attr(r.id)}" data-emenda-id="${attr(emendaId)}" data-emenda-item-id="${attr(r.emenda_item_id)}" data-fonte-tipo="${attr(fonteTipo)}" data-fonte-descricao="${attr(fonteDescricao)}" data-tipo="${tipo}" data-status="ATIVO" style="display:grid;grid-template-columns:minmax(320px,1fr) 150px auto;gap:7px;align-items:end">
    <div><div style="font-size:9px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">${principal?'Fonte principal':'Fonte complementar'} *</div>${seletor}</div>
    <div><div style="font-size:9px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Valor desta fonte *</div><input type="number" min="0.01" step="0.01" class="pi-recurso-valor" value="${attr(valor)}" ${bloqueado?'disabled':''} oninput="procRecalcRateio(this.closest('.proc-item-card'));_renderProcEmendaSaldoResumo()" style="font-size:11px;padding:6px 8px;border:1px solid var(--border);border-radius:5px;background:${bloqueado?'var(--surface2)':'var(--surface)'};color:var(--text);width:100%;box-sizing:border-box"></div>
    ${acao}
  </div>`;
}
function _procRecursosIniciais(data){
  if(Array.isArray(data.recursos)&&data.recursos.length) return data.recursos;
  if(!data.emenda_item_id) return [];
  const totalPlanejado=Number(data.valor_recurso_principal);
  const totalItem=(Number(data.qtde)||0)*(Number(data.valor_estimado)||0);
  return [{tipo:'PRINCIPAL',status:'ATIVO',fonte_tipo:'emenda',emenda_id:data.emenda_id,emenda_item_id:data.emenda_item_id,valor_alocado:totalPlanejado>0?totalPlanejado:totalItem}];
}
function procAddComplemento(btn){
  const card=btn.closest('.proc-item-card'), lista=card?.querySelector('.pi-recursos-lista'); if(!lista) return;
  lista.insertAdjacentHTML('beforeend',_procRecursoRowHtml({tipo:'COMPLEMENTO',status:'ATIVO'}));
  procRecalcRateio(card);
  _renderProcEmendaSaldoResumo();
}
function procRemoveComplemento(btn){
  const card=btn.closest('.proc-item-card'); btn.closest('.pi-recurso-row')?.remove(); procRecalcRateio(card); _renderProcEmendaSaldoResumo();
}
async function procCancelarComplemento(btn){
  const row=btn.closest('.pi-recurso-row'), card=btn.closest('.proc-item-card'), id=row?.dataset.recursoId;
  if(!id) return procRemoveComplemento(btn);
  const justificativa=prompt('Justifique o cancelamento do complemento. O histórico permanecerá no processo e o valor deixará de consumir o recurso:','Não há mais necessidade do complemento.');
  if(justificativa===null) return;
  if(justificativa.trim().length<5){ alert('Informe uma justificativa com pelo menos 5 caracteres.'); return; }
  btn.disabled=true; btn.textContent='Cancelando...';
  const {data,error}=await sb.rpc('cancelar_licitacao_item_recurso',{p_recurso_id:id,p_justificativa:justificativa.trim()});
  if(error){ btn.disabled=false; btn.textContent='Cancelar'; alert('Erro ao cancelar complemento: '+error.message); return; }
  const valor=Number(row.querySelector('.pi-recurso-valor')?.value)||Number(data?.valor_alocado)||0;
  const emendaId=row.dataset.emendaId;
  row.outerHTML=_procRecursoRowHtml({id,fonte_tipo:row.dataset.fonteTipo,fonte_descricao:row.dataset.fonteDescricao,emenda_id:emendaId,emenda_item_id:row.dataset.emendaItemId,tipo:'COMPLEMENTO',status:'CANCELADO',valor_alocado:valor,justificativa_cancelamento:justificativa.trim()});
  procRecalcRateio(card);
  await _renderProcEmendaSaldoResumo();
  if(window.toast) toast('Complemento cancelado. O histórico foi preservado e o recurso liberado.','success');
}
function procRecalcRateio(card){
  if(!card) return;
  const box=card.querySelector('.pi-rateio-resumo'); if(!box) return;
  const totalItem=(Number(card.querySelector('.pi-qtde')?.value)||0)*(Number(card.querySelector('.pi-valor')?.value)||0);
  const totalRecursos=[...card.querySelectorAll('.pi-recurso-row[data-status="ATIVO"] .pi-recurso-valor')]
    .reduce((s,input)=>s+(Number(input.value)||0),0);
  const diferenca=Number((totalItem-totalRecursos).toFixed(2));
  const cor=Math.abs(diferenca)<0.005?'var(--green)':'var(--amber)';
  const texto=Math.abs(diferenca)<0.005?'Rateio fechado':(diferenca>0?`Falta vincular ${fmtFull(diferenca)}`:`Excesso de ${fmtFull(Math.abs(diferenca))}`);
  box.innerHTML=`<span>Total do item: <b>${fmtFull(totalItem)}</b></span><span>Vinculado às fontes: <b>${fmtFull(totalRecursos)}</b></span><span style="color:${cor};font-weight:700">${texto}</span>`;
}
function _procLerRecursosCard(card){
  const rows=[...card.querySelectorAll('.pi-recurso-row[data-status="ATIVO"]')];
  if(!rows.length) throw new Error(`Informe ao menos a fonte principal do item "${card.querySelector('.pi-desc')?.value||'sem descrição'}".`);
  const vistos=new Set();
  return rows.map(row=>{
    const fonteTipo=String(row.dataset.fonteTipo||row.querySelector('.pi-recurso-fonte-tipo')?.value||'emenda').toLowerCase();
    const emendaId=fonteTipo==='emenda'?(row.dataset.emendaId||row.querySelector('.pi-recurso-emenda')?.value||''):'';
    const fonteDescricao=fonteTipo==='recurso_proprio'
      ?'FONTE 01'
      :fonteTipo==='outra'
      ?String(row.dataset.fonteDescricao||row.querySelector('.pi-recurso-fonte-desc')?.value||'').trim()
      :'';
    const valor=Number(row.querySelector('.pi-recurso-valor')?.value);
    if(!['emenda','recurso_proprio','outra'].includes(fonteTipo)) throw new Error('Selecione um tipo válido para cada fonte complementar.');
    if(fonteTipo==='emenda'&&!emendaId) throw new Error('Selecione a emenda do complemento.');
    if(fonteTipo==='outra'&&!fonteDescricao) throw new Error('Descreva a outra fonte usada no complemento.');
    const label=_procRecursoRotulo(fonteTipo,fonteDescricao,emendaId);
    if(!Number.isFinite(valor)||valor<=0) throw new Error(`Informe um valor positivo para ${label}.`);
    const chave=fonteTipo==='emenda'?`emenda:${emendaId}`:`${fonteTipo}:${fonteDescricao.toLocaleLowerCase('pt-BR')}`;
    if(vistos.has(chave)) throw new Error(`A fonte "${label}" não pode aparecer duas vezes no rateio do item.`);
    vistos.add(chave);
    return {
      id:row.dataset.recursoId||null,
      fonte_tipo:fonteTipo,
      fonte_descricao:fonteDescricao||null,
      emenda_id:emendaId||null,
      emenda_item_id:fonteTipo==='emenda'?(row.dataset.emendaItemId||null):null,
      tipo:row.dataset.tipo,
      valor_alocado:Number(valor.toFixed(2))
    };
  });
}

function procAddItemRow(data,opcoes={}){
  data=data||{};
  const terminal=!!data.ocorrencia;
  const rateioBloqueado=!!(terminal||data.contrato_id||data.ata_item_id);
  const locked=!!(terminal || data.fromEmenda || data.emenda_item_id); // item vindo da emenda: descrição/qtde/unidade/fonte fixas
  const lista=document.getElementById('proc-itens-lista');
  const div=document.createElement('div');
  div.className='proc-item-card';
  div.dataset.itemId=data.id||'';
  div.dataset.grupo=data.grupo_item_id||'';
  div.dataset.emendaId=data.emenda_id||'';
  div.dataset.emendaItemId=data.emenda_item_id||'';
  div.dataset.emendaNumero=data.emenda_numero||'';
  div.dataset.emendaSaldo=data.emenda_saldo_atual??'';
  div.dataset.terminal=terminal?'1':'0';
  div.dataset.rateioBloqueado=rateioBloqueado?'1':'0';
  div.style.cssText='border-radius:var(--radius-sm);padding:.6rem .75rem';
  const fonte=data.fonte_tipo||'';
  const isEm=fonte==='emenda';
  const showDesc=(fonte && fonte!=='emenda' && fonte!=='sem_emenda');
  const recursos=_procRecursosIniciais(data);
  const inp='font-size:12px;padding:5px 7px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);width:100%';
  const ro=locked?'background:var(--surface2);opacity:.7;':'';
  const dis=locked?' disabled':'';
  const roAttr=locked?' readonly':'';
  const termDis=terminal?' disabled':'';
  div.innerHTML=`
    ${terminal?`<div style="color:var(--red);font-size:11px;font-weight:800;margin-bottom:6px">${_sanEsc(data.ocorrencia.tipo)} · pregão ${_sanEsc(data.ocorrencia.numero_pregao)} · lote ${_sanEsc(data.ocorrencia.numero_lote)} · item bloqueado definitivamente 🔒</div>`:''}
    <div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap">
      <div style="flex:1"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px">Descrição *${locked?' <span style="text-transform:none;letter-spacing:0">· da emenda</span>':''}</div>
        <input type="text" class="pi-desc"${roAttr} placeholder="ex: AR CONDICIONADO 12000 BTU" value="${_sanEsc(String(data.descricao||'')).replace(/"/g,'&quot;')}" onpaste="_procColarPlanilha(event)" style="${inp};${ro}"></div>
      <div style="flex:0 1 200px"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px">Código SIAM <span style="text-transform:none;letter-spacing:0">(opcional)</span></div>
        <input type="text" class="pi-siam"${termDis} maxlength="50" inputmode="numeric" placeholder="000.00001.2491-01" value="${_sanEsc(String(data.codigo_siam||'')).replace(/"/g,'&quot;')}" oninput="_procCodigoSiamInput(this)" onpaste="_procColarPlanilha(event)" style="${inp}"></div>
      ${terminal?'':`<button type="button" onclick="procRemoveItemCard(this)" title="Remover item" style="background:none;border:none;color:var(--red);font-size:16px;cursor:pointer;line-height:1;padding:2px 4px;margin-top:14px">✕</button>`}
    </div>
    <div class="pi-item-fields" style="display:grid;grid-template-columns:90px minmax(190px,1.35fr) 130px 100px minmax(150px,1fr);gap:8px;margin-top:6px">
      <div><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Qtde *</div><input type="number" class="pi-qtde"${roAttr} placeholder="ex: 25" value="${data.qtde??''}" oninput="_recalcProcValorEstimado()" onpaste="_procColarPlanilha(event)" style="${inp};${ro}"></div>
      <div><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Unidade de medida *</div><div class="pi-unidade-medida-wrap"><input type="text" class="pi-unidade-medida"${termDis} maxlength="80" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" placeholder="Busque por código, nome ou uso" value="${_sanEsc(String(data.unidade_medida||'')).replace(/"/g,'&quot;')}" oninput="_procRenderUnidadesMedida(this)" onfocus="_procRenderUnidadesMedida(this)" onkeydown="_procUnidadeMedidaTecla(event)" onblur="_procFecharUnidadeMedida(this)" onpaste="_procColarPlanilha(event)" style="${inp}"><div class="pi-unidade-medida-menu" hidden></div></div></div>
      <div><div class="pi-valor-label" style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Vl. unit. estimado</div><input type="number" step="0.01" class="pi-valor"${termDis} placeholder="ex: 2500" value="${data.valor_estimado??''}" oninput="_recalcProcValorEstimado()" onpaste="_procColarPlanilha(event)" style="${inp}"></div>
      <div class="pi-prazo-col"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Prazo (dias) *</div><input type="number" class="pi-prazo"${termDis} min="1" step="1" required placeholder="ex: 30" value="${data.prazo_entrega_dias??''}" oninput="_procPrazoInput(this)" onpaste="_procColarPlanilha(event)" style="${inp}"></div>
      <div class="pi-unidade-col"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Unidade destino${locked?' · da emenda':''}</div><select class="pi-unidade"${dis} style="${inp};${ro}">${_procUnidadeOpts(data.unidade_destino_id)}</select></div>
    </div>
    <div class="pi-fonte-row" style="display:grid;grid-template-columns:170px 1fr;gap:8px;margin-top:6px;align-items:end">
      <div><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Fonte de recurso *</div><select class="pi-fonte" onchange="procFonteChange(this)"${dis} style="${inp};${ro}"><option value="">Selecione...</option>${_procFonteOpts(fonte)}</select></div>
      <div class="pi-emenda-wrap" style="display:${isEm?'block':'none'}"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Emenda *</div><select class="pi-emenda"${dis} style="${inp};${ro}">${_procEmendaOpts(data.emenda_id)}</select></div>
      <div class="pi-fonte-desc-wrap" style="display:${showDesc?'block':'none'}"><div style="font-size:10px;color:var(--text3);text-transform:uppercase;margin-bottom:2px">Detalhe da fonte</div><input type="text" class="pi-fonte-desc" placeholder="ex: recurso próprio 2026" value="${_sanEsc(String(data.fonte_descricao||'')).replace(/"/g,'&quot;')}" style="${inp}"></div>
    </div>
    <div class="pi-rateio" style="display:${isEm?'block':'none'};margin-top:8px;border-top:1px dashed var(--border);padding-top:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px"><div><div style="font-size:11px;font-weight:700">💰 Fontes de recurso do item${rateioBloqueado?' · vínculo preservado 🔒':''}</div><div style="font-size:10px;color:var(--text3)">${rateioBloqueado?'O item já foi encerrado ou formalizado; o rateio permanece somente para consulta.':'O preço e a quantidade pertencem ao item; informe quanto sai da emenda principal, de outras emendas, da Fonte 01 ou de outra fonte.'}</div></div>${rateioBloqueado?'':`<button type="button" onclick="procAddComplemento(this)" style="font-size:11px;padding:5px 9px;border:1px solid var(--amber);border-radius:5px;background:var(--surface);color:var(--amber);cursor:pointer;white-space:nowrap">+ Adicionar complemento</button>`}</div>
      <div class="pi-recursos-lista" style="display:flex;flex-direction:column;gap:7px">${recursos.map(r=>_procRecursoRowHtml(r,rateioBloqueado)).join('')}</div>
      <div class="pi-rateio-resumo" style="display:flex;gap:14px;flex-wrap:wrap;font-size:10px;color:var(--text2);margin-top:7px"></div>
    </div>`;
  div.querySelector('.pi-emenda-wrap')?.remove();
  lista.appendChild(div);
  procRecalcRateio(div);
  if(!opcoes.adiarAtualizacao){
    _renderProcItensVazio();
    _recalcProcValorEstimado();
    _procAplicarModoAta();
  }
}
function procRemoveItemCard(btn){
  const c=btn.closest('.proc-item-card');
  if(c?.querySelector('.pi-recurso-row[data-tipo="COMPLEMENTO"][data-recurso-id]')){
    alert('Este item possui histórico de complemento financeiro. Cancele os complementos quando necessário; o item não pode ser removido apagando esse histórico.');
    return;
  }
  if(c)c.remove();_renderProcItensVazio();_recalcProcValorEstimado();
}

async function _procSaldoAtual(emendaId){
  if(!emendaId) return null;
  if(Object.prototype.hasOwnProperty.call(_procSaldoCache,emendaId)) return _procSaldoCache[emendaId];
  const {data,error}=await sb.from('vw_emendas_saldo').select('id,numero_emenda,valor_cedido,saldo_remanescente').eq('id',emendaId).maybeSingle();
  if(error){ console.warn('Saldo da emenda no processo:',error.message); _procSaldoCache[emendaId]=null; return null; }
  _procSaldoCache[emendaId]=data||null; return _procSaldoCache[emendaId];
}
function _procMoney(v){return fmtFull(Number(v)||0);}
function _procRenderSaldoRows(groups){
  const rows=Object.values(groups); if(!rows.length) return '';
  return `<div style="font-size:12px;font-weight:700;margin-bottom:6px">Saldo das emendas após vinculação</div><div style="display:flex;flex-direction:column;gap:6px">${rows.map(g=>{
    const saldoAntes=Number(g.baseSaldo)||0, novo=Number(g.novoTotal)||0, saldoApos=saldoAntes-novo;
    const cor=saldoApos<0?'var(--red)':(saldoApos===0?'var(--amber)':'var(--green)');
    return `<div style="border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 10px;background:var(--surface2)"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="font-weight:600">Emenda ${_sanEsc(g.numero||'—')}</span><span style="color:${cor};font-weight:700">Saldo após: ${_procMoney(saldoApos)}</span></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:4px;margin-top:5px;color:var(--text2);font-size:11px"><span>Saldo atual: <b>${_procMoney(saldoAntes)}</b></span><span>Valor desta licitação: <b>${_procMoney(novo)}</b></span><span style="color:${cor}">${saldoApos<0?'Ultrapassa o saldo':'Dentro do saldo'}</span></div></div>`;
  }).join('')}</div>`;
}
async function _renderProcEmendaSaldoResumo(){
  const box=document.getElementById('proc-emenda-saldo-resumo'); if(!box) return;
  const cards=[...document.querySelectorAll('#proc-itens-lista .proc-item-card')].filter(c=>c.dataset.emendaId);
  if(!cards.length){box.style.display='none';box.innerHTML='';return;}
  const groups={};
  for(const card of cards){
    const rows=[...card.querySelectorAll('.pi-recurso-row[data-status="ATIVO"]')];
    for(const row of rows){
      const id=String(row.dataset.emendaId||row.querySelector('.pi-recurso-emenda')?.value||''); if(!id) continue;
      const saldo=await _procSaldoAtual(id), info=_procEmendaInfo(id);
      const g=groups[id]||(groups[id]={numero:info.emenda||saldo?.numero_emenda||id,baseSaldo:(Number(saldo?.saldo_remanescente)||Number(card.dataset.emendaSaldo)||0)+(_procEditOldByEmenda[id]||0),novoTotal:0});
      g.novoTotal+=Number(row.querySelector('.pi-recurso-valor')?.value)||0;
    }
  }
  box.innerHTML=_procRenderSaldoRows(groups); box.style.display='block';
}
function procFonteChange(sel){
  const card=sel.closest('.proc-item-card');
  const descWrap=card.querySelector('.pi-fonte-desc-wrap');
  if(descWrap) descWrap.style.display=(sel.value && sel.value!=='emenda' && sel.value!=='sem_emenda')?'block':'none';
  if(sel.value!=='emenda'){
    card.dataset.emendaId='';
    card.dataset.emendaItemId='';
  }
}

async function procImportarDeEmenda(){
  const box=document.getElementById('proc-import-box');
  if(box.style.display==='block'){ box.style.display='none'; box.innerHTML=''; return; }
  box.style.display='block';
  box.innerHTML=`<div style="font-size:12px;font-weight:600;margin-bottom:6px">Puxar itens previstos de uma emenda</div>
    <select id="proc-import-emenda" onchange="_procListarItensEmenda()" style="font-size:12px;padding:5px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);width:100%;background:var(--surface);color:var(--text);margin-bottom:6px">
      ${_procEmendaOpts('')}
    </select>
    <div id="proc-import-itens" style="font-size:12px;color:var(--text3)">Selecione uma emenda para listar os itens previstos.</div>`;
}
async function _procListarItensEmenda(){
  const emendaId=document.getElementById('proc-import-emenda').value;
  const cont=document.getElementById('proc-import-itens');
  if(!emendaId){ cont.innerHTML='Selecione uma emenda para listar os itens previstos.'; return; }
  cont.innerHTML='<span class="spinner"></span> Carregando...';
  const {data,error}=await sb
    .from('emenda_itens')
    .select('id,item,item_cadastrado,qtde,qtde_cadastrada,vl_unitario,vl_unitario_cadastrado,vl_total_cadastrado,unidade_beneficiada,unidade_beneficiada_id')
    .eq('emenda_id',emendaId)
    .order('created_at');
  if(error){ cont.innerHTML='<span style="color:var(--red)">Erro: '+_sanEsc(error.message)+'</span>'; return; }
  const saldoRes=await sb.from('vw_emendas_saldo').select('id,numero_emenda,valor_cedido,saldo_remanescente').eq('id',emendaId).maybeSingle();
  const usadosSet=await _neEmendaItensJaUsados((data||[]).map(i=>i.id));
  document.querySelectorAll('#proc-itens-lista .proc-item-card').forEach(c=>{ if(c.dataset.emendaItemId) usadosSet.add(String(c.dataset.emendaItemId)); });
  const itens=data||[];
  if(!itens.length){ cont.innerHTML='Esta emenda não tem itens previstos cadastrados.'; return; }
  cont.innerHTML=`<div style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:3px">${itens.map(it=>{
      const desc=it.item_cadastrado||it.item||'(sem descrição)';
      const q=it.qtde_cadastrada??it.qtde??'';
      const v=it.vl_unitario_cadastrado??it.vl_unitario??'';
      let uid=it.unidade_beneficiada_id;
      if(!uid && it.unidade_beneficiada){ const m=(cachedUnidades||[]).find(u=>u.nome&&u.nome.toLowerCase()===String(it.unidade_beneficiada).toLowerCase()); if(m) uid=m.id; }
      const un=it.unidade_beneficiada?(' · '+_sanEsc(it.unidade_beneficiada)):'';
      const sd=_sanEsc(String(desc)).replace(/"/g,'&quot;');
      if(usadosSet.has(String(it.id))){
        return `<label style="display:flex;gap:8px;align-items:center;font-size:12px;padding:3px 4px;opacity:.5"><input type="checkbox" disabled style="width:14px;height:14px;flex-shrink:0"> <span style="text-decoration:line-through">${_sanEsc(String(desc))}</span> <span style="color:var(--amber);white-space:nowrap">· já vinculado</span></label>`;
      }
      return `<label style="display:flex;gap:8px;align-items:center;font-size:12px;padding:3px 4px;cursor:pointer"><input type="checkbox" class="proc-imp-chk" data-id="${it.id}" data-desc="${sd}" data-qtde="${q}" data-valor="${v}" data-planejado="${Number(it.vl_total_cadastrado)||((Number(q)||0)*(Number(v)||0))}" data-emenda-numero="${_sanEsc(String(saldoRes.data?.numero_emenda||''))}" data-emenda-saldo="${Number(saldoRes.data?.saldo_remanescente)||0}" data-unidade="${uid||''}" style="width:14px;height:14px;flex-shrink:0"> <span>${_sanEsc(String(desc))} <span style="color:var(--text3)">· qtd ${q||'—'}${un} · ${v?fmtFull(v):'—'}</span></span></label>`;
    }).join('')}</div>
    <button type="button" onclick="procConfirmImport()" style="margin-top:6px;font-size:12px;padding:5px 12px;border:none;border-radius:var(--radius-sm);background:var(--green);color:#fff;cursor:pointer">Adicionar selecionados</button>`;
}
function procConfirmImport(){
  const emendaId=document.getElementById('proc-import-emenda').value;
  const chks=[...document.querySelectorAll('.proc-imp-chk:checked')];
  if(!chks.length){ return; }
  chks.forEach(ch=>procAddItemRow({descricao:ch.dataset.desc, qtde:ch.dataset.qtde||'', valor_estimado:ch.dataset.valor||'', valor_recurso_principal:ch.dataset.planejado||'', unidade_destino_id:ch.dataset.unidade||'', fonte_tipo:'emenda', emenda_id:emendaId, emenda_item_id:ch.dataset.id, emenda_numero:ch.dataset.emendaNumero, emenda_saldo_atual:ch.dataset.emendaSaldo, fromEmenda:true}));
  const box=document.getElementById('proc-import-box'); box.style.display='none'; box.innerHTML='';
}

async function _carregarProcItens(processoId){
  _procItensLoaded=[];
  document.getElementById('proc-itens-lista').innerHTML='';
  if(processoId){
    const [{data},{data:ocorrencias}]=await Promise.all([
      sb.from('itens').select('*').eq('processo_id',processoId).order('created_at'),
      sb.from('licitacao_item_ocorrencias').select('item_id,tipo,numero_pregao,numero_lote').eq('processo_id',processoId)
    ]);
    const itemIds=(data||[]).map(i=>i.id);
    const recursoResp=itemIds.length
      ?await sb.from('licitacao_item_recursos').select('id,item_id,fonte_tipo,fonte_descricao,emenda_id,emenda_item_id,tipo,valor_alocado,status,justificativa_cancelamento,cancelado_em,emendas(emenda,ano,parlamentar)').in('item_id',itemIds)
      :{data:[],error:null};
    if(recursoResp.error) throw recursoResp.error;
    const recursos=recursoResp.data||[];
    const ocorrenciaPorItem=Object.fromEntries((ocorrencias||[]).map(o=>[String(o.item_id),o]));
    const recursosPorItem={};
    (recursos||[]).forEach(r=>{ (recursosPorItem[String(r.item_id)]=recursosPorItem[String(r.item_id)]||[]).push(r); });
    (data||[]).forEach(it=>{
      if(ocorrenciaPorItem[String(it.id)]) return;
      const rates=(recursosPorItem[String(it.id)]||[]).filter(r=>r.status==='ATIVO');
      if(rates.length){
        rates.forEach(r=>{ if(r.emenda_id) _procEditOldByEmenda[r.emenda_id]=(_procEditOldByEmenda[r.emenda_id]||0)+(Number(r.valor_alocado)||0); });
      }else if(it.emenda_id){
        const valor=it.valor_contratado!==null&&it.valor_contratado!==undefined?Number(it.valor_contratado):Number(it.valor_estimado)||0;
        _procEditOldByEmenda[it.emenda_id]=(_procEditOldByEmenda[it.emenda_id]||0)+(Number(it.qtde)||0)*valor;
      }
    });
    (data||[]).forEach(it=>{ _procItensLoaded.push(String(it.id)); _procRegistrarUnidadeMedida(it.unidade_medida); procAddItemRow({id:it.id, descricao:it.descricao, codigo_siam:it.codigo_siam, unidade_medida:it.unidade_medida, qtde:it.qtde, valor_estimado:it.valor_estimado, prazo_entrega_dias:it.prazo_entrega_dias, unidade_destino_id:it.unidade_destino_id, fonte_tipo:it.fonte_tipo, emenda_id:it.emenda_id, emenda_item_id:it.emenda_item_id, grupo_item_id:it.grupo_item_id, fonte_descricao:it.fonte_descricao,contrato_id:it.contrato_id,ata_item_id:it.ata_item_id,recursos:recursosPorItem[String(it.id)]||[],ocorrencia:ocorrenciaPorItem[String(it.id)]||null}); });
  }
  _renderProcItensVazio();
  _recalcProcValorEstimado();
}
function _prepararProcItens(natureza){
  const ehAta=(natureza==='ATA DE RP');
  const ehDemanda=_procEhServicoDemanda();
  const ehServico=_procUsaItensServico();
  const ehLocacao=(natureza==='LOCAÇÃO');
  const erroLocacao=_procValidarItensLocacao(); if(erroLocacao) throw new Error(erroLocacao);
  const origem=ehAta?'ata':(ehDemanda?'servico_demanda':(ehServico?'servico':(ehLocacao?'locacao':'aquisicao')));
  const cards=[...document.querySelectorAll('#proc-itens-lista .proc-item-card')];
  const current=[];
  for(const c of cards){
    if(c.dataset.terminal==='1'){
      if(c.dataset.itemId) current.push({id:c.dataset.itemId,skip:true,row:null});
      continue;
    }
    const g=cl=>c.querySelector('.'+cl);
    const descricao=(g('pi-desc').value||'').trim();
    const codigoSiam=_procCodigoSiam(g('pi-siam')?.value);
    const unidadeMedida=_procUnidadeMedidaValor(g('pi-unidade-medida')?.value);
    const qtde=parseFloat(g('pi-qtde').value);
    const fonte_tipo=g('pi-fonte').value||(ehServico?'sem_emenda':'');
    const prazoNumero=Number(g('pi-prazo')?.value);
    const prazoEntrega=(!ehServico&&!ehLocacao&&Number.isInteger(prazoNumero)&&prazoNumero>0)?prazoNumero:null;
    // Item 3: ATA DE RP não exige fonte/emenda/unidade nesta fase (vínculo ocorre na execução da ata)
    if(!unidadeMedida) throw new Error(`Informe a unidade de medida do item "${descricao||'sem descrição'}".`);
    _procRegistrarUnidadeMedida(unidadeMedida);
    if(ehAta||ehDemanda){
      if(!descricao||!qtde) throw new Error(ehDemanda?'Cada item do servico por demanda precisa de descricao e quantidade estimada.':'Cada item da ata precisa de descrição e quantidade.');
      if(ehDemanda && !(parseFloat(g('pi-valor').value)>0)) throw new Error('Cada item do servico por demanda precisa de valor unitario estimado.');
    }else{
      if(!descricao||!qtde||!fonte_tipo) throw new Error('Cada item precisa de descrição, quantidade e fonte de recurso.');
    }
    if(!ehServico&&!ehLocacao&&!prazoEntrega) throw new Error(`O prazo de entrega do item "${descricao||'sem descrição'}" é obrigatório e deve ser maior que zero.`);
    if(!_procCodigoSiamValido(codigoSiam)) throw new Error(`O Código SIAM do item "${descricao||'sem descrição'}" deve conter somente números, pontos e hífen.`);
    let emenda_id=null, emenda_item_id=null, fonte_descricao=null;
    if(!ehAta && fonte_tipo==='emenda'){
      emenda_id=c.dataset.emendaId||null;
      emenda_item_id=c.dataset.emendaItemId||null;
      if(!emenda_item_id && !c.dataset.itemId) throw new Error('Itens com fonte = Emenda devem ser adicionados pelo botÃ£o Puxar de emenda.');
    }
    else if(!ehAta){ fonte_descricao=(g('pi-fonte-desc')?.value||'').trim()||null; }
    const rateios=(!ehAta&&fonte_tipo==='emenda'&&c.dataset.rateioBloqueado!=='1')?_procLerRecursosCard(c):[];
    current.push({id:c.dataset.itemId||c.dataset.novoItemId||_procUuid(), novo:!c.dataset.itemId, card:c, rateios, row:{
      origem, fonte_tipo:ehAta?'sem_emenda':(fonte_tipo||'sem_emenda'), emenda_id, emenda_item_id, fonte_descricao,
      grupo_item_id:c.dataset.grupo||null, descricao, codigo_siam:codigoSiam, unidade_medida:unidadeMedida, qtde,
      valor_estimado:parseFloat(g('pi-valor').value)||null,
      prazo_entrega_dias:ehServico?null:prazoEntrega,
      unidade_destino_id:(!ehAta && g('pi-unidade').value)?Number(g('pi-unidade').value):null,
      status:'em licitação'
    }});
  }
  current.filter(x=>x.novo).forEach(x=>{x.card.dataset.novoItemId=x.id;});
  return current;
}
async function _persistProcItens(processoId, natureza, preparados){
  const current=(preparados||_prepararProcItens(natureza)).map(x=>({
    ...x,row:x.row?{...x.row,processo_id:processoId}:null
  }));
  const atuais=current.filter(x=>!x.novo).map(x=>String(x.id));
  const toDelete=_procItensLoaded.filter(id=>!atuais.includes(id));
  if(toDelete.length){
    const {error}=await sb.from('itens').delete().in('id',toDelete).is('contrato_id',null); if(error) throw error;
    _procItensLoaded=_procItensLoaded.filter(id=>!toDelete.includes(id));
  }
  const inserts=current.filter(x=>x.novo&&!x.skip).map(x=>({id:x.id,...x.row}));
  if(inserts.length){
    const {error}=await sb.from('itens').insert(inserts); if(error) throw error;
    current.filter(x=>x.novo&&!x.skip).forEach(x=>{
      x.card.dataset.itemId=x.id;
      if(!_procItensLoaded.includes(String(x.id))) _procItensLoaded.push(String(x.id));
    });
  }
  for(const x of current.filter(x=>!x.novo&&x.id&&!x.skip)){ const {error}=await sb.from('itens').update(x.row).eq('id',x.id); if(error) throw error; }
  for(const x of current.filter(x=>!x.skip&&x.rateios?.length)){
    const {data,error}=await sb.rpc('salvar_licitacao_item_recursos',{p_item_id:x.id,p_recursos:x.rateios});
    if(error) throw new Error(`Rateio financeiro: ${error.message}`);
    // Preserva também IDs das fontes já gravadas se outro item falhar depois.
    if(Array.isArray(data)){
      const rows=[...x.card.querySelectorAll('.pi-recurso-row[data-status="ATIVO"]')];
      x.rateios.forEach((recurso,idx)=>{
        const salvo=data.find(r=>r.status==='ATIVO'&&r.tipo===recurso.tipo&&r.fonte_tipo===recurso.fonte_tipo&&
          (r.emenda_id||null)===(recurso.emenda_id||null)&&
          (r.fonte_descricao||null)===(recurso.fonte_descricao||null));
        if(salvo&&rows[idx]) rows[idx].dataset.recursoId=salvo.id;
      });
    }
  }
}
