// Este arquivo deve ser apagado quando a tela de login for substituida

const form_login = document.querySelector("#form_login")
const btn_usuarios = document.querySelector("#btn_usuarios");
const btn_usuarios_membros = document.querySelector("#btn_usuarios_membros");
const btn_logout = document.querySelector("#btn_logout");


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

btn_usuarios.addEventListener("click", async (event) => {
    try {
        const usuarios = await listarUsuariosAPI();
        console.log(usuarios);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro.message);
    }
});

btn_usuarios_membros.addEventListener("click", async (event) => {
    try {
        const usuarios = await listarUsuariosAPI("Membro");
        console.log(usuarios);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro.message);
    }
});

btn_logout.addEventListener("click", async (event) => {
    try {
        await logoutAPI();
    } catch (erro) {
        console.error("Erro no logout:", erro.message);
    }
});
