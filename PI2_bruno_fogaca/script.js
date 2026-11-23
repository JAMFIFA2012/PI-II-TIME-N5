// Autor único: Bruno Fogaça dos Santos
// Este script controla os dados em memória e as ações da interface de projetos, demandas e tarefas.
// Estado atual: projetos cadastrados e identificadores dos itens selecionados.
const state = {
  projects: [],
  projectId: null, selectedTaskId: null, selectedDemandId: null
};
// Funções auxiliares para localizar elementos, obter dados e formatar textos exibidos.
const $ = id => document.getElementById(id);
const currentProject = () => state.projects.find(p => p.id === state.projectId);
const allTasks = () => (currentProject()?.demands ?? []).flatMap(d => d.tasks.map(t => Object.assign(t, { demandId: d.id, demandName: d.name })));
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g,"-");
const pill = (value, prefix) => `<span class="pill ${prefix}-${slug(value)}">${esc(value)}</span>`;
// Exibe uma mensagem temporária na interface.
function toast(message) {
  $("toast").textContent = message; $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2200);
}
// Atualiza as listas e os títulos conforme o projeto selecionado.
function render() {
  const project = currentProject();
  $("project-list").innerHTML = state.projects.map(p => `
    <button class="project-item ${p.id===state.projectId?'active':''}" data-project="${p.id}">
      <span>${esc(p.name)}</span><span aria-hidden="true">✎</span>
    </button>`).join("");
  $("project-title").textContent = project?.name ?? "Nenhum projeto";
  $("project-description").textContent = project?.description ?? "Crie um projeto para começar.";
  $("edit-project").disabled = !project;
  if (!project) {
    $("demands-list").innerHTML = '<p class="empty">Crie um projeto para adicionar demandas.</p>';
    $("tasks-list").innerHTML = '<p class="empty">Nenhuma tarefa cadastrada.</p>';
    renderDetails();
    return;
  }

  $("demands-list").innerHTML = project.demands.length ? project.demands.map(d => `
    <article class="demand-card ${d.id===state.selectedDemandId?'selected':''}" data-demand="${d.id}">
      <div class="demand-title-row"><div class="card-title">${esc(d.name)}</div><button class="icon-button demand-menu" data-demand-menu="${d.id}" title="Excluir demanda">•••</button></div>
      <div class="meta">Prazo: <strong>${esc(d.deadline)}</strong></div>
      <div class="meta">Responsável: <strong>${esc(d.responsible)}</strong></div>
      <div class="meta">Prioridade: ${pill(d.priority,'priority')}</div>
    </article>`).join("") : `<p class="empty">Nenhuma demanda cadastrada.</p>`;
  $("tasks-list").innerHTML = project.demands.length ? project.demands.map(d => `
    <div class="demand-group">
      <div class="group-title">${esc(d.name)}</div>
      ${d.tasks.map(t => `<article class="task-card ${t.id===state.selectedTaskId?'selected':''}" data-task="${t.id}">
        <div class="task-top"><div class="card-title">${esc(t.name)}</div>${pill(t.status,'status')}<button class="icon-button task-menu" data-task-menu="${t.id}" title="Opções da tarefa">•••</button></div>
        <div class="meta-row"><div class="meta">Prazo: <strong>${esc(t.deadline)}</strong></div><div class="meta">Responsável: <strong>${esc(t.responsible)}</strong></div></div>
      </article>`).join("")}
    </div>`).join("") : `<p class="empty">Adicione uma demanda para organizar as tarefas.</p>`;
  renderDetails();
}
// Mostra os detalhes da tarefa selecionada e permite alterar seu status ou editar.
function renderDetails() {
  const task = allTasks().find(t => t.id === state.selectedTaskId);
  if (!task) {
    $("detail-title").textContent = "Detalhes";
    $("detail-content").innerHTML = `<p class="empty">Selecione uma tarefa para ver os detalhes.</p>`;
    return;
  }
  $("detail-title").textContent = task.name;
  $("detail-content").innerHTML = `
    <div class="detail-row"><label for="task-status">Status</label><select id="task-status" class="status-select">
      ${["Não iniciada","Pendente","Em andamento","Concluída"].map(status => `<option value="${status}" ${task.status===status?'selected':''}>${status}</option>`).join("")}
    </select></div>
    <div class="detail-row"><span>Prioridade</span>${pill(task.priority,'priority')}</div>
    <div class="detail-row"><span>Prazo</span><span class="value">${esc(task.deadline)}</span></div>
    <div class="detail-row"><span>Responsável</span><span class="value">${esc(task.responsible)}</span></div>
    <div class="description"><h3>Descrição</h3><p>${esc(task.description || "Sem descrição.")}</p>
      <button class="project-create" id="edit-task-details">Editar tarefa</button></div>`;
  $("task-status").addEventListener("change", event => {
    const current = allTasks().find(item => item.id === task.id);
    if (!current) return;
    current.status = event.target.value;
    render();
    toast("Status atualizado.");
  });
  $("edit-task-details").addEventListener("click", () => editTask(task.id));
}
// Utiliza caixas de diálogo simples para solicitar informações ao usuário.
function ask(label, value="") { return prompt(label, value); }
// Cria um projeto e o seleciona para exibição.
function addProject() {
  const name = ask("Nome do novo projeto:");
  if (!name?.trim()) return;
  const p = {id:Date.now(), name:name.trim(), description:ask("Descrição do projeto:") || "", demands:[]};
  state.projects.push(p); state.projectId=p.id; state.selectedTaskId=null; state.selectedDemandId=null; render();
}
// Abre o formulário de edição do projeto, com ações de salvar ou excluir.
function editProject() {
  const p = currentProject();
  if (!p) return;
  const overlay = document.createElement("div");
  overlay.className = "edit-project-overlay";
  overlay.innerHTML = `
    <div class="edit-project-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-project-heading">
      <h2 id="edit-project-heading">Editar projeto</h2>
      <label for="edit-project-name">Nome do projeto</label>
      <input id="edit-project-name" type="text" maxlength="120">
      <label for="edit-project-description">Descrição</label>
      <textarea id="edit-project-description" rows="3"></textarea>
      <div class="edit-project-actions">
        <button type="button" class="delete-project-action">Excluir projeto</button>
        <button type="button" class="cancel-project-action">Cancelar</button>
        <button type="button" class="save-project-action">Salvar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const nameInput = overlay.querySelector("#edit-project-name");
  const descriptionInput = overlay.querySelector("#edit-project-description");
  nameInput.value = p.name;
  descriptionInput.value = p.description;
  nameInput.focus();
  const close = () => overlay.remove();
  overlay.querySelector(".cancel-project-action").addEventListener("click", close);
  overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
  overlay.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  overlay.querySelector(".save-project-action").addEventListener("click", () => {
    if (!nameInput.value.trim()) { alert("Informe o nome do projeto."); nameInput.focus(); return; }
    p.name = nameInput.value.trim();
    p.description = descriptionInput.value;
    close();
    render();
  });
  overlay.querySelector(".delete-project-action").addEventListener("click", () => {
    if (!confirm(`Excluir o projeto "${p.name}" e todas as demandas e tarefas?`)) return;
    state.projects = state.projects.filter(project => project.id !== p.id);
    const next = state.projects[0];
    state.projectId = next?.id ?? null;
    state.selectedDemandId = next?.demands?.[0]?.id ?? null;
    state.selectedTaskId = next?.demands?.[0]?.tasks?.[0]?.id ?? null;
    close();
    render();
  });
}
// Adiciona uma demanda ao projeto atualmente selecionado.
function addDemand() {
  if (!currentProject()) { toast("Crie um projeto primeiro."); return; }
  const name=ask("Nome da demanda:");
  if (!name?.trim()) return;
  const p=currentProject(), id=Date.now();
  p.demands.push({id,name:name.trim(),deadline:ask("Prazo (DD/MM/AAAA):")||"Não definido",responsible:ask("Responsável:")||"-",priority:ask("Prioridade (Alta, Média ou Baixa):","Média")||"Média",tasks:[]});
  state.selectedDemandId=id; state.selectedTaskId=null; render();
}
// Cria uma tarefa vinculada a uma demanda do projeto atual.
function addTask() {
  if (!currentProject()) { toast("Crie um projeto primeiro."); return; }
  const p=currentProject();
  if (!p.demands.length) { toast("Cadastre uma demanda primeiro."); return; }
  const options=p.demands.map((d,i)=>`${i+1}. ${d.name}`).join("\n");
  const chosen=Number(ask(`Em qual demanda? Digite o número:\n${options}`,"1"));
  const demand=p.demands[chosen-1]; if (!demand) return;
  const name=ask("Nome da tarefa:");
  if (!name?.trim()) return;
  const id=Date.now();
  demand.tasks.push({id,name:name.trim(),status:"Não iniciada",priority:"Média",deadline:ask("Prazo (DD/MM/AAAA):")||"Não definido",responsible:ask("Responsável:")||"-",description:ask("Descrição:")||""});
  state.selectedDemandId=demand.id; state.selectedTaskId=id; render();
}
// Permite alterar os dados de uma tarefa existente.
function editTask(id) {
  const task=allTasks().find(t=>t.id===id); if (!task) return;
  const name=ask("Nome da tarefa:",task.name); if (name?.trim()) task.name=name.trim();
  const status=ask("Status (Concluída, Em andamento, Pendente, Não iniciada):",task.status); if(status) task.status=status;
  const priority=ask("Prioridade (Alta, Média ou Baixa):",task.priority); if(priority) task.priority=priority;
  const deadline=ask("Prazo:",task.deadline); if(deadline!==null) task.deadline=deadline;
  const responsible=ask("Responsável:",task.responsible); if(responsible!==null) task.responsible=responsible;
  const description=ask("Descrição:",task.description); if(description!==null) task.description=description;
  render();
}
// Eventos dos botões e listas: conectam as ações do usuário às funções do sistema.
$("new-project").addEventListener("click",addProject);
$("edit-project").addEventListener("click",editProject);
$("new-demand").addEventListener("click",addDemand);
$("new-task").addEventListener("click",addTask);
$("close-details").addEventListener("click",()=>{state.selectedTaskId=null;renderDetails();});
$("project-list").addEventListener("click",e=>{
  const btn=e.target.closest("[data-project]"); if(!btn)return;
  state.projectId=Number(btn.dataset.project); state.selectedDemandId=currentProject().demands[0]?.id ?? null;
  state.selectedTaskId=currentProject().demands[0]?.tasks[0]?.id ?? null; render();
});
$("demands-list").addEventListener("click",e=>{
  const menu=e.target.closest("[data-demand-menu]");
  if(menu) {
    e.stopPropagation();
    const id=Number(menu.dataset.demandMenu);
    const demand=currentProject().demands.find(d=>d.id===id);
    if(demand && confirm(`Excluir "${demand.name}" e todas as tarefas vinculadas?`)) {
      currentProject().demands=currentProject().demands.filter(d=>d.id!==id);
      state.selectedDemandId=currentProject().demands[0]?.id ?? null;
      state.selectedTaskId=currentProject().demands[0]?.tasks[0]?.id ?? null;
      render(); toast("Demanda excluída.");
    }
    return;
  }
  const card=e.target.closest("[data-demand]"); if(!card)return;
  state.selectedDemandId=Number(card.dataset.demand);
  state.selectedTaskId=currentProject().demands.find(d=>d.id===state.selectedDemandId)?.tasks[0]?.id ?? null; render();
});
$("tasks-list").addEventListener("click",e=>{
  const menu=e.target.closest("[data-task-menu]");
  if(menu) { e.stopPropagation(); const id=Number(menu.dataset.taskMenu);
    const action=ask("Digite: 1 para editar, 2 para excluir","1");
    if(action==="1") editTask(id);
    else if(action==="2" && confirm("Excluir esta tarefa permanentemente?")) {
      currentProject().demands.forEach(d=>d.tasks=d.tasks.filter(t=>t.id!==id));
      if(state.selectedTaskId===id) state.selectedTaskId=null;
      render(); toast("Tarefa excluída.");
    }
    return;
  }
  const card=e.target.closest("[data-task]"); if(!card)return;
  const task=allTasks().find(t=>t.id===Number(card.dataset.task)); state.selectedTaskId=task.id; state.selectedDemandId=task.demandId; render();
});
render();
