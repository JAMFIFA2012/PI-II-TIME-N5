// Autor: Alisson Gabriel Sanita

// Importações
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function verificarHash() {
    // Cria a interface de leitura ligado ao teclado e a tela
    const leitura = createInterface({ input: stdin, output: stdout });
    try {
        // Espera a senha ser digitada seguida do Enter
        const senha = await leitura.question("Digite a senha: ")
        // Espera o hash ser digitada seguido do Enter
        const hash = await leitura.question("Digite a senha: ")
        // Verifica se a senha passa do limite do bcrypt ou está vazia e retorna erro se for o caso
        if (!senha || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        // Valida o hash e verifica se está vazio e retorna erro se for o caso
        if (!hash || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        // Compara a senha com o hash. Resulta em true ou false
        const verificar = await bcrypt.compare(senha, hash);
        console.log(hash); // Escreve na tela o hash informado
        console.log(verificar); // Escreve na tela o resultado (true ou false)
        if (verificar) { // Se a senha bate com o hash escreve na tela "Hash Válido"
            console.log("Hash Válido")
        } else { // Se não bate com o hash escreve na tela "Hash Inválido"
            console.log("Hash Inválido")
        }
    } finally {
        leitura.close() // Fecha a interface
    }
}

// Em caso de erro, mostra a mensagem de erro no terminal e marca o processo como finalizado
verificarHash().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
})
