// Autor: Bruno Fogaça dos Santos

// Painel de projetos, demandas e tarefas (demanda.html).
// Os dados vêm do servidor pelas funções do api.js:
//   listarProjetosAPI, listarDemandasAPI, buscarDemandaAPI, listarMembrosProjetoAPI, cadastrarDemandaAPI,
//   editarDemandaAPI, atualizarStatusTarefaAPI, excluirTarefaAPI, buscarDescricaoAPI e salvarDescricaoAPI.
// Usa também o sessao.js (exigirSessao, tratarErroSessao e sairDoSistema).


// PARTE 1 - ESTADO DA TELA E CONSTANTES

// Tudo o que a tela precisa lembrar: usuário logado, projetos carregados e o que está selecionado
const state = {
  usuario: null,
  projects: [],
  projectId: null, selectedTaskId: null, selectedDemandId: null
};

// Nomes de cada código do banco de dados
const nomesTipo = {1: "Tarefa", 2: "Defeito", 3: "Melhoria", 4: "Documentação"};
const nomesPrioridade = {1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa"};
const nomesStatus = {1: "Aberta", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada"};
// Nomes do status das tarefas (o código 1 aparece como "Não iniciada")
const nomesStatusTarefa = {1: "Não iniciada", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada"};
// Mudanças de status permitidas pelo servidor para cada status atual da demanda
const proximosStatus = {1: [2, 5], 2: [3, 5], 3: [2, 4, 5]};

// Formata datas no padrão brasileiro
const formatoData = new Intl.DateTimeFormat("pt-BR");

// Atalhos e funções auxiliares
const $ = id => document.getElementById(id);
const currentProject = () => state.projects.find(p => p.id === state.projectId);
const allTasks = () => (currentProject()?.demands ?? []).flatMap(d => d.tasks.map(t => Object.assign(t, { demandId: d.id, demandName: d.name })));
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g,"-");
const pill = (value, prefix) => `<span class="pill ${prefix}-${slug(value)}">${esc(value)}</span>`;

// Mostra uma mensagem rápida na parte de baixo da tela (some sozinha)
let temporizadorToast = null;
function toast(message, duracao = 2200) {
  $("toast").textContent = message; $("toast").classList.add("show");
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => $("toast").classList.remove("show"), duracao);
}

// Trata o erro de uma chamada ao servidor: sessão expirada volta ao login, o resto vira mensagem na tela
function falhou(erro) {
  if (tratarErroSessao(erro)) return;
  const semConexao = erro.name === "TypeError"; // Acontece quando o navegador não alcança o servidor
  toast(semConexao ? "Não foi possível conectar ao servidor." : erro.message, 4500);
}

// Membros (grupo 0) só visualizam; Líderes (1) e Administradores (2) podem cadastrar e editar demandas
const podeGerenciar = () => state.usuario?.grupo >= 1;

// Devolve a data (ISO do servidor) no formato AAAA-MM-DD, que é o valor do campo de data
function dataParaCampo(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}


// PARTE 2 - CARREGAR OS DADOS DO SERVIDOR

// Transforma uma demanda do servidor (e suas tarefas) no formato usado pela tela
function montarDemanda(d, detalhe) {
  return {
    id: d.id,
    name: d.titulo,
    deadline: d.prazo ? formatoData.format(new Date(d.prazo)) : "Não definido",
    responsible: d.responsavel ?? "Sem responsável",
    responsibleId: detalhe.idResponsavel, // Usado para saber se o usuário logado é o responsável
    priority: nomesPrioridade[d.prioridade],
    status: d.status,
    tasks: detalhe.tarefas.map(t => ({ id: t.id, name: t.titulo, status: t.status, descriptionHtml: t.descricaoHtml }))
  };
}

// Busca as demandas de um projeto e, para cada uma, as tarefas (o servidor só manda as tarefas no detalhe da demanda)
async function carregarDemandasDoProjeto(idProjeto) {
  const project = state.projects.find(p => p.id === idProjeto);
  if (!project) return;
  const demandas = await listarDemandasAPI({
    status: "", prioridade: "", tipo: "", projeto: idProjeto,
    responsavel: "", busca: "", ordenar: "prazo", direcao: "asc"
  });
  const detalhes = await Promise.all(demandas.map(d => buscarDemandaAPI(d.id)));
  project.demands = demandas.map((d, i) => montarDemanda(d, detalhes[i]));
  // Mantém a seleção se ela ainda existir; senão seleciona a primeira demanda e a primeira tarefa
  if (!project.demands.some(d => d.id === state.selectedDemandId)) {
    state.selectedDemandId = project.demands[0]?.id ?? null;
  }
  if (!allTasks().some(t => t.id === state.selectedTaskId)) {
    state.selectedTaskId = project.demands.find(d => d.id === state.selectedDemandId)?.tasks[0]?.id ?? null;
  }
}

// Busca os projetos que o usuário pode ver e carrega as demandas do projeto escolhido
async function carregarProjetos(idPreferido) {
  const projetos = await listarProjetosAPI();
  state.projects = projetos.map(p => ({ id: p.id, name: p.nome, description: p.descricao ?? "", demands: [] }));
  const alvo = state.projects.find(p => p.id === idPreferido) ?? state.projects[0];
  state.projectId = alvo?.id ?? null;
  state.selectedDemandId = null; state.selectedTaskId = null;
  if (alvo) await carregarDemandasDoProjeto(alvo.id);
}

// Recarrega só as demandas do projeto atual (depois de cadastrar ou editar algo)
async function recarregarProjetoAtual() {
  await carregarDemandasDoProjeto(state.projectId);
  render();
}


// PARTE 3 - DESENHAR A TELA

function render() {
  const project = currentProject();
  // Lista de projetos da esquerda
  $("project-list").innerHTML = state.projects.map(p => `
    <button class="project-item ${p.id===state.projectId?'active':''}" data-project="${p.id}">
      <span>${esc(p.name)}</span>
    </button>`).join("");
  $("project-title").textContent = project?.name ?? "Nenhum projeto";
  $("project-description").textContent = project?.description || (project ? "Sem descrição cadastrada." : "Nenhum projeto disponível para o seu usuário.");
  $("edit-project").disabled = !project || !podeGerenciarProjetos();
  $("delete-project").disabled = !project || !podeGerenciarProjetos();
  $("new-project").disabled = !podeGerenciarProjetos();
  if (!project) {
    $("demands-list").innerHTML = '<p class="empty">Nenhum projeto disponível para adicionar demandas.</p>';
    $("tasks-list").innerHTML = '<p class="empty">Nenhuma tarefa cadastrada.</p>';
    renderDetails();
    return;
  }

  // Coluna de demandas
  $("demands-list").innerHTML = project.demands.length ? project.demands.map(d => `
    <article class="demand-card ${d.id===state.selectedDemandId?'selected':''}" data-demand="${d.id}">
      <div class="demand-title-row"><div class="card-title">${esc(d.name)}</div><button class="icon-button demand-menu" data-demand-menu="${d.id}" title="Editar demanda">•••</button></div>
      <div class="meta">Prazo: <strong>${esc(d.deadline)}</strong></div>
      <div class="meta">Responsável: <strong>${esc(d.responsible)}</strong></div>
      <div class="meta">Prioridade: ${pill(d.priority,'priority')}</div>
      <div class="meta">Status: ${pill(nomesStatus[d.status],'status')}</div>
      <div class="meta"><a class="demand-details-link" href="detalhes_demanda.html?id=${d.id}">Ver detalhes →</a></div>
    </article>`).join("") : `<p class="empty">Nenhuma demanda cadastrada.</p>`;

  // Coluna de tarefas, agrupadas pela demanda
  $("tasks-list").innerHTML = project.demands.length ? project.demands.map(d => `
    <div class="demand-group">
      <div class="group-title">${esc(d.name)}</div>
      ${d.tasks.length ? d.tasks.map(t => `<article class="task-card ${t.id===state.selectedTaskId?'selected':''}" data-task="${t.id}">
        <div class="task-top"><div class="card-title">${esc(t.name)}</div>${pill(nomesStatusTarefa[t.status],'status')}<button class="icon-button task-menu" data-task-menu="${t.id}" title="Editar descrição da tarefa">•••</button></div>
        <div class="meta-row"><div class="meta">Prazo: <strong>${esc(d.deadline)}</strong></div><div class="meta">Responsável: <strong>${esc(d.responsible)}</strong></div></div>
      </article>`).join("") : '<p class="empty">Nenhuma tarefa nesta demanda.</p>'}
    </div>`).join("") : `<p class="empty">Adicione uma demanda para organizar as tarefas.</p>`;
  renderDetails();
}

// Painel da direita: detalhes da tarefa selecionada
function renderDetails() {
  const task = allTasks().find(t => t.id === state.selectedTaskId);
  if (!task) {
    $("detail-title").textContent = "Detalhes";
    $("detail-content").innerHTML = `<p class="empty">Selecione uma tarefa para ver os detalhes.</p>`;
    return;
  }
  const demand = currentProject().demands.find(d => d.id === task.demandId);
  const ehResponsavel = demand.responsibleId === state.usuario.id;
  const podeGerenciarTarefa = podeGerenciar(); // Líderes e administradores podem gerenciar tarefas dos projetos acessíveis.
  const podeAtualizarStatus = podeGerenciarTarefa || (ehResponsavel && demand.status === 2);
  const podeEditarDescricao = podeGerenciarTarefa || ehResponsavel;
  const opcoesStatus = podeGerenciarTarefa ? [1, 2, 3, 4, 5] : [...new Set([task.status, 2, 4])];

  $("detail-title").textContent = task.name;
  $("detail-content").innerHTML = `
    <div class="detail-row"><label for="task-status">Status</label><select id="task-status" class="status-select" ${podeAtualizarStatus ? "" : "disabled"}
      title="${podeAtualizarStatus ? "Atualizar status da tarefa" : "O responsável só pode alterar quando a demanda está em andamento; líderes e administradores também podem gerenciar."}">
      ${opcoesStatus.map(status => `<option value="${status}" ${task.status===status?'selected':''}>${nomesStatusTarefa[status]}</option>`).join("")}
    </select></div>
    <div class="detail-row"><span>Demanda</span><span class="value">${esc(task.demandName)}</span></div>
    <div class="detail-row"><span>Prioridade</span>${pill(demand.priority,'priority')}</div>
    <div class="detail-row"><span>Prazo</span><span class="value">${esc(demand.deadline)}</span></div>
    <div class="detail-row"><span>Responsável</span><span class="value">${esc(demand.responsible)}</span></div>
    <div class="description"><h3>Descrição</h3><div>${task.descriptionHtml || "<p>Sem descrição.</p>"}</div>
      <button class="project-create" id="edit-task-details" ${podeEditarDescricao ? "" : "disabled"}
        title="${podeEditarDescricao ? "Adicionar ou editar a descrição da tarefa." : "Somente o responsável, um líder do projeto ou um administrador pode editar a descrição."}">${task.descriptionHtml ? "Editar descrição" : "Adicionar descrição"}</button>
      <button class="project-create danger-task-action" id="delete-task" ${podeGerenciarTarefa ? "" : "disabled"}
        title="${podeGerenciarTarefa ? "Excluir esta tarefa." : "Somente líderes e administradores podem excluir tarefas."}">Excluir tarefa</button>
    </div>`;
  $("task-status").addEventListener("change", event => mudarStatusTarefa(task, demand, event.target.value));
  $("edit-task-details").addEventListener("click", () => editTask(task.id));
  $("delete-task").addEventListener("click", () => excluirTarefa(task, demand));
}


// PARTE 4 - TAREFAS (STATUS E DESCRIÇÃO)

// Atualiza qualquer um dos cinco status definidos para a tarefa.
async function mudarStatusTarefa(task, demand, valor) {
  const novoStatus = Number(valor);
  try {
    await atualizarStatusTarefaAPI(demand.id, task.id, novoStatus);
    task.status = novoStatus;
    render();
    toast("Status atualizado.");
  } catch (erro) {
    falhou(erro);
    render(); // Restaura no seletor o status que continua salvo no banco.
  }
}

// Exclui a tarefa selecionada após confirmação e atualiza o painel.
async function excluirTarefa(task, demand) {
  if (!podeGerenciar()) { toast("Seu perfil não pode excluir tarefas.", 3500); return; }
  const confirmar = window.confirm(`Tem certeza de que deseja excluir a tarefa "${task.name}"? Essa ação não pode ser desfeita.`);
  if (!confirmar) return;
  try {
    await excluirTarefaAPI(demand.id, task.id);
    state.selectedTaskId = null;
    await recarregarProjetoAtual();
    toast("Tarefa excluída.");
  } catch (erro) {
    falhou(erro);
  }
}

// Abre a janela para editar a descrição da tarefa (em Markdown) e salva no servidor
async function editTask(id) {
  const task = allTasks().find(t => t.id === id); if (!task) return;
  let markdown;
  try {
    ({ markdown } = await buscarDescricaoAPI(task.demandId, task.id)); // Texto original (Markdown) para edição
  } catch (erro) { falhou(erro); return; }

  const dialogo = abrirDialogo(`Descrição: ${task.name}`, `
    <label for="dlg-descricao">Descrição (aceita Markdown)</label>
    <textarea id="dlg-descricao" rows="10"></textarea>`,
    async () => {
      const resposta = await salvarDescricaoAPI(task.demandId, task.id, $("dlg-descricao").value);
      task.descriptionHtml = resposta.descricaoHtml; // O servidor devolve o Markdown já convertido em HTML
      render();
      toast("Descrição salva.");
    });
  $("dlg-descricao").value = markdown;
  $("dlg-descricao").focus();
}


// PARTE 5 - JANELA (DIÁLOGO) PADRÃO

// Cria uma janela sobreposta com formulário, mostra erros do servidor dentro dela e fecha quando salva.
// "camposHtml" é o conteúdo do formulário e "aoSalvar" é a função (assíncrona) chamada no envio.
function abrirDialogo(titulo, camposHtml, aoSalvar) {
  const overlay = document.createElement("div");
  overlay.className = "edit-project-overlay";
  overlay.innerHTML = `
    <form class="edit-project-dialog" role="dialog" aria-modal="true">
      <h2>${esc(titulo)}</h2>
      ${camposHtml}
      <p class="dialog-erro" role="alert"></p>
      <div class="edit-project-actions">
        <button type="button" class="cancel-project-action">Cancelar</button>
        <button type="submit" class="save-project-action">Salvar</button>
      </div>
    </form>`;
  document.body.appendChild(overlay);
  const fechar = () => overlay.remove();
  overlay.querySelector(".cancel-project-action").addEventListener("click", fechar);
  overlay.addEventListener("click", e => { if (e.target === overlay) fechar(); });
  overlay.addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });
  overlay.querySelector("form").addEventListener("submit", async e => {
    e.preventDefault();
    const botao = overlay.querySelector(".save-project-action");
    const erro = overlay.querySelector(".dialog-erro");
    erro.textContent = "";
    botao.disabled = true; // Evita enviar duas vezes enquanto o servidor responde
    try {
      await aoSalvar();
      fechar();
    } catch (excecao) {
      if (tratarErroSessao(excecao)) return;
      erro.textContent = excecao.name === "TypeError" ? "Não foi possível conectar ao servidor." : excecao.message;
      botao.disabled = false;
    }
  });
  return { overlay, fechar };
}


// PARTE 6 - PROJETOS (CADASTRAR E EDITAR)

// Apenas administradores podem criar ou alterar projetos. O servidor também valida essa permissão.
function podeGerenciarProjetos() {
  return state.usuario?.grupo === 2;
}

function abrirFormularioProjeto(projeto = null) {
  if (!podeGerenciarProjetos()) {
    toast("Somente administradores podem criar ou editar projetos.", 3500);
    return;
  }

  const editando = Boolean(projeto);
  abrirDialogo(editando ? "Editar projeto" : "Criar novo projeto", `
    <label for="dlg-projeto-nome">Nome do projeto</label>
    <input id="dlg-projeto-nome" type="text" maxlength="100" required value="${esc(projeto?.name ?? "")}">
    <label for="dlg-projeto-descricao">Descrição</label>
    <textarea id="dlg-projeto-descricao" rows="4" maxlength="1000">${esc(projeto?.description ?? "")}</textarea>
  `, async () => {
    const nome = $("dlg-projeto-nome").value.trim();
    const descricao = $("dlg-projeto-descricao").value.trim();
    if (!nome) throw new Error("Informe o nome do projeto.");

    if (editando) {
      await editarProjetoAPI(projeto.id, { nome, descricao });
      await carregarProjetos(projeto.id);
      toast("Projeto atualizado.");
    } else {
      const criado = await cadastrarProjetoAPI({ nome, descricao });
      await carregarProjetos(criado.id);
      toast("Projeto criado.");
    }
    render();
  });
  $("dlg-projeto-nome").focus();
}

function criarProjeto() {
  abrirFormularioProjeto();
}

function editarProjetoAtual() {
  const projeto = currentProject();
  if (!projeto) { toast("Selecione um projeto."); return; }
  abrirFormularioProjeto(projeto);
}

// Exclui o projeto selecionado após confirmação explícita do administrador.
async function excluirProjetoAtual() {
  const projeto = currentProject();
  if (!projeto) { toast("Selecione um projeto."); return; }
  if (!podeGerenciarProjetos()) {
    toast("Somente administradores podem excluir projetos.", 3500);
    return;
  }

  const confirmar = window.confirm(
    `Tem certeza de que deseja excluir o projeto "${projeto.name}"?\n\n` +
    "Todas as demandas, tarefas, comentários e registros de histórico vinculados também serão excluídos. Essa ação não pode ser desfeita."
  );
  if (!confirmar) return;

  try {
    await excluirProjetoAPI(projeto.id);
    state.projectId = null;
    state.selectedDemandId = null;
    state.selectedTaskId = null;
    await carregarProjetos();
    render();
    toast("Projeto excluído.");
  } catch (erro) {
    if (tratarErroSessao(erro)) return;
    toast(erro.message || "Não foi possível excluir o projeto.", 4500);
  }
}


// PARTE 7 - DEMANDAS (CADASTRAR E EDITAR)

// Monta os campos do formulário de demanda (os mesmos para cadastrar e editar)
// "dados" traz os valores atuais (na edição) e "membros" a lista de responsáveis possíveis
function camposDemanda(dados, membros, ehEdicao) {
  const opcoes = (lista, atual) => Object.entries(lista).map(([codigo, nome]) =>
    `<option value="${codigo}" ${Number(codigo) === atual ? "selected" : ""}>${esc(nome)}</option>`).join("");
  const statusPossiveis = ehEdicao ? [dados.status, ...(proximosStatus[dados.status] ?? [])] : [];
  return `
    <label for="dlg-titulo">Título</label>
    <input id="dlg-titulo" type="text" maxlength="48" required value="${esc(dados.titulo)}">
    <label for="dlg-desc">Descrição curta</label>
    <textarea id="dlg-desc" rows="3" maxlength="900">${esc(dados.descCurta)}</textarea>
    <label for="dlg-tipo">Tipo</label>
    <select id="dlg-tipo">${opcoes(nomesTipo, dados.tipo)}</select>
    <label for="dlg-prioridade">Prioridade</label>
    <select id="dlg-prioridade">${opcoes(nomesPrioridade, dados.prioridade)}</select>
    ${ehEdicao ? `<label for="dlg-status">Status</label>
    <select id="dlg-status">${statusPossiveis.map(s => `<option value="${s}" ${s === dados.status ? "selected" : ""}>${nomesStatus[s]}</option>`).join("")}</select>` : ""}
    <label for="dlg-responsavel">Responsável</label>
    <select id="dlg-responsavel" ${membros ? "" : "disabled"}>
      <option value="">Sem responsável</option>
      ${(membros ?? []).map(m => `<option value="${m.id}" ${m.id === dados.responsavel ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}
    </select>
    <label for="dlg-prazo">Prazo</label>
    <input id="dlg-prazo" type="date" value="${esc(dados.prazo)}">`;
}

// Lê os valores digitados no formulário de demanda e monta o objeto que o servidor espera
function lerCamposDemanda(ehEdicao) {
  const responsavel = $("dlg-responsavel").value;
  const dados = {
    titulo: $("dlg-titulo").value.trim(),
    descCurta: $("dlg-desc").value.trim(),
    tipo: Number($("dlg-tipo").value),
    prioridade: Number($("dlg-prioridade").value),
    responsavel: responsavel === "" ? null : Number(responsavel),
    prazo: $("dlg-prazo").value // AAAA-MM-DD, ou vazio se não houver prazo
  };
  if (ehEdicao) dados.status = Number($("dlg-status").value);
  return dados;
}

// Busca os usuários do projeto para o campo "Responsável". Devolve null se o usuário não tiver permissão
async function buscarMembros(idProjeto) {
  try {
    return await listarMembrosProjetoAPI(idProjeto);
  } catch (erro) {
    if (tratarErroSessao(erro)) return null;
    return null;
  }
}

// Cadastra uma demanda nova no projeto atual
async function addDemand() {
  if (!currentProject()) { toast("Nenhum projeto disponível."); return; }
  if (!podeGerenciar()) { toast("Seu perfil não pode cadastrar demandas.", 3500); return; }
  const project = currentProject();
  const membros = await buscarMembros(project.id);
  abrirDialogo(`Nova demanda em "${project.name}"`,
    camposDemanda({ titulo: "", descCurta: "", tipo: 1, prioridade: 3, responsavel: null, prazo: "" }, membros, false),
    async () => {
      const dados = lerCamposDemanda(false);
      dados.projeto = project.id; // O servidor exige o código do projeto como número
      await cadastrarDemandaAPI(dados);
      await recarregarProjetoAtual();
      toast("Demanda cadastrada.");
    });
  $("dlg-titulo").focus();
}

// Edita os dados de uma demanda (título, descrição, tipo, prioridade, status, responsável e prazo)
async function editDemand(id) {
  if (!podeGerenciar()) { toast("Seu perfil não pode editar demandas.", 3500); return; }
  const project = currentProject();
  let atual, membros;
  try {
    atual = await buscarDemandaAPI(id); // Dados completos e atuais da demanda
    membros = await buscarMembros(project.id);
  } catch (erro) { falhou(erro); return; }
  // Se a lista de membros não veio, mantém pelo menos o responsável atual para não perdê-lo ao salvar
  if (membros === null && atual.idResponsavel !== null) {
    membros = [{ id: atual.idResponsavel, nome: atual.responsavel }];
  }
  abrirDialogo(`Editar demanda`,
    camposDemanda({
      titulo: atual.titulo, descCurta: atual.descCurta ?? "", tipo: atual.tipo, prioridade: atual.prioridade,
      status: atual.status, responsavel: atual.idResponsavel, prazo: dataParaCampo(atual.prazo)
    }, membros, true),
    async () => {
      await editarDemandaAPI(id, lerCamposDemanda(true));
      await recarregarProjetoAtual();
      toast("Demanda atualizada.");
    });
}

// Cadastra uma tarefa na demanda selecionada
async function addTask() {
  const project = currentProject();
  if (!project) { toast("Nenhum projeto disponível."); return; }
  if (!podeGerenciar()) { toast("Seu perfil não pode cadastrar tarefas.", 3500); return; }

  const demand = project.demands.find(d => d.id === state.selectedDemandId);
  if (!demand) { toast("Selecione uma demanda antes de criar uma tarefa.", 3500); return; }

  abrirDialogo(`Nova tarefa em "${demand.name}"`, `
    <label for="dlg-titulo-tarefa">Título da tarefa</label>
    <input id="dlg-titulo-tarefa" type="text" maxlength="100" required>
  `, async () => {
    const titulo = $("dlg-titulo-tarefa").value.trim();
    if (!titulo) throw new Error("Informe o título da tarefa.");

    await cadastrarTarefaAPI(demand.id, titulo);
    state.selectedDemandId = demand.id;
    await recarregarProjetoAtual();
    render();
    toast("Tarefa cadastrada.");
  });
  $("dlg-titulo-tarefa").focus();
}


// PARTE 8 - EVENTOS DA TELA

$("new-project").addEventListener("click", criarProjeto);
$("edit-project").addEventListener("click", editarProjetoAtual);
$("delete-project").addEventListener("click", excluirProjetoAtual);
$("new-demand").addEventListener("click", addDemand);
$("new-task").addEventListener("click", addTask);
$("close-details").addEventListener("click", () => { state.selectedTaskId = null; renderDetails(); });

// O link "Cadastrar demanda" do menu abre o formulário de cadastro em vez de recarregar a página
document.querySelector(".demand-link").addEventListener("click", e => { e.preventDefault(); addDemand(); });

// Clicar em um projeto carrega as demandas e tarefas dele
$("project-list").addEventListener("click", async e => {
  const btn = e.target.closest("[data-project]"); if (!btn) return;
  state.projectId = Number(btn.dataset.project);
  state.selectedDemandId = null; state.selectedTaskId = null;
  render();
  $("demands-list").innerHTML = '<p class="empty">Carregando...</p>';
  try {
    await carregarDemandasDoProjeto(state.projectId);
  } catch (erro) { falhou(erro); }
  render();
});

// Clicar em uma demanda a seleciona (o botão ••• abre a edição dela)
$("demands-list").addEventListener("click", e => {
  const menu = e.target.closest("[data-demand-menu]");
  if (menu) { e.stopPropagation(); editDemand(Number(menu.dataset.demandMenu)); return; }
  if (e.target.closest(".demand-details-link")) return; // O link abre a tela de detalhes normalmente
  const card = e.target.closest("[data-demand]"); if (!card) return;
  state.selectedDemandId = Number(card.dataset.demand);
  state.selectedTaskId = currentProject().demands.find(d => d.id === state.selectedDemandId)?.tasks[0]?.id ?? null; render();
});

// Clicar em uma tarefa mostra os detalhes dela (o botão ••• abre a edição da descrição)
$("tasks-list").addEventListener("click", e => {
  const menu = e.target.closest("[data-task-menu]");
  if (menu) { e.stopPropagation(); editTask(Number(menu.dataset.taskMenu)); return; }
  const card = e.target.closest("[data-task]"); if (!card) return;
  const task = allTasks().find(t => t.id === Number(card.dataset.task)); state.selectedTaskId = task.id; state.selectedDemandId = task.demandId; render();
});


// PARTE 9 - BARRA DO TOPO (NAVEGAÇÃO E SAIR)

// Acrescenta no topo os links para as outras telas e o botão de sair
function montarBarraTopo() {
  const topo = document.querySelector(".topbar");
  const area = document.createElement("div");
  area.style.cssText = "margin-left:auto;display:flex;gap:16px;align-items:center;font-size:14px;";
  area.innerHTML = `<span>${esc(state.usuario.nome)} (${esc(NOMES_GRUPO[state.usuario.grupo] ?? "")})</span>
    <a href="dashboard.html">Dashboard</a><a href="menu.html">Projetos</a><a href="listagem_demandas.html">Listagem</a>
    <a href="#" id="sair">Sair</a>`;
  topo.appendChild(area);
  $("sair").addEventListener("click", e => { e.preventDefault(); sairDoSistema(); });
}


// PARTE 10 - INICIAR A TELA

(async function iniciar() {
  $("demands-list").innerHTML = '<p class="empty">Carregando...</p>';
  try {
    state.usuario = await exigirSessao(); // Sem login, vai para a tela de login
    if (!state.usuario) return;
    montarBarraTopo();
    // O projeto pode vir pela URL (demanda.html?projeto=ID), por exemplo ao clicar em um projeto do Menu
    const idUrl = new URLSearchParams(window.location.search).get("projeto");
    await carregarProjetos(idUrl === null ? null : Number(idUrl));
  } catch (erro) {
    falhou(erro);
    $("demands-list").innerHTML = '<p class="empty">Não foi possível carregar os dados.</p>';
    return;
  }
  render();
})();
