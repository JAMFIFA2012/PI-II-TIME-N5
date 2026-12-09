// Autor: Sergio Bitdinger
document.addEventListener("DOMContentLoaded", function () {

    //IDENTIFICAR FORMULARIO E CAMPOS

    const formulario = document.getElementById("formCadastro");

    if (!formulario) return;

    const nome = document.getElementById("nome");
    const email = document.getElementById("email");
    const cpf = document.getElementById("cpf");
    const telefone = document.getElementById("telefone");
    const senha = document.getElementById("senha");
    const confirmarSenha = document.getElementById("confirmar_senha");

    const campos = [nome, email, cpf, telefone, senha, confirmarSenha];

    if (campos.some(function (campo) { return !campo; })) {
        console.error("HGP: campos do formulario nao encontrados.");
        return;
    }

    //CRIAR AREA DE RESULTADO

    const resultado = document.createElement("div");

    resultado.style.marginTop = "15px";
    resultado.style.textAlign = "center";
    resultado.style.fontWeight = "bold";
    resultado.style.padding = "12px";
    resultado.style.borderRadius = "7px";
    resultado.style.display = "none";

    formulario.appendChild(resultado);

    //CRIAR INDICADORES

    const indicadores = {};

    campos.forEach(function (campo) {

        const indicador = document.createElement("span");

        indicador.style.fontSize = "13px";
        indicador.style.fontWeight = "bold";
        indicador.style.marginTop = "5px";
        indicador.style.display = "block";

        campo.parentElement.appendChild(indicador);

        indicadores[campo.id] = indicador;

    });

    //MOSTRAR ERROS E ACERTOS

    function mostrarIndicador(campo, correto, mensagem) {

        const indicador = indicadores[campo.id];

        indicador.textContent = (correto ? "✓ " : "✖ ") + mensagem;
        indicador.style.color = correto ? "green" : "red";
        campo.style.borderColor = correto ? "green" : "red";

    }

    //VALIDAR CPF

    function validarCPF(valor) {

        const numeros = valor.replace(/\D/g, "");

        if (numeros.length !== 11 || /^(\d)\1{10}$/.test(numeros)) {
            return false;
        }

        let soma = 0;

        for (let i = 0; i < 9; i++) {
            soma += Number(numeros[i]) * (10 - i);
        }

        let primeiroDigito = (soma * 10) % 11;

        if (primeiroDigito === 10) {
            primeiroDigito = 0;
        }

        soma = 0;

        for (let i = 0; i < 10; i++) {
            soma += Number(numeros[i]) * (11 - i);
        }

        let segundoDigito = (soma * 10) % 11;

        if (segundoDigito === 10) {
            segundoDigito = 0;
        }

        return primeiroDigito === Number(numeros[9]) &&
               segundoDigito === Number(numeros[10]);

    }

    //VALIDAR FORMULARIO

    function validarFormulario() {

        let tudoCorreto = true;

        // NOME

        const nomeCompleto = nome.value.trim();
        const partesNome = nomeCompleto.split(/\s+/).filter(Boolean);

        if (partesNome.length < 2 || nomeCompleto.length < 3) {

            mostrarIndicador(nome, false, "Digite seu nome e sobrenome!");
            tudoCorreto = false;

        } else {

            mostrarIndicador(nome, true, "Nome preenchido!");

        }

        // EMAIL

        if (email.value.trim() === "" || !email.validity.valid) {

            mostrarIndicador(email, false, "Digite um e-mail valido!");
            tudoCorreto = false;

        } else {

            mostrarIndicador(email, true, "E-mail valido!");

        }

        // CPF

        if (!validarCPF(cpf.value)) {

            mostrarIndicador(cpf, false, "CPF invalido! Confira os numeros.");
            tudoCorreto = false;

        } else {

            mostrarIndicador(cpf, true, "CPF valido!");

        }

        // TELEFONE

        const telefoneNumeros = telefone.value.replace(/\D/g, "");

        if (telefoneNumeros.length !== 10 &&
            telefoneNumeros.length !== 11) {

            mostrarIndicador(telefone, false, "Digite um telefone com DDD valido!");
            tudoCorreto = false;

        } else {

            mostrarIndicador(telefone, true, "Telefone valido!");

        }

        // SENHA

        const senhaValida =
            senha.value.length >= 8 &&
            /[A-Z]/.test(senha.value) &&
            /[a-z]/.test(senha.value) &&
            /[0-9]/.test(senha.value) &&
            /[^A-Za-z0-9]/.test(senha.value);

        if (!senhaValida) {

            mostrarIndicador(
                senha,
                false,
                "Use 8 caracteres, maiuscula, minuscula, numero e simbolo!"
            );

            tudoCorreto = false;

        } else {

            mostrarIndicador(senha, true, "Senha forte!");

        }

        // CONFIRMAR SENHA

        if (confirmarSenha.value === "" ||
            senha.value !== confirmarSenha.value) {

            mostrarIndicador(confirmarSenha, false, "As senhas sao diferentes!");
            tudoCorreto = false;

        } else {

            mostrarIndicador(confirmarSenha, true, "Senhas iguais!");

        }

        return tudoCorreto;

    }

    // LIMITAR CPF A 11 NUMEROS

    cpf.addEventListener("input", function () {

        this.value = this.value.replace(/\D/g, "").slice(0, 11);

        validarFormulario();

        resultado.style.display = "none";

    });

    // VALIDACAO AUTOMATICA

    campos.forEach(function (campo) {

        campo.addEventListener("input", function () {

            validarFormulario();

            resultado.style.display = "none";

        });

    });

    // SALVAR CADASTRO

    formulario.addEventListener("submit", async function (event) {

        event.preventDefault();

        const aprovado = validarFormulario();

        resultado.style.display = "block";

        if (!aprovado) {

            resultado.textContent =
                "✖ ERRO! Verifique os campos destacados em vermelho.";

            resultado.style.color = "red";
            resultado.style.background = "#FCE8E8";

            return;

        }

        // ENVIAR CADASTRO PARA O SERVIDOR (grava no banco Oracle pela rota POST /usuarios)

        const botao = formulario.querySelector("button[type='submit']");

        if (botao) botao.disabled = true;

        try {

            await cadastrarUsuarioAPI({

                nome: nome.value.trim(),
                email: email.value.trim().toLowerCase(),
                cpf: cpf.value.replace(/\D/g, ""),
                telefone: telefone.value.replace(/\D/g, ""),
                senha: senha.value

            });

            // MENSAGEM DE SUCESSO

            resultado.textContent =
                "✓ SUCESSO! Cadastro realizado! Agora voce pode fazer login.";

            resultado.style.color = "green";
            resultado.style.background = "#E5F5E9";

            setTimeout(function () {
                window.location.href = "login.html";
            }, 1500);

        } catch (erro) {

            // "TypeError" acontece quando o navegador nao consegue falar com o servidor

            resultado.textContent = erro.name === "TypeError"
                ? "✖ Nao foi possivel conectar ao servidor. Verifique se ele esta ligado."
                : "✖ " + erro.message;

            resultado.style.color = "red";
            resultado.style.background = "#FCE8E8";

            if (botao) botao.disabled = false;

        }

    });

});
