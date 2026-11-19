const PORTA = 3000 // Porta que o servidor estiver rodando
const API_BASE_URL = `http://localhost:${PORTA}`;


async function loginApi(email, senha) {
  const resposta = await fetch(`${API_BASE_URL}/login`, {
    method : "POST",
    headers : {
      "Content-Type" : "application/json"
    },
    body: JSON.stringify({email, senha})
  });
  return await tratarRespostaAPI(resposta);
}


async function logoutApi() {
  const resposta = await fetch(`${API_BASE_URL}/logout`, {
    method : "POST"
  });
  return await tratarRespostaAPI(resposta);
}


async function listarUsuariosAPI(grupo = "") {
    let url = `${API_BASE_URL}/usuarios`;

    if(grupo) {
        url += `?grupo=${encodeURIComponent(grupo)}`;
    }

    const resposta = await fetch(url);
    console.log(resposta);
    return await tratarRespostaAPI(resposta);
}


async function buscarUsuarioAPI(id) {
    const resposta = await fetch(`${API_BASE_URL}/usuarios/${id}`);
    return await tratarRespostaAPI(resposta);
}




async function tratarRespostaAPI(resposta) {
    const dados = await resposta.json();
    if(!resposta.ok) {
        const mensagem = dados.mensagem || "Erro na requisição";
        throw new Error(mensagem)
    }
    return dados;
}
