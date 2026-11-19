import {Request, Response, NextFunction} from "express";
import bcrypt from "bcryptjs";
import {getConn} from "./db"

export interface UsuarioSessao {
    id: number,
    nome: string,
    sobrenome: string,
    email: string,
    grupo: number
}

declare module "express-session" {
    interface SessionData {
        usuario?: UsuarioSessao
    }
}

interface UsuarioBanco extends UsuarioSessao {
    senhaHash: string
}

// Pode usar exigirPermissao(1) ou exigirPermissao(Permissao.AVANCAR_STATUS_ATRIBUIDA), por exemplo.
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


export async function autenticar(req: Request, res: Response, next: NextFunction) {
    const {email, senha} = req.body ?? {};
    if (typeof email !== "string" || typeof senha != "string" || !email.trim() || !senha || bcrypt.truncates(senha)) {
        return res.status(400).json({mensagem: "Email ou senha inválidos."})
    }

    let conn;
    let usuario: UsuarioBanco | undefined;

    try {
        conn = await getConn();

        const resultado = await conn.execute<UsuarioBanco> (
            `SELECT id_usuario AS "id", nome_usuario AS "nome", sobrenome_usuario AS "sobrenome", cod_grupo AS "grupo", email, senha_hash AS "senhaHash"
            FROM usuario
            WHERE email = :email`,
        {email: email.trim().toLowerCase()}
        );
        usuario = resultado.rows?.[0];
    } catch (erro) {
        return next(erro);
    } finally {
        if (conn) await conn.close()
    }

    const senhaValida = usuario && await bcrypt.compare(senha, usuario.senhaHash);
    if (!usuario || !senhaValida) {
        return res.status(401).json({mensagem: "Email ou senha inválidos."})
    }

    req.session.regenerate((erro) => {
        if (erro) return next(erro);

        req.session.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            sobrenome: usuario.sobrenome,
            email: usuario.email,
            grupo: usuario.grupo
        };

        req.session.save((erro) => {
            if (erro) return next(erro);
            return res.status(200).json(req.session.usuario)
        });
    });
}

export function exigirLogin(req: Request, res: Response, next: NextFunction) {
    if (!req.session.usuario) {
        return res.status(401).json({mensagem: "É necessário fazer login."});
    }
    return next();
}

export function exigirPermissao(permissao: number) {
    return async (req: Request, res: Response, next: NextFunction) => {
        if (!req.session.usuario) {
        return res.status(401).json({mensagem: "É necessário fazer login."});
        }
        if (!Number.isInteger(permissao) || permissao < 1 || permissao > 12) {
            return next(new Error(`Permissão inválida`));
        }

        let conn;

        try {
            conn = await getConn();

            const resultado = await conn.execute<{permissoes: string}> (
                `SELECT permissoes AS "permissoes"
                FROM grupo
                WHERE cod_grupo = :grupo`,
                {grupo: req.session.usuario.grupo}
            );

            const permissoes = resultado.rows?.[0]?.permissoes;

            if (!permissoes || permissoes.charAt(permissoes.length - permissao) !== "1") {
                return res.status(403).json({mensagem: "O usuário não tem permissão para realizar esta ação."})
            }
            return next();
        } catch (erro) {
            return next(erro);
        } finally {
            if (conn) await conn.close();
        }
    }
}
