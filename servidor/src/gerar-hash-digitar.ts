// Autor: Alisson Gabriel Sanita

// Importações
import bcrypt from "bcryptjs";
import {createInterface} from "node:readline/promises";
import {stdin, stdout} from "node:process";

async function gerarHash() {
    // Cria a interface de leitura ligado ao teclado e a tela
    const leitura = createInterface({input: stdin, output: stdout});
    try {
        // Espera a senha ser digitada seguida do Enter
        const senha = await leitura.question("Digite a senha: ")
        // Verifica se a senha passa do limite do bcrypt ou está vazia e retorna erro se for o caso
        if (!senha || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        // Gera o hash bcrypt com custo 12 e sal gerado automaticamente
        const hash = await bcrypt.hash(senha, 12);
        console.log(hash); // Escreve na tela o hash
    } finally {
        leitura.close() // Fecha a interface
    }
}

// Em caso de erro, mostra a mensagem de erro no terminal e marca o processo como finalizado
gerarHash().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
})
