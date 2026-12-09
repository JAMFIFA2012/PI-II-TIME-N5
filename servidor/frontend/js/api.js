// Autor: Alisson Gabriel Sanita

// Configurações
const PORTA = 3000 // Porta que o servidor estiver rodando
const API_BASE_URL = `http://localhost:${PORTA}`; // Endereço base de todas as requisições


// Lista os usuários, podendo filtrar pelo nome do grupo
async function listarUsuariosAPI(grupo = "") {
    let url = `${API_BASE_URL}/usuarios`;

    // Só adiciona o filtro na URL se o grupo foi informado
    if(grupo) {
        url += `?grupo=${encodeURIComponent(grupo)}`; // encodeURIComponent evita problemas com espaços e caracteres especiais
    }

    const resposta = await fetch(url);
    return await tratarRespostaAPI(resposta);
}


// Busca um usuário pelo id
async function buscarUsuarioAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/usuarios/${id}`);
    return await tratarRespostaAPI(resposta);
}


// Lista as demandas aplicando os filtros, a busca e a ordenação
async function listarDemandasAPI(filtros) {
    const url = `${API_BASE_URL}/demandas?status=${filtros.status}&prioridade=${filtros.prioridade}&tipo=${filtros.tipo}&projeto=${filtros.projeto}&responsavel=${filtros.responsavel}&busca=${encodeURIComponent(filtros.busca)}&ordenar=${filtros.ordenar}&direcao=${filtros.direcao}`;
    const resposta = await fetch(url);
    return await tratarRespostaAPI(resposta);
}


// Busca as opções dos filtros (projetos e responsáveis)
async function listarFiltrosDemandasAPI() {
    const resposta = await fetch(`${API_BASE_URL}/demandas/filtros`);
    return await tratarRespostaAPI(resposta);
}


// Busca os detalhes de uma demanda, com as tarefas
async function buscarDemandaAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}`);
    return await tratarRespostaAPI(resposta);
}


// Lista os comentários de uma demanda
async function listarComentariosDemandaAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}/comentarios`);
    return await tratarRespostaAPI(resposta);
}


// Registra um comentário em uma demanda
async function registrarComentarioAPI(id, conteudo) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}/comentarios`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({conteudo})
    });
    return await tratarRespostaAPI(resposta);
}


// Cadastra uma tarefa em uma demanda
async function cadastrarTarefaAPI(idDemanda, titulo) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${idDemanda}/tarefas`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({titulo})
    });
    return await tratarRespostaAPI(resposta);
}


// Atualiza o status da tarefa (1 a 5) no servidor.
async function atualizarStatusTarefaAPI(idDemanda, idTarefa, status) {
    // Compatibilidade com a tela de detalhes: boolean true/false significa concluída/em andamento.
    const statusNumerico = typeof status === "boolean" ? (status ? 4 : 2) : Number(status);
    const resposta = await fetch(`${API_BASE_URL}/demandas/${idDemanda}/tarefas/${idTarefa}/status`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({status: statusNumerico})
    });
    return await tratarRespostaAPI(resposta);
}

// Exclui uma tarefa de uma demanda.
async function excluirTarefaAPI(idDemanda, idTarefa) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${idDemanda}/tarefas/${idTarefa}`, {
        method: "DELETE"
    });
    return await tratarRespostaAPI(resposta);
}


// Inicia a demanda (Aberta -> Em andamento)
async function iniciarDemandaAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}/iniciar`, {
        method: "POST"
    });
    return await tratarRespostaAPI(resposta);
}


// Entrega a demanda (Em andamento -> Em revisão)
async function entregarDemandaAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}/entregar`, {
        method: "POST"
    });
    return await tratarRespostaAPI(resposta);
}


// Busca a descrição (Markdown e HTML) de uma demanda ou, se informar o idTarefa, de uma tarefa
async function buscarDescricaoAPI(idDemanda, idTarefa = null) {
    let url = `${API_BASE_URL}/demandas/${idDemanda}`;

    // Se foi informada uma tarefa, a URL passa a apontar para ela
    if (idTarefa !== null) {
        url += `/tarefas/${idTarefa}`;
    }

    const resposta = await fetch(`${url}/descricao`);
    return await tratarRespostaAPI(resposta);
}


// Salva a descrição em Markdown de uma demanda ou, se informar o idTarefa, de uma tarefa
async function salvarDescricaoAPI(idDemanda, idTarefa, markdown) {
    let url = `${API_BASE_URL}/demandas/${idDemanda}`;

    if (idTarefa !== null) {
        url += `/tarefas/${idTarefa}`;
    }

    const resposta = await fetch(`${url}/descricao`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({markdown})
    });
    return await tratarRespostaAPI(resposta);
}


// Busca os números do dashboard (totais por status, prioridade e tipo, críticas e próximas do prazo)
async function buscarDashboardAPI() {
    const resposta = await fetch(`${API_BASE_URL}/dashboard`);
    return await tratarRespostaAPI(resposta);
}


// Exclui um projeto (somente administradores).
async function excluirProjetoAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${id}`, {
        method: "DELETE"
    });
    return await tratarRespostaAPI(resposta);
}


// Lista os projetos que o usuário pode ver
async function listarProjetosAPI() {
    const resposta = await fetch(`${API_BASE_URL}/projetos`);
    return await tratarRespostaAPI(resposta);
}


// Cria um projeto (somente administradores)
async function cadastrarProjetoAPI(dados) {
    const resposta = await fetch(`${API_BASE_URL}/projetos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Atualiza nome e descrição de um projeto (somente administradores)
async function editarProjetoAPI(id, dados) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Lista os usuários que participam de um projeto
async function listarMembrosProjetoAPI(idProjeto) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}/membros`);
    return await tratarRespostaAPI(resposta);
}


// Cadastra uma demanda ("dados" é para ser um objeto {projeto, titulo, descCurta, tipo, prioridade, responsavel, prazo})
async function cadastrarDemandaAPI(dados) {
    const resposta = await fetch(`${API_BASE_URL}/demandas`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Edita uma demanda ("dados" é para ser um objeto {projeto, titulo, descCurta, tipo, prioridade, responsavel, prazo})
async function editarDemandaAPI(id, dados) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Lista o histórico de alterações (idDemanda faz trazer só o histórico dela)
async function listarHistoricoAPI(idDemanda = "") {
    let url = `${API_BASE_URL}/historico`;

    // Compara com "" porque o código 0 é válido e é considerado como falso
    if (idDemanda !== "") {
        url += `?demanda=${idDemanda}`;
    }

    const resposta = await fetch(url);
    return await tratarRespostaAPI(resposta);
}


// Lista todos os comentários de todas as demandas
async function listarComentariosAPI() {
    const resposta = await fetch(`${API_BASE_URL}/comentarios`);
    return await tratarRespostaAPI(resposta);
}


// Trata a resposta de todas as requisições: devolve os dados ou lança um erro com a mensagem do servidor
async function tratarRespostaAPI(resposta) {
    const texto = await resposta.text();
    let dados = {};

    // Algumas falhas do Express podem devolver HTML em vez de JSON.
    // Nesse caso, apresenta uma mensagem compreensível em vez de um erro de parse.
    if (texto) {
        try {
            dados = JSON.parse(texto);
        } catch {
            throw new Error(resposta.ok
                ? "O servidor retornou uma resposta inválida."
                : `O servidor respondeu com erro (HTTP ${resposta.status}). Consulte o terminal do Node.js.`);
        }
    }

    if (!resposta.ok) {
        throw new Error(dados.mensagem || "Erro na requisição.");
    }
    return dados;
}


// Lista as pessoas de um projeto com o cargo de cada uma ({id, nome, email, cargo})
async function listarEquipeProjetoAPI(idProjeto) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}/equipe`);
    return await tratarRespostaAPI(resposta);
}


// Coloca uma pessoa no projeto já com o cargo dela
async function adicionarMembroProjetoAPI(idProjeto, idUsuario, cargo) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}/membros`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({idUsuario, cargo})
    });
    return await tratarRespostaAPI(resposta);
}


// Altera o cargo de uma pessoa em um projeto
async function atualizarCargoMembroAPI(idProjeto, idUsuario, cargo) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}/membros/${idUsuario}/cargo`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({cargo})
    });
    return await tratarRespostaAPI(resposta);
}
