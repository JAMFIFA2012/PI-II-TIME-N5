// Autor: Rodrigo Mechetti de Moraes

// Depende do api.js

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


// Busca os dados do usuário logado
async function buscarSessaoAPI() {
    const resposta = await fetch(`${API_BASE_URL}/sessao`);
    return await tratarRespostaAPI(resposta);
}


// Cadastra um novo usuário no banco ("dados" é um objeto {nome, email, cpf, telefone, senha}). Não precisa de login
async function cadastrarUsuarioAPI(dados) {
    const resposta = await fetch(`${API_BASE_URL}/usuarios`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
    return await tratarRespostaAPI(resposta);
}
