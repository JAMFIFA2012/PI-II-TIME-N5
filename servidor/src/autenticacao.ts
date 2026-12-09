// Autor: Alisson Gabriel Sanita

// Importações
import {Request, Response, NextFunction} from "express";
import bcrypt from "bcryptjs";
import {getConn} from "./db"

// Tipos do Usuário
// Dados que ficam guardados na sessão
export interface UsuarioSessao {
    id: number,
    nome: string,
    sobrenome: string,
    email: string,
    grupo: number
}

// Ensina o TypeScript que a sessão do express-session pode ter a propriedade "usuario"
declare module "express-session" {
    interface SessionData {
        usuario?: UsuarioSessao
    }
}

// Banco lê tudo do usuário da sessão e o hash da senha
interface UsuarioBanco extends UsuarioSessao {
    senhaHash: string
}

// Tabela de Permissões
// Pode usar exigirPermissao(1) ou exigirPermissao(Permissao.AVANCAR_STATUS_ATRIBUIDA), por exemplo.
// Cada número é a posição da direita para a esquerda de um caractere da coluna permissoes da tabela GRUPO
export const Permissao = {
    AVANCAR_STATUS_ATRIBUIDA: 1,    // Alterar o Status das Demandas atribuídas a ele (APENAS: (Aberta -> Em andamento) e (Em andamento -> Em revisão))
    VER_HISTORICO: 2,               // Visualizar o Histórico de Alterações
    COMENTAR: 3,                    // Registrar Comentários
    VER_DEMANDAS_ATRIBUIDAS: 4,     // Visualizar as Demandas atribuídas a ele
    VER_PROJETOS_VINCULADOS: 5,     // Visualizar os Projetos e Demandas aos quais estiver vinculado
    VER_TODOS_COMENTARIOS: 6,       // Visualizar todos os Comentários
    CANCELAR_DEMANDA: 7,            // Cancelar Demandas
    ALTERAR_STATUS_PRIORIDADE_RESPONSAVEL: 8, // Alterar Status (Aberta -> Em andamento -> Em revisão -> Concluída) e (Cancelada) / Alterar Prioridade / Atribuir ou alterar Responsável
    EDITAR_DEMANDA_PROJETO: 9,      // Editar Demandas dos projetos aos quais estiver vinculado
    CRIAR_DEMANDA: 10,              // Criar Demandas
    EDITAR_QUALQUER_DEMANDA: 11,    // Editar QUALQUER Demanda
    VISUALIZAR_TUDO: 12,            // Visualizar TODOS os Projetos/Usuários/Demandas
} as const;

// Função de Autenticação para a rota de Login
export async function autenticar(req: Request, res: Response, next: NextFunction) {
    // Pega o email e a senha do corpo JSON, se não houver o corpo, usa objeto vazio
    const {email, senha} = req.body ?? {};
    // Validação do Email e Senha, se são string, não estão vazios e se a senha está dentro do limite de 72 bytes do bcrypt
    if (typeof email !== "string" || typeof senha != "string" || !email.trim() || !senha || bcrypt.truncates(senha)) {
        return res.status(400).json({mensagem: "Email ou senha inválidos."})
    }

    let conn; // Conexão com o banco de dados
    let usuario: UsuarioBanco | undefined; // Guarda o usuário encontrado ou undefined se não existir

    try {
        conn = await getConn();
        
        // Seleciona id, nome, sobrenome, grupo, email e hash da senha
        // Consulta a tabela USUARIO
        // Filtra pelo Email do usuário
        const resultado = await conn.execute<UsuarioBanco> (
            `SELECT id_usuario AS "id", nome_usuario AS "nome", sobrenome_usuario AS "sobrenome", cod_grupo AS "grupo", email, senha_hash AS "senhaHash"
            FROM usuario
            WHERE email = :email`,
        {email: email.trim().toLowerCase()} // Valor do bind :email — sem espaços no inicio e fim e em minúsculas
        );
        usuario = resultado.rows?.[0]; // Primeira linha retornada (ou undefined se nenhum usuário tem esse e-mail)
    } catch (erro) {
        return next(erro); // Em caso de qualquer erro
    } finally {
        if (conn) await conn.close() // Sempre devolve a conexão, dando certo ou não
    }

    // Compara a senha digitada com o hash do banco se o usuário existir
    const senhaValida = usuario && await bcrypt.compare(senha, usuario.senhaHash);
    if (!usuario || !senhaValida) {
        return res.status(401).json({mensagem: "Email ou senha inválidos."}) // Mensagem caso falhe
    }

    // Cria uma sessão nova
    req.session.regenerate((erro) => {
        if (erro) return next(erro);

        // Guarda na sessão apenas os dados do usuário
        req.session.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            sobrenome: usuario.sobrenome,
            email: usuario.email,
            grupo: usuario.grupo
        };

        // Salva na sessão apenas os dados do usuário
        req.session.save((erro) => {
            if (erro) return next(erro);
            return res.status(200).json(req.session.usuario)
        });
    });
}

// Middleware exigirLogin
// Bloqueia a rota se não houver usuário autenticado na sessão
export function exigirLogin(req: Request, res: Response, next: NextFunction) {
    if (!req.session.usuario) {
        return res.status(401).json({mensagem: "É necessário fazer login."});
    }
    return next();
}

// Middleare exigirPermissao
// Recebe o número da permissão e verifica se o grupo do usuário autenticado possui ela
export function exigirPermissao(permissao: number) {
    return async (req: Request, res: Response, next: NextFunction) => {
        // Verifica se o usuário está logado
        if (!req.session.usuario) {
            return res.status(401).json({mensagem: "É necessário fazer login."});
        }
        // Verifica se o valor informado é um inteiro e se está entre 1 e 12 
        if (!Number.isInteger(permissao) || permissao < 1 || permissao > 12) {
            return next(new Error(`Permissão inválida`));
        }

        let conn; // Conexão com o banco de dados

        try {
            conn = await getConn();

            // Seleciona a coluna permissoes com o apelido "permissoes"
            // Consulta a tabela GRUPO
            // Filtra pelo código do grupo do usuário
            const resultado = await conn.execute<{permissoes: string}> (
                `SELECT permissoes AS "permissoes"
                FROM grupo
                WHERE cod_grupo = :grupo`,
                {grupo: req.session.usuario.grupo}
            );

            const permissoes = resultado.rows?.[0]?.permissoes; // String como, por exemplo: "111111111111" (ou undefined se o grupo não existir)

            // Verifica a posição da direita em índice, por exemplo: permissão 1 = último caractere
            if (!permissoes || permissoes.charAt(permissoes.length - permissao) !== "1") {
                return res.status(403).json({mensagem: "O usuário não tem permissão para realizar esta ação."})
            } // Retorna erro se o usuário não tiver a permissão
            return next();
        } catch (erro) {
            return next(erro); // Em caso de qualquer erro
        } finally {
            if (conn) await conn.close(); // Devolve a conexão
        }
    }
}

// Verificação se o usuário tem permissão devolvendo True ou False
export async function usuarioTemPermissao(grupo: number, permissao: number): Promise<boolean> {
    // Verifica se o valor informado é um inteiro e se está entre 1 e 12  
    if (!Number.isInteger(permissao) || permissao < 1 || permissao > 12) return false;

    let conn;
    try {
        conn = await getConn();

        // Busca as permissões do grupo informado
        const resultado = await conn.execute<{permissoes: string}>(
            `SELECT permissoes AS "permissoes"
            FROM grupo
            WHERE cod_grupo = :grupo`,
            {grupo}
        );
        const permissoes = resultado.rows?.[0]?.permissoes; // String como, por exemplo: "111111111111" (ou undefined se o grupo não existir)
        return !!permissoes && permissoes.charAt(permissoes.length - permissao) === "1"; // true só se existir e o caractere da posição for "1"
    } finally {
        if (conn) await conn.close(); // Devolve a conexão
    }
}
