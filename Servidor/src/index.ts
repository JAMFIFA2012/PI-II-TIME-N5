// Importações
import express, {NextFunction, Request, Response} from "express";
import cors from "cors";
import session from "express-session";
import path from "node:path";
import {marked} from "marked";
import "dotenv/config";
import {initPool, getConn, closePool} from "./db";
import {autenticar, exigirLogin, exigirPermissao, Permissao, usuarioTemPermissao} from "./autenticacao"
 
 
// Criação do app Express
const app = express();
app.use(express.json()); // Permite ler o corpo das requisições em JSON
app.use(cors()); // Libera o acesso de outras origens
const PORT = Number(process.env.PORT ?? 3000); // Porta definida no .env, ou 3000 se não houver
 
// Segredo usado para assinar o cookie da sessão (definido no .env)
const segredo = process.env.SESSION_SECRET;
// Não iniciao servidor se não existir ou tiver menos de 32 caracteres
if (!segredo || segredo.length < 32) {
    throw new Error("SESSION_SECRET precisa ser definida no .env com pelo menos 32 caracteres aleatórios.")
}
 
// Caminho da pasta do frontend
const pastaFrontend = path.resolve(__dirname, "../frontend");
 
// Libera os arquivos estáticos das pastas css e js do frontend
for (const pasta of ["css", "js"]) {
  app.use(`/${pasta}`, express.static(path.join(pastaFrontend, pasta)));
}
 
 
// Cria o pool de conexões, liga o servidor e prepara o encerramento
async function iniciarServidor() {
    try {
        await initPool(); // Cria o pool de conexões com o Oracle
        app.listen(PORT, () => {
            console.log(`Servidor ativo na porta ${PORT}`); // Avisa que o servidor está no ar
        });
        // Quando o processo for interrompido, encerra o pool antes
        process.on("SIGINT", encerrarServidor);
        process.on("SIGTERM", encerrarServidor);
    } catch (erro) {
        console.error("Falha ao iniciar o servidor:", erro);
        process.exit(1); // Encerra o processo com erro
    }
}
 
// Fecha o pool de conexões e finaliza o processo
async function encerrarServidor() {
    try {
        await closePool();
        console.log("Pool de conexões encerrado.");
        process.exit(0); // Encerra o processo
    } catch (erro) {
        console.error("Falha ao encerrar o pool:", erro);
        process.exit(1);
    }
}
 
// Converte o Markdown guardado no banco (BLOB em Buffer) para HTML
async function markdownParaHtml(arquivo: any) {
    if (!arquivo) return ""; // Devolve texto vazio se estiver sem conteúdo
    return await marked.parse(arquivo.toString());
}
 
// Monta o filtro (condição SQL e binds) das demandas que o usuário pode ver, de acordo com as permissões do grupo
async function escopoDemandas(idUsuario: number, grupo: number) {
    // Quem pode visualizar tudo enxerga todas as demandas (1 = 1 é sempre verdadeiro)
    if (await usuarioTemPermissao(grupo, Permissao.VISUALIZAR_TUDO)) {
        return {condicao: "1 = 1", binds: {}};
    }
    const verProjetos = await usuarioTemPermissao(grupo, Permissao.VER_PROJETOS_VINCULADOS);
    const editaProjetos = await usuarioTemPermissao(grupo, Permissao.EDITAR_DEMANDA_PROJETO);
    // Quem vê e edita os projetos vinculados enxerga as próprias demandas e as dos projetos em que participa
    if (verProjetos && editaProjetos) {
        return {
            condicao: `(d.id_usuario = :usuario
                        OR d.cod_projeto IN (SELECT cod_projeto FROM participa WHERE id_usuario = :usuario))`,
            binds: {usuario: idUsuario}
        };
    }
    // Nos demais casos, enxerga apenas as demandas atribuídas a ele
    return {condicao: "d.id_usuario = :usuario", binds: {usuario: idUsuario}};
}
 
iniciarServidor();
 
 
// Configuração da sessão
app.use(session({
    name: "hgp.sid", // Nome do cookie da sessão
    secret: segredo, // Segredo do cookie
    resave: false, // Não salva a sessão de novo se nada mudou
    saveUninitialized: false, // Não cria sessão para quem não fez login
    rolling: true, // Para fazer o cookie ser renovado enquanto o usuario estiver na página
    cookie: {
        httpOnly: true, // Impede o JavaScript do navegador de ler o cookie
        sameSite: "lax", // Protege contra envio do cookie em requisições de outros sites
        secure: false, // Funciona em HTTP
        maxAge: 60*60*1000 // Validade de 1 hora
    }
}));
 
// Impede o navegador de guardar as respostas em cache
app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});
 
// Proteção contra requisições de outras origens que alterem dados
app.use((req: Request, res: Response, next: NextFunction) => {
    const origem = req.get("Origin"); // Origem enviada pelo navegador
    const origemEsperada = `${req.protocol}://${req.get("Host")}`; // Origem do próprio servidor
    const alteraDados = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method); // Métodos que alteram dados
    // Bloqueia se alterar dados e a origem for diferente da esperada
    if (alteraDados && origem && origem !== origemEsperada) {
        return res.status(403).json({mensagem: "Origem da requisição não permitida."});
    }
    return next();
});
 
// Páginas do frontend: sem login, só a página de login é acessível, o resto redireciona para ela
app.use("/pages", (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.usuario && req.path !== "/login.html") return res.redirect("/pages/login.html");
    return next();
}, express.static(path.join(pastaFrontend, "pages")));
 
// Consultar "autenticacao.ts" para ver a lista de permissões
// Proteção das rotas: exige login e a permissão se necessário
app.use("/usuarios", exigirLogin, exigirPermissao(Permissao.VISUALIZAR_TUDO));
app.use("/comentarios", exigirLogin, exigirPermissao(6)); // 6 = VER_TODOS_COMENTARIOS
app.use("/demandas", exigirLogin);
 
 
// Rota de teste
app.get("/", async (req: Request, res: Response, next: NextFunction) => {
    res.send("Olá, Mundo!");
});
 
// Página inicial do frontend
app.get(["/", "/index.html"], (req, res) => {
  return res.sendFile("index.html", {root: pastaFrontend});
});
 
// Login (autenticar do autenticacao.ts)
app.post("/login", autenticar);
 
// Logout: destroi a sessão e limpa o cookie
app.post("/logout", exigirLogin, (req: Request, res: Response, next: NextFunction) => {
    req.session.destroy((erro) => {
        if (erro) return next(erro);
        res.clearCookie("hgp.sid", { path: "/", httpOnly: true, sameSite: "lax", secure: false });
        return res.json({mensagem: "Sessão encerrada."});
    });
});
 
// Devolve os dados do usuário logado
app.get("/sessao", exigirLogin, (req: Request, res: Response) => {
    return res.json(req.session.usuario);
});
 
// Lista os usuários, podendo filtrar pelo nome do grupo (com ?grupo=)
app.get("/usuarios", async (req: Request, res: Response) => {
    const grupo = String(req.query.grupo ?? ""); // Nome do grupo informado, ou texto vazio
    let conn; // Conexão com o banco de dados
    try {
        conn = await getConn();
 
        // Seleciona os dados do usuário (sem o hash da senha)
        let sql = `SELECT id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email
        FROM usuario`
 
        // Se foi informado um grupo, filtra pelos usuários desse grupo
        if (grupo) {
            sql += ` WHERE cod_grupo IN (SELECT cod_grupo FROM grupo WHERE nome_grupo = :grupo)`
        }
 
        const result = await conn.execute(sql, grupo ? {grupo}: {});
        return res.status(200).json(result.rows ?? null)
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar usuários."})
    } finally {
        if (conn) await conn.close(); // Devolve a conexão
    }
});
 
// Busca um usuário pelo id
app.get("/usuarios/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn; try {
        conn = await getConn();
        const result = await conn.execute(
        `SELECT id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email
        FROM usuario
        WHERE id_usuario = :id`,
            {id}
        );
        return res.status(200).json(result.rows?.[0] ?? null) // Primeira linha, ou null se não existir
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar usuário."})
    } finally {
        if (conn) await conn.close();
    }
})
 
// Lista todos os comentários (exige a permissão de ver todos os comentários)
app.get("/comentarios", async (req: Request, res: Response) => {
    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
        `SELECT cod_comentario, id_usuario, cod_demanda, conteudo, data_hora_comentario
        FROM comentario`
        );
        return res.status(200).json(result.rows ?? null)
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar comentários."})
    } finally {
        if (conn) await conn.close();
    }
});
 
// Lista as demandas que o usuário pode ver, com filtros, busca e ordenação
app.get("/demandas", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    // Filtros e ordenação recebidos pela URL
    const {status, prioridade, tipo, projeto, responsavel, busca, ordenar, direcao} = req.query;
 
    // Define a coluna e o sentido da ordenação (padrão: prazo crescente)
    let coluna = "d.prazo_demanda";
    let sentido = direcao === "desc" ? "DESC" : "ASC";
    if (ordenar === "criacao") coluna = "d.dt_criacao_demanda";
    if (ordenar === "status") coluna = "d.status_demanda";
    if (ordenar === "prioridade") {
        coluna = "d.prioridade_demanda";
        sentido = direcao === "desc" ? "ASC" : "DESC"; // Invertido (a maior prioridade vem primeiro)
    }
 
    let conn;
    try {
        // Condição de quais demandas o usuário pode ver
        const escopo = await escopoDemandas(usuario.id, usuario.grupo);
        const binds: any = escopo.binds; // Valores dos binds (:usuario, :status, etc.)
 
        // Seleciona os dados da demanda, nome do projeto, responsável e contagem de tarefas
        let sql = `SELECT d.cod_demanda AS "id", d.titulo_demanda AS "titulo", d.status_demanda AS "status",
                    d.desc_curta_demanda AS "descCurta", d.prioridade_demanda AS "prioridade", d.tipo_demanda AS "tipo",
                    d.prazo_demanda AS "prazo", p.nome_projeto AS "projeto",
                    d.dt_criacao_demanda AS "dataCriacao",
                    d.dt_atualizacao_demanda AS "dataAtualizacao",
                    (SELECT u.nome_usuario || ' ' || u.sobrenome_usuario
                       FROM usuario u
                      WHERE u.id_usuario = d.id_usuario) AS "responsavel",
                    (SELECT COUNT(*) FROM tarefa t
                      WHERE t.cod_demanda = d.cod_demanda) AS "totalTarefas",
                    (SELECT COUNT(*) FROM tarefa t
                      WHERE t.cod_demanda = d.cod_demanda AND t.status_tarefa = 4) AS "tarefasConcluidas"
             FROM demanda d
             JOIN projeto p ON p.cod_projeto = d.cod_projeto
             WHERE ${escopo.condicao}`;
 
        // Adiciona cada filtro apenas se ele foi informado
        if (status) { sql += " AND d.status_demanda = :status"; binds.status = Number(status); }
        if (prioridade) { sql += " AND d.prioridade_demanda = :prioridade"; binds.prioridade = Number(prioridade); }
        if (tipo) { sql += " AND d.tipo_demanda = :tipo"; binds.tipo = Number(tipo); }
        if (projeto) { sql += " AND d.cod_projeto = :projeto"; binds.projeto = Number(projeto); }
        // "sem" mostra as demandas sem responsável, senão filtra pelo responsável informado
        if (responsavel === "sem") {
            sql += " AND d.id_usuario IS NULL";
        } else if (responsavel) {
            sql += " AND d.id_usuario = :responsavel";
            binds.responsavel = Number(responsavel);
        }
        // Busca pelo texto no título, na descrição curta e no arquivo de descrição (ignora maiúsculas e minúsculas)
        if (busca) {
            sql += ` AND (LOWER(d.titulo_demanda) LIKE '%' || LOWER(:busca) || '%'
                       OR LOWER(d.desc_curta_demanda) LIKE '%' || LOWER(:busca) || '%'
                       OR DBMS_LOB.INSTR(d.desc_arquivo_demanda, UTL_RAW.CAST_TO_RAW(:busca)) > 0)`;
            binds.busca = busca;
        }
 
        // Ordena pela coluna escolhida e pelo código da demanda
        sql += ` ORDER BY ${coluna} ${sentido}, d.cod_demanda`;
 
        conn = await getConn();
        const resultado = await conn.execute<any>(sql, binds);
        return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar demandas."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Devolve as opções dos filtros (projetos e responsáveis) das demandas que o usuário pode ver
app.get("/demandas/filtros", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    let conn;
    try {
        const escopo = await escopoDemandas(usuario.id, usuario.grupo);
        conn = await getConn();
 
        // Projetos que têm demandas dentro do escopo do usuário
        const projetos = await conn.execute<any>(
            `SELECT DISTINCT p.cod_projeto AS "id", p.nome_projeto AS "nome"
             FROM demanda d
             JOIN projeto p ON p.cod_projeto = d.cod_projeto
             WHERE ${escopo.condicao}
             ORDER BY "nome"`,
            escopo.binds
        );
 
        // Responsáveis que têm demandas dentro do escopo do usuário
        const responsaveis = await conn.execute<any>(
            `SELECT DISTINCT u.id_usuario AS "id", u.nome_usuario || ' ' || u.sobrenome_usuario AS "nome"
             FROM demanda d
             JOIN usuario u ON u.id_usuario = d.id_usuario
             WHERE ${escopo.condicao}
             ORDER BY "nome"`,
            escopo.binds
        );
 
        return res.status(200).json({
            projetos: projetos.rows ?? [],
            responsaveis: responsaveis.rows ?? []
        });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar filtros."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Busca os detalhes de uma demanda, com a descrição e as tarefas
app.get("/demandas/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn;
    try {
        conn = await getConn();
 
        // Dados da demanda, nome do projeto e responsável
        const rDemanda = await conn.execute<any>(
            `SELECT d.cod_demanda AS "id", d.titulo_demanda AS "titulo", d.status_demanda AS "status",
                    d.prioridade_demanda AS "prioridade", d.tipo_demanda AS "tipo",
                    d.prazo_demanda AS "prazo", d.desc_arquivo_demanda AS "arquivo",
                    p.nome_projeto AS "projeto",
                    (SELECT u.nome_usuario || ' ' || u.sobrenome_usuario
                       FROM usuario u
                      WHERE u.id_usuario = d.id_usuario) AS "responsavel",
                    d.dt_criacao_demanda AS "dataCriacao",
                    d.dt_atualizacao_demanda AS "dataAtualizacao"
             FROM demanda d
             JOIN projeto p ON p.cod_projeto = d.cod_projeto
             WHERE d.cod_demanda = :id`,
            {id}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});
 
        // Tarefas da demanda
        const rTarefas = await conn.execute<any>(
            `SELECT cod_tarefa AS "id", titulo_tarefa AS "titulo", status_tarefa AS "status",
                    desc_arquivo_tarefa AS "arquivo"
             FROM tarefa
             WHERE cod_demanda = :id
             ORDER BY cod_tarefa`,
            {id}
        );
        const tarefas = rTarefas.rows ?? [];
 
        // Para cada tarefa: marca se está concluída (status 4), converte a descrição para HTML e remove o arquivo bruto
        for (const tarefa of tarefas) {
            tarefa.concluida = tarefa.status === 4;
            tarefa.descricaoHtml = await markdownParaHtml(tarefa.arquivo);
            tarefa.arquivo = null;
        }
 
        // Converte a descrição da demanda para HTML e remove o arquivo bruto
        demanda.descricaoHtml = await markdownParaHtml(demanda.arquivo);
        demanda.arquivo = null;
        demanda.tarefas = tarefas;
 
        return res.status(200).json(demanda);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Lista os comentários de uma demanda (somente os feitos pelo responsável dela)
app.get("/demandas/:id/comentarios", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn;
    try {
        conn = await getConn();
 
        const resultado = await conn.execute<any>(
            `SELECT c.cod_comentario AS "id", c.conteudo AS "conteudo",
                    c.data_hora_comentario AS "dataHora",
                    u.nome_usuario AS "nome", u.sobrenome_usuario AS "sobrenome"
             FROM comentario c
             JOIN demanda d ON d.cod_demanda = c.cod_demanda
             JOIN usuario u ON u.id_usuario = c.id_usuario
             WHERE c.cod_demanda = :id
               AND c.id_usuario = d.id_usuario
             ORDER BY c.data_hora_comentario DESC, c.cod_comentario DESC`,
            {id}
        );
 
        return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar comentários da demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Registra um comentário em uma demanda (exige a permissão de comentar)
app.post("/demandas/:id/comentarios", exigirPermissao(Permissao.COMENTAR), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const id = Number(req.params.id);
    const {conteudo} = req.body ?? {};
    // O comentário precisa ser um texto não vazio com até 900 caracteres
    if (typeof conteudo !== "string" || !conteudo.trim() || conteudo.length > 900) {
        return res.status(400).json({mensagem: "O comentário deve ter entre 1 e 900 caracteres."});
    }
 
    let conn;
    try {
        conn = await getConn();
        // O novo código é o maior código existente + 1 (começa em 0 se a tabela estiver vazia)
        await conn.execute<any>(
            `INSERT INTO comentario (cod_comentario, id_usuario, cod_demanda, conteudo, data_hora_comentario)
             VALUES ((SELECT NVL(MAX(cod_comentario), -1) + 1 FROM comentario),
                     :usuario, :demanda, :conteudo, SYSDATE)`,
            {usuario: usuario.id, demanda: id, conteudo: conteudo.trim()},
            {autoCommit: true} // Confirma a alteração no banco
        );
 
        return res.status(201).json({mensagem: "Comentário registrado."});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao registrar comentário."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Marca uma tarefa como concluída ou não concluída (somente o responsável pela demanda)
app.post("/demandas/:idDemanda/tarefas/:idTarefa", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const idDemanda = Number(req.params.idDemanda);
    const idTarefa = Number(req.params.idTarefa);
    const {concluida} = req.body ?? {};
    // O valor enviado precisa ser true ou false
    if (typeof concluida !== "boolean") {
        return res.status(400).json({mensagem: "Informe se a tarefa está concluída (true ou false)."});
    }
 
    let conn;
    try {
        conn = await getConn();
 
        // Busca o status da demanda, desde que ela seja do usuário logado
        const rDemanda = await conn.execute<any>(
            `SELECT status_demanda AS "status"
               FROM demanda
              WHERE cod_demanda = :idDemanda
                AND id_usuario = :usuario`,
            {idDemanda, usuario: usuario.id}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) {
            return res.status(404).json({mensagem: "Demanda não encontrada ou não atribuída a você."});
        }
        // Só permite alterar as tarefas se a demanda estiver em andamento (status 2)
        if (demanda.status !== 2) {
            return res.status(400).json({mensagem: "As tarefas só podem ser alteradas enquanto a demanda estiver em andamento."});
        }
 
        // Status da tarefa: 4 = concluída, 2 = em andamento
        const resultado = await conn.execute<any>(
            `UPDATE tarefa
                SET status_tarefa = :status
              WHERE cod_tarefa = :idTarefa
                AND cod_demanda = :idDemanda`,
            {status: concluida ? 4 : 2, idTarefa, idDemanda},
            {autoCommit: true}
        );
        // Se nenhuma linha foi alterada, a tarefa não existe nessa demanda
        if (!resultado.rowsAffected) {
            return res.status(404).json({mensagem: "Tarefa não encontrada."});
        }
 
        return res.status(200).json({id: idTarefa, concluida});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao atualizar tarefa."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Inicia a demanda: Aberta (1) -> Em andamento (2)
app.post("/demandas/:id/iniciar", exigirPermissao(Permissao.AVANCAR_STATUS_ATRIBUIDA), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const id = Number(req.params.id);
 
    let conn;
    try {
        conn = await getConn();
 
        // Busca o status e o responsável da demanda
        const rDemanda = await conn.execute<any>(
            `SELECT status_demanda AS "status", id_usuario AS "responsavel"
               FROM demanda
              WHERE cod_demanda = :id`,
            {id}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});
        // Só o responsável pode iniciar a demanda
        if (demanda.responsavel !== usuario.id) {
            return res.status(403).json({mensagem: "Demanda não atribuída ao usuário atual."});
        }
        // A demanda precisa estar aberta (status 1)
        if (demanda.status !== 1) {
            return res.status(400).json({mensagem: "A demanda não está aberta."});
        }
 
        // Muda o status para Em andamento e atualiza a data de atualização
        await conn.execute<any>(
            `UPDATE demanda
                SET status_demanda = 2,
                    dt_atualizacao_demanda = SYSDATE
              WHERE cod_demanda = :id`,
            {id}
        );
 
        // Registra a mudança de status no histórico de alterações (de 1 para 2)
        await conn.execute<any>(
            `INSERT INTO hist_alt (cod_hist, id_usuario, cod_demanda, tipo_alteracao, data_hora_historico, valor_anterior, valor_novo)
             VALUES ((SELECT NVL(MAX(cod_hist), -1) + 1 FROM hist_alt),
                     :usuario, :id, 1, SYSDATE, '1', '2')`,
            {usuario: usuario.id, id},
            {autoCommit: true} // Confirma o UPDATE e o INSERT juntos
        );
 
        return res.status(200).json({id, status: 2});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao iniciar demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Entrega a demanda: Em andamento (2) -> Em revisão (3)
app.post("/demandas/:id/entregar", exigirPermissao(Permissao.AVANCAR_STATUS_ATRIBUIDA), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const id = Number(req.params.id);
 
    let conn;
    try {
        conn = await getConn();
 
        // Busca o status e o responsável da demanda
        const rDemanda = await conn.execute<any>(
            `SELECT status_demanda AS "status", id_usuario AS "responsavel"
               FROM demanda
              WHERE cod_demanda = :id`,
            {id}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});
        // Só o responsável pode entregar a demanda
        if (demanda.responsavel !== usuario.id) {
            return res.status(403).json({mensagem: "Esta demanda não está atribuída a você."});
        }
        // A demanda precisa estar em andamento (status 2)
        if (demanda.status !== 2) {
            return res.status(400).json({mensagem: "Somente demandas em andamento podem ser entregues."});
        }
 
        // Conta as tarefas que ainda não estão concluídas (status diferente de 4)
        const rTarefas = await conn.execute<any>(
            `SELECT COUNT(*) AS "pendentes"
               FROM tarefa
              WHERE cod_demanda = :id
                AND status_tarefa <> 4`,
            {id}
        );
        // Só entrega se todas as tarefas estiverem concluídas
        if (rTarefas.rows?.[0].pendentes > 0) {
            return res.status(400).json({mensagem: "É necessário concluir todas as tarefas antes de entregar a demanda."});
        }
 
        // Muda o status para Em revisão e atualiza a data de atualização
        await conn.execute<any>(
            `UPDATE demanda
                SET status_demanda = 3,
                    dt_atualizacao_demanda = SYSDATE
              WHERE cod_demanda = :id`,
            {id}
        );
 
        // Registra a mudança de status no histórico de alterações (de 2 para 3)
        await conn.execute<any>(
            `INSERT INTO hist_alt (cod_hist, id_usuario, cod_demanda, tipo_alteracao, data_hora_historico, valor_anterior, valor_novo)
             VALUES ((SELECT NVL(MAX(cod_hist), -1) + 1 FROM hist_alt),
                     :usuario, :id, 1, SYSDATE, '2', '3')`,
            {usuario: usuario.id, id},
            {autoCommit: true}
        );
 
        return res.status(200).json({id, status: 3});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao entregar demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Busca a descrição da demanda em Markdown e em HTML
app.get("/demandas/:id/descricao", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn;
    try {
        conn = await getConn();
        const resultado = await conn.execute<any>(
            `SELECT desc_arquivo_demanda AS "arquivo" FROM demanda WHERE cod_demanda = :id`,
            {id}
        );
        const linha = resultado.rows?.[0];
        if (!linha) return res.status(404).json({mensagem: "Demanda não encontrada."});
 
        return res.status(200).json({
            markdown: linha.arquivo ? linha.arquivo.toString() : "", // Texto original para edição
            descricaoHtml: await markdownParaHtml(linha.arquivo) // Texto convertido para exibição
        });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar descrição da demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Salva a descrição (Markdown) da demanda, somente pelo responsável
app.put("/demandas/:id/descricao", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const id = Number(req.params.id);
    const {markdown} = req.body ?? {};
    // O conteúdo enviado precisa ser um texto
    if (typeof markdown !== "string") {
        return res.status(400).json({mensagem: "Envie o conteúdo da descrição."});
    }
 
    // Converte o texto em Buffer para guardar no BLOB
    const arquivo = Buffer.from(markdown);
 
    let conn;
    try {
        conn = await getConn();
        // O filtro por id_usuario garante que só o responsável consegue alterar
        const resultado = await conn.execute<any>(
            `UPDATE demanda
                SET desc_arquivo_demanda = :arquivo,
                    dt_atualizacao_demanda = SYSDATE
              WHERE cod_demanda = :id
                AND id_usuario = :usuario`,
            {arquivo, id, usuario: usuario.id},
            {autoCommit: true}
        );
        // Se nenhuma linha foi alterada, a demanda não existe ou não é do usuário
        if (!resultado.rowsAffected) {
            return res.status(404).json({mensagem: "Demanda não encontrada ou não atribuída a você."});
        }
        return res.status(200).json({descricaoHtml: await markdownParaHtml(arquivo)});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao salvar descrição da demanda."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Busca a descrição de uma tarefa em Markdown e em HTML
app.get("/demandas/:idDemanda/tarefas/:idTarefa/descricao", async (req: Request, res: Response) => {
    const idDemanda = Number(req.params.idDemanda);
    const idTarefa = Number(req.params.idTarefa);
    let conn;
    try {
        conn = await getConn();
        const resultado = await conn.execute<any>(
            `SELECT desc_arquivo_tarefa AS "arquivo"
               FROM tarefa
              WHERE cod_tarefa = :idTarefa AND cod_demanda = :idDemanda`,
            {idTarefa, idDemanda}
        );
        const linha = resultado.rows?.[0];
        if (!linha) return res.status(404).json({mensagem: "Tarefa não encontrada."});
 
        return res.status(200).json({
            markdown: linha.arquivo ? linha.arquivo.toString() : "",
            descricaoHtml: await markdownParaHtml(linha.arquivo)
        });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar descrição da tarefa."});
    } finally {
        if (conn) await conn.close();
    }
});
 
// Salva a descrição (Markdown) de uma tarefa, somente pelo responsável da demanda
app.put("/demandas/:idDemanda/tarefas/:idTarefa/descricao", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});
 
    const idDemanda = Number(req.params.idDemanda);
    const idTarefa = Number(req.params.idTarefa);
    const {markdown} = req.body ?? {};
    if (typeof markdown !== "string") {
        return res.status(400).json({mensagem: "Envie o conteúdo da descrição."});
    }
 
    const arquivo = Buffer.from(markdown);
 
    let conn;
    try {
        conn = await getConn();
        // O filtro final garante que a demanda da tarefa pertence ao usuário logado
        const resultado = await conn.execute<any>(
            `UPDATE tarefa
                SET desc_arquivo_tarefa = :arquivo
              WHERE cod_tarefa = :idTarefa
                AND cod_demanda = :idDemanda
                AND cod_demanda IN (SELECT cod_demanda FROM demanda WHERE id_usuario = :usuario)`,
            {arquivo, idTarefa, idDemanda, usuario: usuario.id},
            {autoCommit: true}
        );
        if (!resultado.rowsAffected) {
            return res.status(404).json({mensagem: "Tarefa não encontrada ou não atribuída a você."});
        }
        return res.status(200).json({descricaoHtml: await markdownParaHtml(arquivo)});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao salvar descrição da tarefa."});
    } finally {
        if (conn) await conn.close();
    }
});
 