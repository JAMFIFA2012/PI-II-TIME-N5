import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function gerarHash() {
    const leitura = createInterface({ input: stdin, output: stdout });
    try {
        const senha = await leitura.question("Digite a senha: ")
        if (!senha || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        const hash = await bcrypt.hash(senha, 12);
        console.log(hash);
    } finally {
        leitura.close
    }
}

gerarHash().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
})
