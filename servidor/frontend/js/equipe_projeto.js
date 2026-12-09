// Autor: Davi Ribeiro de Jesus

// Tela "Equipe do projeto" (equipe_projeto.html): mostra e altera o cargo de cada pessoa no projeto.
// Usa o api.js (listarProjetosAPI, listarEquipeProjetoAPI, adicionarMembroProjetoAPI, atualizarCargoMembroAPI,
// listarUsuariosAPI) e o sessao.js (exigirSessao, tratarErroSessao).

document.addEventListener("DOMContentLoaded", async function () {

    const seletorProjeto = document.getElementById("projeto");
    const tabela = document.getElementById("tabelaEquipe");
    const corpo = document.getElementById("corpoEquipe");
    const vazio = document.getElementById("vazio");
    const mensagem = document.getElementById("mensagem");
    const secaoAdicionar = document.getElementById("secaoAdicionar");
    const seletorUsuario = document.getElementById("novoUsuario");
    const campoCargo = document.getElementById("novoCargo");
    const botaoAdicionar = document.getElementById("botaoAdicionar");

    // Grupos que podem alterar a equipe (1 = Líder, 2 = Administrador). O servidor confere de novo a cada pedido
    let podeAlterar = false;

    function avisar(texto, erro) {
        mensagem.textContent = texto;
        mensagem.className = erro ? "erro" : "sucesso";
    }

    function tratarErro(erro) {
        if (tratarErroSessao(erro)) return;
        avisar(erro.name === "TypeError" ? "✖ Não foi possível conectar ao servidor." : "✖ " + erro.message, true);
    }

    // Mostra as pessoas do projeto escolhido
    async function carregarEquipe() {
        corpo.innerHTML = "";
        tabela.hidden = true;
        vazio.hidden = true;
        if (!seletorProjeto.value) return;

        try {
            const equipe = await listarEquipeProjetoAPI(seletorProjeto.value);
            vazio.hidden = equipe.length > 0;
            tabela.hidden = equipe.length === 0;

            equipe.forEach(function (pessoa) {
                const linha = document.createElement("tr");

                const nome = document.createElement("td");
                nome.textContent = pessoa.nome;

                const celulaCargo = document.createElement("td");
                const campo = document.createElement("input");
                campo.value = pessoa.cargo || "";
                campo.placeholder = "Sem cargo";
                campo.maxLength = 60;
                campo.disabled = !podeAlterar;
                celulaCargo.appendChild(campo);

                const acao = document.createElement("td");
                if (podeAlterar) {
                    const salvar = document.createElement("button");
                    salvar.textContent = "Salvar";
                    salvar.addEventListener("click", async function () {
                        salvar.disabled = true;
                        try {
                            await atualizarCargoMembroAPI(seletorProjeto.value, pessoa.id, campo.value);
                            avisar("✓ Cargo de " + pessoa.nome + " atualizado.", false);
                        } catch (erro) {
                            tratarErro(erro);
                        } finally {
                            salvar.disabled = false;
                        }
                    });
                    acao.appendChild(salvar);
                }

                linha.append(nome, celulaCargo, acao);
                corpo.appendChild(linha);
            });
        } catch (erro) {
            tratarErro(erro);
        }
    }

    // Preenche a lista de usuários para adicionar (só o administrador consegue listar todos os usuários)
    async function carregarUsuarios() {
        try {
            const usuarios = await listarUsuariosAPI();
            // Esta rota devolve as colunas em maiúsculas (ID_USUARIO, NOME_USUARIO...)
            usuarios.forEach(function (u) {
                const opcao = document.createElement("option");
                opcao.value = u.ID_USUARIO ?? u.id_usuario;
                opcao.textContent = (u.NOME_USUARIO ?? u.nome_usuario) + " " + (u.SOBRENOME_USUARIO ?? u.sobrenome_usuario);
                seletorUsuario.appendChild(opcao);
            });
            secaoAdicionar.hidden = usuarios.length === 0;
        } catch (erro) {
            secaoAdicionar.hidden = true; // Sem permissão para listar usuários: a área de adicionar fica oculta
        }
    }

    botaoAdicionar.addEventListener("click", async function () {
        if (!seletorProjeto.value || !seletorUsuario.value) {
            avisar("✖ Escolha o projeto e o usuário.", true);
            return;
        }
        botaoAdicionar.disabled = true;
        try {
            await adicionarMembroProjetoAPI(seletorProjeto.value, Number(seletorUsuario.value), campoCargo.value);
            avisar("✓ Pessoa adicionada ao projeto.", false);
            campoCargo.value = "";
            await carregarEquipe();
        } catch (erro) {
            tratarErro(erro);
        } finally {
            botaoAdicionar.disabled = false;
        }
    });

    seletorProjeto.addEventListener("change", function () {
        mensagem.textContent = "";
        carregarEquipe();
    });

    // INÍCIO: confere o login, carrega os projetos e a equipe do primeiro
    try {
        const usuario = await exigirSessao();
        if (!usuario) return;
        podeAlterar = usuario.grupo >= 1;
        if (podeAlterar) carregarUsuarios();

        const projetos = await listarProjetosAPI();
        projetos.forEach(function (p) {
            const opcao = document.createElement("option");
            opcao.value = p.id;
            opcao.textContent = p.nome;
            seletorProjeto.appendChild(opcao);
        });
        if (projetos.length === 0) avisar("Você ainda não participa de nenhum projeto.", true);
        await carregarEquipe();
    } catch (erro) {
        tratarErro(erro);
    }
});
