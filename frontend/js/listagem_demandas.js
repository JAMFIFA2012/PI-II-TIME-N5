// Autor: Alisson Gabriel Sanita

// Elementos da página
// Lista de demandas, mensagem de status e contador
const lista = document.querySelector("#listagem-lista");
const mensagem = document.querySelector("#listagem-mensagem");
const contador = document.querySelector("#listagem-contador");

// Janela sobreposta com o iframe dos detalhes da demanda
const overlay = document.querySelector("#overlay-detalhes");
const overlay_iframe = document.querySelector("#overlay-iframe-detalhes");

// Nomes de cada código do banco de dados
const nomes_tipo = {1: "Tarefa", 2: "Defeito", 3: "Melhoria", 4: "Documentação"};
const nomes_prioridade = {1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa"};
const nomes_status = {1: "Aberta", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada"};

// Campos dos filtros
const campos_filtro = {
    status: document.querySelector("#filtro-status"),
    prioridade: document.querySelector("#filtro-prioridade"),
    tipo: document.querySelector("#filtro-tipo"),
    responsavel: document.querySelector("#filtro-responsavel"),
    projeto: document.querySelector("#filtro-projeto"),
    busca: document.querySelector("#filtro-busca"),
    ordenar: document.querySelector("#filtro-ordenar"),
    direcao: document.querySelector("#filtro-direcao")
};

// Formulário dos filtros e botão de limpar
const filtros_form = document.querySelector("#listagem-filtros");
const filtros_limpar = document.querySelector("#filtros-limpar");

// Consts para formatar data
const formato_data = new Intl.DateTimeFormat("pt-BR");
const formato_data_hora = new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeStyle: "short"});

// Controle das requisições
let ultima_requisicao = 0; // Número da última requisição feita
let temporizador_busca = null; // Temporizador da busca por texto


// Cria um span com a classe e o texto informados
function criarSpan(classe, texto) {
    const span = document.createElement("span");
    span.className = classe;
    span.textContent = texto;
    return span;
}


// Cria o card (item da lista) de uma demanda
function criarCard(demanda) {
    const li = document.createElement("li");

    // O card inteiro é um botão. Pode ser clicado ou acessado pelo teclado
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "listagem-card";
    botao.dataset.id = demanda.id; // Guarda o id da demanda no elemento

    // Etiquetas de status, prioridade e tipo
    const badges = criarSpan("listagem-card-badges", "");
    badges.append(
        criarSpan(`listagem-badge listagem-status-${demanda.status}`, nomes_status[demanda.status]),
        criarSpan(`listagem-badge listagem-prioridade-${demanda.prioridade}`, nomes_prioridade[demanda.prioridade]),
        criarSpan("listagem-badge listagem-tipo", nomes_tipo[demanda.tipo])
    );

    // Prazo da demanda
    const prazo = criarSpan("listagem-card-prazo", "Prazo: Sem prazo");
    if (demanda.prazo) {
        prazo.textContent = `Prazo: ${formato_data.format(new Date(demanda.prazo))}`;

        // Marca como atrasada se o prazo já passou se a demanda não está concluída nem cancelada
        const encerrada = demanda.status === 4 || demanda.status === 5;
        if (!encerrada && new Date(demanda.prazo) < new Date()) {
            prazo.classList.add("listagem-card-prazo-atrasado");
            prazo.textContent += " (atrasada)";
        }
    }

    // Barra de progresso: porcentagem de tarefas concluídas (0 se não houver tarefas)
    const progresso = document.createElement("progress");
    progresso.className = "listagem-card-progresso";
    progresso.max = 100;
    progresso.value = demanda.totalTarefas ? Math.round((demanda.tarefasConcluidas / demanda.totalTarefas) * 100) : 0;

    // Título e projeto
    botao.append(
        criarSpan("listagem-card-titulo", demanda.titulo),
        criarSpan("listagem-card-projeto", demanda.projeto)
    );
        // Descrição curta (só aparece se existir), limitada em 100 caracteres
        if (demanda.descCurta) {
            const descricao = demanda.descCurta.length > 100 ? demanda.descCurta.slice(0, 100) + "..." : demanda.descCurta;
            botao.append(criarSpan("listagem-card-desc", descricao));
        }
    // Responsável, etiquetas, prazo, datas, progresso e quantidade de tarefas
    botao.append(
        criarSpan("listagem-card-responsavel", `Responsável: ${demanda.responsavel ?? "Sem responsável"}`),
        badges,
        prazo,
        criarSpan("listagem-card-criacao", `Criada em: ${formato_data_hora.format(new Date(demanda.dataCriacao))}`),
        criarSpan("listagem-card-atualizacao", `Atualizada em: ${formato_data_hora.format(new Date(demanda.dataAtualizacao))}`),
        progresso,
        criarSpan("listagem-card-tarefas", `${demanda.tarefasConcluidas}/${demanda.totalTarefas} tarefas`)
    );
    li.append(botao);
    return li;
}


// Busca as demandas na API com os filtros atuais e mostra na lista
async function carregarDemandas() {
    const requisicao = ++ultima_requisicao; // Número desta requisição

    // Lê o valor atual de cada campo de filtro
    const filtros = {};
    for (const campo in campos_filtro) {
        filtros[campo] = campos_filtro[campo].value;
    }

    try {
        const demandas = await listarDemandasAPI(filtros);
        // Se outra requisição mais nova foi feita enquanto esta carregava, ignora esta resposta
        if (requisicao !== ultima_requisicao) return;
        lista.replaceChildren(...demandas.map(criarCard)); // Troca a lista pelos novos cards
        contador.textContent = demandas.length ? demandas.length : "";
        mensagem.textContent = demandas.length ? "" : "Nenhuma demanda encontrada.";
        mensagem.classList.remove("mensagem-erro");
    } catch (erro) {
        if (requisicao !== ultima_requisicao) return;
        // Em caso de erro, esvazia a lista e mostra a mensagem de erro
        lista.replaceChildren();
        contador.textContent = "";
        mensagem.textContent = erro.message;
        mensagem.classList.add("mensagem-erro");
    }
}


// Fecha o overlay dos detalhes (chamada também pelo detalhes_demanda.js)
function fecharDetalhes() {
    if (overlay.hidden) return; // Se já está fechado, não faz nada
    overlay.hidden = true;
    overlay_iframe.src = "about:blank"; // Esvazia o iframe
    document.body.classList.remove("sem-rolagem"); // Libera a rolagem da página
    carregarDemandas(); // Atualiza a lista
}


// Adiciona option em select
function adicionarOpcao(select, valor, texto) {
    const opcao = document.createElement("option");
    opcao.value = valor;
    opcao.textContent = texto;
    select.append(opcao);
}


// Preenche as opções dos selects de filtro
async function carregarOpcoesFiltros() {
    // Status, prioridade e tipo usam os nomes definidos
    for (const valor in nomes_status) {
        adicionarOpcao(campos_filtro.status, valor, nomes_status[valor]);
    }
    for (const valor in nomes_prioridade) {
        adicionarOpcao(campos_filtro.prioridade, valor, nomes_prioridade[valor]);
    }
    for (const valor in nomes_tipo) {
        adicionarOpcao(campos_filtro.tipo, valor, nomes_tipo[valor]);
    }

    try {
        // Responsáveis e projetos vêm da API (somente os das demandas que o usuário pode ver)
        const opcoes = await listarFiltrosDemandasAPI();
        adicionarOpcao(campos_filtro.responsavel, "sem", "Sem responsável");
        for (const responsavel of opcoes.responsaveis) {
            adicionarOpcao(campos_filtro.responsavel, responsavel.id, responsavel.nome);
        }
        for (const projeto of opcoes.projetos) {
            adicionarOpcao(campos_filtro.projeto, projeto.id, projeto.nome);
        }
    } catch (erro) {
        console.error("Erro ao carregar os filtros:", erro.message);
    }
}


// Quando qualquer filtro muda, recarrega a lista
filtros_form.addEventListener("change", (event) => {
    if (event.target === campos_filtro.busca) return;
    carregarDemandas();
});

// Busca por texto espera 300ms depois do ultimo caractere digitado
campos_filtro.busca.addEventListener("input", () => {
    clearTimeout(temporizador_busca);
    temporizador_busca = setTimeout(carregarDemandas, 300);
});

// Impede o envio do formulário
filtros_form.addEventListener("submit", (event) => {
    event.preventDefault();
});

// Botão de limpar volta os filtros ao padrão e recarrega a lista
filtros_limpar.addEventListener("click", () => {
    filtros_form.reset();
    carregarDemandas();
});

// Clique em um card abre o overlay com os detalhes da demanda
lista.addEventListener("click", (event) => {
    const card = event.target.closest(".listagem-card"); // Sobe até o card clicado
    if (card) {
        overlay_iframe.src = `detalhes_demanda.html?id=${card.dataset.id}`;
        overlay.hidden = false;
        document.body.classList.add("sem-rolagem"); // Trava a rolagem da página por trás do overlay
    }
});

// Tecla Esc fecha o overlay
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") fecharDetalhes();
});


// Ao abrir a página, carrega as opções dos filtros e a lista de demandas
carregarOpcoesFiltros();
carregarDemandas();
