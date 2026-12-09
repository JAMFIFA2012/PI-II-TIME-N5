// Autor: Rodrigo Mechetti de Moraes

// Rotas NOVAS de cadastro de usuário (arquivo adicionado, não altera as rotas existentes)

// Importações
import {Express, Request, Response, NextFunction} from "express";
import bcrypt from "bcryptjs";
import path from "node:path";
import {getConn} from "./db";

// Código do grupo "Membro" (tabela GRUPO). Todo cadastro público entra como Membro,
// o grupo NUNCA é lido do corpo da requisição para ninguém se promover sozinho.
const GRUPO_MEMBRO = 0;

// Validação do CPF (11 dígitos e os dois dígitos verificadores), mesma regra do cadastro.js
function cpfValido(numeros: string): boolean {
    if (numeros.length !== 11 || /^(\d)\1{10}$/.test(numeros)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i++) soma += Number(numeros[i]) * (10 - i);
    let primeiro = (soma * 10) % 11;
    if (primeiro === 10) primeiro = 0;

    soma = 0;
    for (let i = 0; i < 10; i++) soma += Number(numeros[i]) * (11 - i);
    let segundo = (soma * 10) % 11;
    if (segundo === 10) segundo = 0;

    return primeiro === Number(numeros[9]) && segundo === Number(numeros[10]);
}

// POST /usuarios: cadastra um novo usuário no banco Oracle (rota pública, sem login)
// Corpo esperado: {nome, email, cpf, telefone, senha}
export async function cadastrarUsuario(req: Request, res: Response, next: NextFunction) {
    const {nome, email, cpf, telefone, senha} = req.body ?? {};

    // Todos os campos precisam ser texto
    if ([nome, email, cpf, telefone, senha].some((campo) => typeof campo !== "string")) {
        return res.status(400).json({mensagem: "Preencha todos os campos."});
    }

    // Nome completo: pelo menos nome e sobrenome. A primeira palavra é o nome e o restante o sobrenome
    const partesNome = nome.trim().split(/\s+/).filter(Boolean);
    if (partesNome.length < 2) {
        return res.status(400).json({mensagem: "Informe nome e sobrenome."});
    }
    const primeiroNome = partesNome[0];
    const sobrenome = partesNome.slice(1).join(" ");

    // E-mail em minúsculas e sem espaços nas pontas (igual ao que o login procura)
    const emailNormalizado = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)) {
        return res.status(400).json({mensagem: "E-mail inválido."});
    }

    // CPF e telefone são guardados só com números
    const cpfNumeros = cpf.replace(/\D/g, "");
    if (!cpfValido(cpfNumeros)) {
        return res.status(400).json({mensagem: "CPF inválido."});
    }
    const telefoneNumeros = telefone.replace(/\D/g, "");
    if (telefoneNumeros.length !== 10 && telefoneNumeros.length !== 11) {
        return res.status(400).json({mensagem: "Telefone inválido. Informe o DDD e o número."});
    }

    // Senha forte (8+ caracteres, maiúscula, minúscula, número e símbolo) e dentro do limite de 72 bytes do bcrypt
    const senhaForte = senha.length >= 8 && /[A-Z]/.test(senha) && /[a-z]/.test(senha) && /[0-9]/.test(senha) && /[^A-Za-z0-9]/.test(senha);
    if (!senhaForte || bcrypt.truncates(senha)) {
        return res.status(400).json({mensagem: "A senha deve ter de 8 a 72 bytes, com maiúscula, minúscula, número e símbolo."});
    }

    // Hash bcrypt com custo 12 (o mesmo do gerar-hash-digitar.ts): a senha nunca vai para o banco em texto
    const senhaHash = await bcrypt.hash(senha, 12);

    let conn;
    try {
        conn = await getConn();

        // Tenta até 3 vezes: o código novo é MAX + 1 (padrão das outras tabelas) e dois cadastros
        // simultâneos podem gerar o mesmo código. Nesse caso o banco recusa (ORA-00001) e tentamos de novo
        for (let tentativa = 0; tentativa < 3; tentativa++) {
            // Verifica e-mail e CPF já cadastrados
            const rDuplicado = await conn.execute<{email: number, cpf: number}>(
                `SELECT NVL(SUM(CASE WHEN email = :email THEN 1 ELSE 0 END), 0) AS "email",
                        NVL(SUM(CASE WHEN cpf = :cpf THEN 1 ELSE 0 END), 0) AS "cpf"
                   FROM usuario
                  WHERE email = :email OR cpf = :cpf`,
                {email: emailNormalizado, cpf: cpfNumeros}
            );
            const duplicado = rDuplicado.rows?.[0];
            if (duplicado?.email) return res.status(409).json({mensagem: "Este e-mail já possui cadastro."});
            if (duplicado?.cpf) return res.status(409).json({mensagem: "Este CPF já possui cadastro."});

            try {
                await conn.execute(
                    `INSERT INTO usuario (id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email, senha_hash, cpf, telefone)
                     VALUES ((SELECT NVL(MAX(id_usuario), -1) + 1 FROM usuario),
                             :grupo, :nome, :sobrenome, :email, :senhaHash, :cpf, :telefone)`,
                    {
                        grupo: GRUPO_MEMBRO,
                        nome: primeiroNome,
                        sobrenome,
                        email: emailNormalizado,
                        senhaHash,
                        cpf: cpfNumeros,
                        telefone: telefoneNumeros
                    },
                    {autoCommit: true}
                );
                return res.status(201).json({mensagem: "Cadastro realizado com sucesso."});
            } catch (erro) {
                // Se não foi violação de unicidade, é um erro de verdade. Se foi, volta ao começo do laço
                if ((erro as {errorNum?: number}).errorNum !== 1) throw erro;
            }
        }
        return res.status(503).json({mensagem: "Não foi possível concluir o cadastro agora. Tente novamente."});
    } catch (erro) {
        // ORA-12899: algum texto é maior que a coluna do banco
        if ((erro as {errorNum?: number}).errorNum === 12899) {
            return res.status(400).json({mensagem: "Algum dado é maior do que o permitido (confira nome e e-mail)."});
        }
        console.error(erro);
        return next(erro);
    } finally {
        if (conn) await conn.close(); // Devolve a conexão
    }
}

// Páginas e arquivos que precisam abrir SEM login (landing, login, cadastro e os scripts/estilos delas).
// Sem isso o filtro de /pages redireciona o login.js e o cadastro.js para a tela de login e o cadastro nem carrega.
const ARQUIVOS_PUBLICOS = new Set([
    "/index.html", "/login.html", "/cadastro.html",
    "/js/api.js", "/js/login.js", "/js/cadastro.js",
    "/css/style.css", "/assets/banner-hgp.png"
]);

// Registra as rotas públicas. Precisa ser chamada ANTES da proteção de /pages e de /usuarios no index.ts
export function registrarRotasPublicas(app: Express, pastaFrontend: string) {
    // Libera apenas os arquivos da lista acima para quem não está logado (quem está logado segue o fluxo normal)
    app.use("/pages", (req: Request, res: Response, next: NextFunction) => {
        const leitura = req.method === "GET" || req.method === "HEAD";
        if (req.session.usuario || !leitura || !ARQUIVOS_PUBLICOS.has(req.path)) return next();
        return res.sendFile(path.join(pastaFrontend, "pages", req.path));
    });

    // Cadastro de usuário: público, por isso fica antes do app.use("/usuarios", exigirLogin, ...)
    app.post("/usuarios", cadastrarUsuario);
}
