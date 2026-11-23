// Autor único: Bruno Fogaça dos Santos
// Inicializa um servidor Express, define a porta de execução e uma rota de resposta básica.
import express from "express";

// Cria a aplicação Express que receberá as requisições HTTP.
const app = express();
const PORT = 3000

// Permite que o servidor interprete requisições com conteúdo JSON.
app.use(express.json());

// Inicia o servidor e informa no console a porta em que está funcionando.
app.listen(PORT, () => {
    console.log(`Servidor ativo na porta ${PORT}`);
});

// Rota inicial: responde com uma mensagem simples quando acessada.
app.get("/", (req, res) => {
    res.send("Olá, Mundo!");
});