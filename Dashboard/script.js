// Dashboard: perfil demonstrativo e tentativa de integração com API.
const API_URL = 'http://localhost:3000';
const $ = (id) => document.getElementById(id);
let perfil = 'Administrador';
function aplicarPerfil(){
  $('user-role').textContent = perfil; $('role-label').textContent = perfil;
  $('role-description').textContent = perfil === 'Líder' ? 'Acompanhamento e organização da equipe' : 'Visão administrativa do sistema';
}
$('profile-toggle').addEventListener('click',()=>{perfil=perfil==='Administrador'?'Líder':'Administrador';aplicarPerfil();$('notice').textContent='Perfil demonstrativo alterado. No sistema real, este perfil deve vir do login/servidor.';});
async function carregarResumo(){
 $('summary-list').innerHTML='<p class="muted">Carregando...</p>';
 try{
  // Rota sugerida para futura integração. Se ainda não existir, o dashboard mostra estado informativo.
  const response=await fetch(`${API_URL}/demandas`);
  if(!response.ok) throw new Error('API não respondeu com sucesso');
  const dados=await response.json();
  const demandas=Array.isArray(dados)?dados:(dados.demandas||[]);
  const status=d=>String(d.status||'').toLowerCase();
  const concluidas=demandas.filter(d=>status(d).includes('concl')).length;
  const andamento=demandas.filter(d=>status(d).includes('andamento')).length;
  $('total-demandas').textContent=demandas.length;$('andamento').textContent=andamento;$('concluidas').textContent=concluidas;
  $('summary-list').innerHTML=demandas.length?demandas.slice(0,5).map(d=>`<div class="summary-item"><div><strong>${esc(d.nome||d.titulo||'Demanda sem título')}</strong><small>${esc(d.projeto||d.nomeProjeto||'Projeto não informado')}</small></div><span class="tag">${esc(d.status||'Sem status')}</span></div>`).join(''):'<p class="muted">Nenhuma demanda retornada pela API.</p>';
  $('notice').textContent='Resumo atualizado pela API.';
 }catch(err){
  $('total-demandas').textContent='—';$('andamento').textContent='—';$('concluidas').textContent='—';
  $('summary-list').innerHTML='<p class="muted">Não foi possível carregar as demandas. A API pode ainda não possuir a rota GET /demandas.</p>';
  $('notice').textContent='Os botões de acesso às telas funcionam independentemente da API.';
 }
}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('refresh').addEventListener('click',carregarResumo);aplicarPerfil();carregarResumo();
