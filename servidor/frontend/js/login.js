// Autor: Sergio Bitdinger
// Tela de login: envia o e-mail e a senha ao servidor (loginAPI, do api_login.js).
// O servidor confere a senha (hash bcrypt) no banco Oracle e cria a sessão (cookie "hgp.sid").
document.addEventListener("DOMContentLoaded", function () {

    // PARTE 1 - IDENTIFICAR OS ELEMENTOS

    const formulario = document.getElementById("formLogin");
    const email = document.getElementById("email");
    const senha = document.getElementById("senha");
    const mensagem = document.getElementById("mensagem");

    if (!formulario || !email || !senha || !mensagem) {
        console.error("Erro: elementos do login não encontrados.");
        return;
    }

    // Botão de enviar (fica desabilitado enquanto o servidor responde, para não enviar duas vezes)
    const botao = formulario.querySelector("button[type='submit']");

    // PARTE 2 - ENVIAR FORMULÁRIO

    formulario.addEventListener("submit", async function (event) {

        event.preventDefault();

        const emailDigitado = email.value.trim().toLowerCase();
        const senhaDigitada = senha.value;

        mensagem.style.display = "block";

        // PARTE 3 - VALIDAR CAMPOS

        if (emailDigitado === "" || senhaDigitada === "") {
            mensagem.textContent = "Preencha todos os campos!";
            mensagem.className = "mensagem erro";
            return;
        }

        // PARTE 4 - ENVIAR E-MAIL E SENHA PARA O SERVIDOR

        if (botao) botao.disabled = true;

        try {
            // O servidor devolve os dados do usuário ({id, nome, sobrenome, email, grupo}) se o login for válido
            // e lança erro (com a mensagem dele) se o e-mail ou a senha estiverem incorretos
            const usuario = await loginAPI(emailDigitado, senhaDigitada);

            // PARTE 5 - LOGIN REALIZADO

            mensagem.textContent =
                "✓ Login realizado com sucesso! Bem-vindo ao HGP, " + usuario.nome + ".";

            mensagem.className = "mensagem sucesso";

            // PARTE 6 - REDIRECIONAR PARA O DASHBOARD

            setTimeout(function () {

                window.location.href =
                    "dashboard.html";

            }, 700);

        } catch (erro) {

            // PARTE 7 - LOGIN RECUSADO OU SERVIDOR FORA DO AR

            // "Failed to fetch" acontece quando o navegador não consegue falar com o servidor
            const servidorForaDoAr = erro.name === "TypeError";

            mensagem.textContent = servidorForaDoAr
                ? "✖ Não foi possível conectar ao servidor. Verifique se ele está ligado."
                : "✖ " + erro.message;

            mensagem.className = "mensagem erro";

            if (botao) botao.disabled = false; // Libera o botão para tentar de novo

        }

    });

});
