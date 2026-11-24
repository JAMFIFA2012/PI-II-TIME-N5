// Autor: Alisson Gabriel Sanita
// Este arquivo deve ser substituido quando a tela de login for substituida

const form_login = document.querySelector("#form_login")
const btn_usuarios = document.querySelector("#btn_usuarios");
const btn_usuarios_membros = document.querySelector("#btn_usuarios_membros");
const btn_logout = document.querySelector("#btn_logout");

// Obtem dados do formulário de login
form_login.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.querySelector("#email-id").value.trim();
    const senha = document.querySelector("#senha-id").value;
    try {
      await loginAPI(email, senha);
    } catch (erro) {
        console.error("Erro no login:", erro.message);
    }
});

// Lista todos os usuários no console ao clicar  no botão
btn_usuarios.addEventListener("click", async (event) => {
    try {
        const usuarios = await listarUsuariosAPI();
        console.log(usuarios);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro.message);
    }
});

// Lista os usuários do grupo membro ao clicar no botão
btn_usuarios_membros.addEventListener("click", async (event) => {
    try {
        const usuarios = await listarUsuariosAPI("Membro");
        console.log(usuarios);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro.message);
    }
});

// Faz logout com a função de Logout da API, que limpa a sessão e o cookie
btn_logout.addEventListener("click", async (event) => {
    try {
        await logoutAPI();
    } catch (erro) {
        console.error("Erro no logout:", erro.message);
    }
});
