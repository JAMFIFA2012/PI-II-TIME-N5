// Autor: Alisson Gabriel Sanita

// Configurações
const PORTA = 3000 // Porta que o servidor estiver rodando
const API_BASE_URL = `http://localhost:${PORTA}`; // Endereço base de todas as requisições


// Envia o email e a senha para fazer login
async function loginAPI(email, senha) {
  const resposta = await fetch(`${API_BASE_URL}/login`, {
    method : "POST",
    headers : {
      "Content-Type" : "application/json" // Avisa que o corpo é JSON
    },
    body: JSON.stringify({email, senha}) // Converte o objeto para texto JSON
  });
  return await tratarRespostaAPI(resposta);
}


// Encerra a sessão do usuário
async function logoutAPI() {
  const resposta = await fetch(`${API_BASE_URL}/logout`, {
    method : "POST"
  });
  return await tratarRespostaAPI(resposta);
}


// Lista os usuários, podendo filtrar pelo nome do grupo
async function listarUsuariosAPI(grupo = "") {
    let url = `${API_BASE_URL}/usuarios`;

    // Só adiciona o filtro na URL se o grupo foi informado
    if(grupo) {
        url += `?grupo=${encodeURIComponent(grupo)}`; // encodeURIComponent evita problemas com espaços e caracteres especiais
    }

    const resposta = await fetch(url);
    console.log(resposta); // Mostra a resposta no console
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


// Marca uma tarefa como concluída ou não concluída (true ou false)
async function atualizarStatusTarefaAPI(idDemanda, idTarefa, concluida) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${idDemanda}/tarefas/${idTarefa}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({concluida})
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


// Busca os dados do usuário logado
async function buscarSessaoAPI() {
    const resposta = await fetch(`${API_BASE_URL}/sessao`);
    return await tratarRespostaAPI(resposta);
}


// Busca os números do dashboard (totais por status, prioridade e tipo, críticas e próximas do prazo)
async function buscarDashboardAPI() {
    const resposta = await fetch(`${API_BASE_URL}/dashboard`);
    return await tratarRespostaAPI(resposta);
}


// Lista os projetos que o usuário pode ver
async function listarProjetosAPI() {
    const resposta = await fetch(`${API_BASE_URL}/projetos`);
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


// Cadastra um projeto ("dados" é para ser um objeto)
async function cadastrarProjetoAPI(dados) {
    const resposta = await fetch(`${API_BASE_URL}/projetos`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Registra um usuário em um projeto
async function registrarMembroProjetoAPI(idProjeto, idUsuario) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}/membros`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({usuario: idUsuario})
    });
    return await tratarRespostaAPI(resposta);
}


// Cadastra uma tarefa em uma demanda ("dados" é para ser um objeto {titulo, descCurta, tipo, prioridade, prazo})
async function cadastrarTarefaAPI(idDemanda, dados) {
    const resposta = await fetch(`${API_BASE_URL}/demandas/${idDemanda}/tarefas`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Edita um projeto ("dados" é para ser um objeto {nome, descricao})
async function editarProjetoAPI(idProjeto, dados) {
    const resposta = await fetch(`${API_BASE_URL}/projetos/${idProjeto}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}


// Trata a resposta de todas as requisições: devolve os dados ou lança um erro com a mensagem do servidor
async function tratarRespostaAPI(resposta) {
    const dados = await resposta.json(); // Converte a resposta JSON em objeto
    // Se o status não for de sucesso, lança erro com a mensagem enviada pelo servidor
    if(!resposta.ok) {
        const mensagem = dados.mensagem || "Erro na requisição"; // Mensagem padrão se o servidor não enviar nenhuma
        throw new Error(mensagem)
    }
    return dados;
}
