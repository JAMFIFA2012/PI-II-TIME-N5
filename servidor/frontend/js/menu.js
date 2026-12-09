// Autor: Kaique Marques Soares

// Tela "Workplace" (Menu): lista os projetos e as demandas que o usuário logado pode ver.
// Os dados vêm do servidor (banco Oracle) pelas funções do api.js: listarProjetosAPI e listarDemandasAPI.
// Usa também o sessao.js para conferir o login (exigirSessao) e sair do sistema (sairDoSistema).
document.addEventListener("DOMContentLoaded", async function () {

    // PARTE 1 - VERIFICAR SE O USUÁRIO ESTÁ LOGADO

    // Pergunta ao servidor quem está logado. Sem sessão, o sessao.js leva para o login
    let usuarioLogado;

    try {
        usuarioLogado = await exigirSessao();
    } catch (erro) {
        console.error("Não foi possível conectar ao servidor:", erro.message);
    }

    if (!usuarioLogado) return;

    // PARTE 2 - IDENTIFICAR OS ELEMENTOS

    const buscar = document.getElementById("buscar");
    const listaProjetos = document.getElementById("listaProjetos");

    if (!buscar || !listaProjetos) {
        console.error("Elementos do Workplace não encontrados.");
        return;
    }

    // Nomes de cada código do banco de dados
    const nomesPrioridade = { 1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa" };
    const nomesStatus = { 1: "Aberta", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada" };

    // Formata datas no padrão brasileiro
    const formatoData = new Intl.DateTimeFormat("pt-BR");

    // PARTE 3 - ATALHOS NO MENU LATERAL

    // Acrescenta no menu da esquerda os links para o dashboard e para sair
    const menuLateral = document.querySelector(".menu");

    if (menuLateral) {

        const linkDashboard = document.createElement("a");
        linkDashboard.href = "dashboard.html";
        linkDashboard.textContent = "Dashboard";

        const linkSair = document.createElement("a");
        linkSair.href = "#";
        linkSair.textContent = "Sair (" + usuarioLogado.nome + ")";

        linkSair.addEventListener("click", function (evento) {
            evento.preventDefault();
            sairDoSistema();
        });

        menuLateral.append(linkDashboard, linkSair);
    }

    // PARTE 4 - CRIAR ÁREA DE DEMANDAS

    const areaDemandas = document.createElement("div");

    areaDemandas.innerHTML = `
        <div class="titulo">
            <h2>Demandas cadastradas</h2>
            <p>Gerencie as demandas da sua equipe.</p>
        </div>

        <section class="projetos" id="listaDemandasMenu"></section>
    `;

    listaProjetos.insertAdjacentElement("afterend", areaDemandas);

    const listaDemandas = document.getElementById("listaDemandasMenu");

    // Cria um parágrafo de aviso dentro de uma lista (usado para "carregando", "vazio" e erros)
    function mostrarAviso(lista, texto) {

        const aviso = document.createElement("p");
        aviso.textContent = texto;

        lista.replaceChildren(aviso);
    }

    // PARTE 5 - MOSTRAR PROJETOS (DO SERVIDOR)

    async function mostrarProjetos() {

        mostrarAviso(listaProjetos, "Carregando projetos...");

        try {

            // Projetos que o usuário pode ver (o servidor aplica a regra de permissão do grupo)
            const projetos = await listarProjetosAPI();

            if (projetos.length === 0) {
                mostrarAviso(listaProjetos, "Nenhum projeto cadastrado.");
                return;
            }

            // Busca as demandas de cada projeto para calcular a porcentagem concluída
            const demandasPorProjeto = await Promise.all(projetos.map(function (projeto) {

                return listarDemandasAPI({
                    status: "", prioridade: "", tipo: "", projeto: projeto.id,
                    responsavel: "", busca: "", ordenar: "prazo", direcao: "asc"
                });

            }));

            const cards = projetos.map(function (projeto, indice) {

                // As demandas canceladas (status 5) não entram na conta do progresso
                const demandas = demandasPorProjeto[indice].filter(function (d) {
                    return d.status !== 5;
                });

                const concluidas = demandas.filter(function (d) {
                    return d.status === 4;
                }).length;

                const porcentagem = demandas.length
                    ? Math.round((concluidas / demandas.length) * 100)
                    : 0;

                const card = document.createElement("div");
                card.className = "card";
                card.style.cursor = "pointer";
                card.title = "Abrir o painel deste projeto";

                const titulo = document.createElement("h3");
                titulo.textContent = projeto.nome;

                const descricao = document.createElement("p");
                descricao.textContent = projeto.descricao || "Sem descrição cadastrada.";

                const progresso = document.createElement("b");
                progresso.textContent =
                    porcentagem + "% (" + concluidas + " de " + demandas.length + " demandas concluídas)";

                card.append(titulo, descricao, progresso);

                // Clicar no projeto abre o painel de demandas já nesse projeto
                card.addEventListener("click", function () {
                    window.location.href = "demanda.html?projeto=" + encodeURIComponent(projeto.id);
                });

                return card;
            });

            listaProjetos.replaceChildren(...cards);

        } catch (erro) {

            if (tratarErroSessao(erro)) return;

            mostrarAviso(listaProjetos, erro.message);
        }
    }

    // PARTE 6 - MOSTRAR DEMANDAS NO WORKPLACE (DO SERVIDOR)

    async function mostrarDemandas() {

        mostrarAviso(listaDemandas, "Carregando demandas...");

        try {

            // Demandas que o usuário pode ver, ordenadas pelo prazo
            const demandas = await listarDemandasAPI({
                status: "", prioridade: "", tipo: "", projeto: "",
                responsavel: "", busca: "", ordenar: "prazo", direcao: "asc"
            });

            if (demandas.length === 0) {
                mostrarAviso(listaDemandas, "Nenhuma demanda cadastrada.");
                return;
            }

            const cards = demandas.map(function (demanda) {

                const card = document.createElement("div");
                card.className = "card";

                const titulo = document.createElement("h3");
                titulo.textContent = demanda.titulo;

                const descricao = document.createElement("p");
                descricao.textContent =
                    demanda.descCurta || "Sem descrição cadastrada.";

                const projeto = document.createElement("p");
                projeto.textContent = "Projeto: " + demanda.projeto;

                const prazo = document.createElement("p");
                prazo.textContent = "Prazo: " + (
                    demanda.prazo ? formatoData.format(new Date(demanda.prazo)) : "Não definido"
                );

                const responsavel = document.createElement("p");
                responsavel.textContent =
                    "Responsável: " + (demanda.responsavel || "-");

                const status = document.createElement("p");
                status.textContent = "Status: " + nomesStatus[demanda.status];

                const prioridade = document.createElement("b");
                prioridade.textContent =
                    "Prioridade: " + nomesPrioridade[demanda.prioridade];

                const botao = document.createElement("button");

                botao.textContent = "Administrar demanda";

                botao.style.background = "#3979d8";
                botao.style.color = "white";
                botao.style.border = "none";
                botao.style.padding = "10px";
                botao.style.borderRadius = "6px";
                botao.style.marginTop = "15px";
                botao.style.cursor = "pointer";

                // Abre a tela de detalhes (ela só precisa do id da demanda)
                botao.addEventListener("click", function () {

                    window.location.href =
                        "detalhes_demanda.html?id=" +
                        encodeURIComponent(demanda.id);

                });

                card.append(
                    titulo,
                    descricao,
                    projeto,
                    prazo,
                    responsavel,
                    status,
                    prioridade,
                    botao
                );

                return card;
            });

            listaDemandas.replaceChildren(...cards);

        } catch (erro) {

            if (tratarErroSessao(erro)) return;

            mostrarAviso(listaDemandas, erro.message);
        }

    }

    // PARTE 7 - PESQUISAR PROJETOS E DEMANDAS

    // Filtra na própria tela os cards já carregados (compara o texto digitado com o texto do card)
    buscar.addEventListener("input", function () {

        const texto = buscar.value.toLowerCase().trim();

        const cards = document.querySelectorAll(
            "#listaProjetos .card, #listaDemandasMenu .card"
        );

        cards.forEach(function (card) {

            const conteudo = card.textContent.toLowerCase();

            card.style.display =
                conteudo.includes(texto) ? "" : "none";

        });

    });

    // PARTE 8 - INICIAR WORKPLACE

    mostrarProjetos();
    mostrarDemandas();

    console.log("Workplace iniciado!");
    console.log("Usuário conectado:", usuarioLogado.email);

});
