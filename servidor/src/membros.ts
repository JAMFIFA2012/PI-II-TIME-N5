// Autor: Bruno Fogaça dos Santos

// Rotas NOVAS para o cargo de cada pessoa em um projeto (arquivo adicionado, não altera as rotas existentes)
// O cargo fica na coluna CARGO da tabela PARTICIPA (um cargo por pessoa em cada projeto).

// Importações
import {Express, Request, Response} from "express";
import {getConn} from "./db";
import {Permissao, usuarioTemPermissao} from "./autenticacao";

// Tamanho máximo do cargo (coluna VARCHAR2(60), veja ../../Banco de Dados/PL_SQL/migracao_cadastro_cargo.sql
const TAMANHO_MAX_CARGO = 60;

// Valida o cargo recebido: texto não vazio com até 60 caracteres. Devolve o texto limpo ou null se for inválido
function cargoValido(valor: unknown): string | null {
    if (typeof valor !== "string") return null;
    const cargo = valor.trim();
    return cargo && cargo.length <= TAMANHO_MAX_CARGO ? cargo : null;
}

// Confere se o usuário participa do projeto
async function participaDoProjeto(conn: any, projeto: number, usuario: number): Promise<boolean> {
    const r = await conn.execute(
        `SELECT COUNT(*) AS "total" FROM participa WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
        {projeto, usuario}
    );
    return r.rows?.[0].total > 0;
}

// Quem pode alterar a equipe do projeto: quem visualiza tudo (administrador) em qualquer projeto,
// ou quem pode atribuir responsáveis (líder) nos projetos em que participa
async function podeGerenciarEquipe(conn: any, req: Request, projeto: number): Promise<boolean> {
    const usuario = req.session.usuario;
    if (!usuario) return false;
    if (await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO)) return true;
    if (!(await usuarioTemPermissao(usuario.grupo, Permissao.ALTERAR_STATUS_PRIORIDADE_RESPONSAVEL))) return false;
    return participaDoProjeto(conn, projeto, usuario.id);
}

// Registra as rotas. Precisa ser chamada DEPOIS dos app.use(..., exigirLogin) no index.ts
export function registrarRotasMembros(app: Express) {

    // GET /projetos/:id/equipe -> pessoas do projeto com o cargo de cada uma
    // Vê quem visualiza tudo ou quem participa do projeto
    app.get("/projetos/:id/equipe", async (req: Request, res: Response) => {
        const usuario = req.session.usuario;
        if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return res.status(400).json({mensagem: "Projeto inválido."});

        let conn;
        try {
            conn = await getConn();

            const veTudo = await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO);
            if (!veTudo && !(await participaDoProjeto(conn, id, usuario.id))) {
                return res.status(403).json({mensagem: "Você não participa deste projeto."});
            }

            const resultado = await conn.execute<any>(
                `SELECT u.id_usuario AS "id", u.nome_usuario || ' ' || u.sobrenome_usuario AS "nome",
                        u.email AS "email", pa.cargo AS "cargo"
                   FROM participa pa
                   JOIN usuario u ON u.id_usuario = pa.id_usuario
                  WHERE pa.cod_projeto = :id
                  ORDER BY "nome"`,
                {id}
            );
            return res.status(200).json(resultado.rows ?? []);
        } catch (erro) {
            console.error(erro);
            return res.status(500).json({mensagem: "Erro ao buscar a equipe do projeto."});
        } finally {
            if (conn) await conn.close();
        }
    });

    // POST /projetos/:id/membros -> coloca uma pessoa no projeto já com o cargo
    // Corpo: {idUsuario, cargo}
    app.post("/projetos/:id/membros", async (req: Request, res: Response) => {
        const id = Number(req.params.id);
        const {idUsuario} = req.body ?? {};
        const cargo = cargoValido(req.body?.cargo);

        if (!Number.isInteger(id)) return res.status(400).json({mensagem: "Projeto inválido."});
        if (!Number.isInteger(idUsuario)) return res.status(400).json({mensagem: "Escolha o usuário."});
        if (!cargo) return res.status(400).json({mensagem: `O cargo deve ter entre 1 e ${TAMANHO_MAX_CARGO} caracteres.`});

        let conn;
        try {
            conn = await getConn();

            if (!(await podeGerenciarEquipe(conn, req, id))) {
                return res.status(403).json({mensagem: "Você não pode alterar a equipe deste projeto."});
            }

            // O projeto e o usuário precisam existir
            const rProjeto = await conn.execute<any>(`SELECT COUNT(*) AS "total" FROM projeto WHERE cod_projeto = :id`, {id});
            if (!rProjeto.rows?.[0].total) return res.status(404).json({mensagem: "Projeto não encontrado."});
            const rUsuario = await conn.execute<any>(`SELECT COUNT(*) AS "total" FROM usuario WHERE id_usuario = :idUsuario`, {idUsuario});
            if (!rUsuario.rows?.[0].total) return res.status(404).json({mensagem: "Usuário não encontrado."});

            if (await participaDoProjeto(conn, id, idUsuario)) {
                return res.status(409).json({mensagem: "Este usuário já participa do projeto. Altere o cargo dele."});
            }

            await conn.execute(
                `INSERT INTO participa (cod_projeto, id_usuario, cargo) VALUES (:id, :idUsuario, :cargo)`,
                {id, idUsuario, cargo},
                {autoCommit: true}
            );
            return res.status(201).json({mensagem: "Membro adicionado ao projeto.", id: idUsuario, cargo});
        } catch (erro) {
            // ORA-00001: a pessoa entrou no projeto no mesmo instante por outra requisição
            if ((erro as {errorNum?: number}).errorNum === 1) {
                return res.status(409).json({mensagem: "Este usuário já participa do projeto."});
            }
            console.error(erro);
            return res.status(500).json({mensagem: "Erro ao adicionar membro ao projeto."});
        } finally {
            if (conn) await conn.close();
        }
    });

    // PUT /projetos/:id/membros/:idUsuario/cargo -> altera o cargo de uma pessoa no projeto
    // Corpo: {cargo}
    app.put("/projetos/:id/membros/:idUsuario/cargo", async (req: Request, res: Response) => {
        const id = Number(req.params.id);
        const idUsuario = Number(req.params.idUsuario);
        const cargo = cargoValido(req.body?.cargo);

        if (!Number.isInteger(id) || !Number.isInteger(idUsuario)) {
            return res.status(400).json({mensagem: "Projeto ou usuário inválido."});
        }
        if (!cargo) return res.status(400).json({mensagem: `O cargo deve ter entre 1 e ${TAMANHO_MAX_CARGO} caracteres.`});

        let conn;
        try {
            conn = await getConn();

            if (!(await podeGerenciarEquipe(conn, req, id))) {
                return res.status(403).json({mensagem: "Você não pode alterar a equipe deste projeto."});
            }

            const resultado = await conn.execute(
                `UPDATE participa SET cargo = :cargo WHERE cod_projeto = :id AND id_usuario = :idUsuario`,
                {cargo, id, idUsuario},
                {autoCommit: true}
            );
            // Nenhuma linha alterada: a pessoa não participa desse projeto
            if (!resultado.rowsAffected) {
                return res.status(404).json({mensagem: "Este usuário não participa do projeto."});
            }
            return res.status(200).json({id: idUsuario, cargo});
        } catch (erro) {
            console.error(erro);
            return res.status(500).json({mensagem: "Erro ao atualizar o cargo."});
        } finally {
            if (conn) await conn.close();
        }
    });
}
