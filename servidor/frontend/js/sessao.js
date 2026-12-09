// Autor: Rodrigo Mechetti de Moraes

// Funções de sessão compartilhadas pelas telas (Menu, Dashboard e Painel de demandas).
// Depende do api.js e do api_login.js, então ele deve ser carregado ANTES destes arquivos no HTML.

// Página para onde o usuário é levado quando não há sessão ativa
const PAGINA_LOGIN = "login.html";

// Mensagem que o servidor devolve (status 401) quando não existe usuário logado
const MENSAGEM_SEM_LOGIN = "É necessário fazer login.";

// Nome de cada código de grupo (cod_grupo da tabela GRUPO)
const NOMES_GRUPO = {0: "Membro", 1: "Líder", 2: "Administrador"};


// Confere no servidor se existe um usuário logado e devolve os dados dele
// ({id, nome, sobrenome, email, grupo}). Se não houver sessão, redireciona para o login e devolve null
async function exigirSessao() {
    try {
        return await buscarSessaoAPI();
    } catch (erro) {
        // Só volta para o login se o motivo for realmente a falta de sessão
        if (erro.message === MENSAGEM_SEM_LOGIN) {
            window.location.replace(PAGINA_LOGIN);
            return null;
        }
        throw erro; // Outros erros (ex.: servidor desligado) são tratados por quem chamou
    }
}


// Para usar nos "catch" das telas: se o erro for de sessão expirada (a sessão dura 1 hora), volta para o login
// e devolve true (já tratado). Para qualquer outro erro devolve false, e a tela mostra a mensagem
function tratarErroSessao(erro) {
    if (erro && erro.message === MENSAGEM_SEM_LOGIN) {
        window.location.replace(PAGINA_LOGIN);
        return true;
    }
    return false;
}


// Encerra a sessão no servidor e volta para a tela de login
async function sairDoSistema() {
    try {
        await logoutAPI();
    } catch (erro) {
        console.error("Erro ao encerrar a sessão:", erro.message); // Mesmo com erro, segue para o login
    }
    window.location.replace(PAGINA_LOGIN);
}
