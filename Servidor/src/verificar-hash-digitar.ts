import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function verificarHash() {
    const leitura = createInterface({ input: stdin, output: stdout });
    try {
        const senha = await leitura.question("Digite a senha: ")
        const hash = await leitura.question("Digite a senha: ")
        if (!senha || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        if (!hash || bcrypt.truncates(senha)) {
            throw new Error("Necessário informar senha com até 72 bytes em UTF-8.")
        }
        const verificar = await bcrypt.compare(senha, hash);
        console.log(hash);
        console.log(verificar);
        if (verificar) {
            console.log("Hash Válido")
        } else {
            console.log("Hash Inválido")
        }
    } finally {
        leitura.close
    }
}

verificarHash().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
})
