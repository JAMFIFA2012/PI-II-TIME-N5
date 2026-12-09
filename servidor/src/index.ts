// Autor: Alisson Gabriel Sanita

// Importações
import express, {NextFunction, Request, Response} from "express";
import cors from "cors";
import session from "express-session";
import path from "node:path";
import {marked} from "marked";
import "dotenv/config";
import {initPool, getConn, closePool} from "./db";
import {autenticar, exigirLogin, exigirPermissao, Permissao, usuarioTemPermissao} from "./autenticacao"
import {registrarRotasPublicas} from "./usuarios";
import {registrarRotasMembros} from "./membros";
 
 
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
 
// Libera os arquivos estáticos das pastas css, js e assets do frontend
for (const pasta of ["css", "js", "assets"]) {
  app.use(`/${pasta}`, express.static(path.join(pastaFrontend, pasta)));
}
 
const formatoData = new Intl.DateTimeFormat("pt-BR");

 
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

async function registrarHistorico(conn: any, idUsuario: number, idDemanda: number, tipo: number, anterior: string | null, novo: string) {
    await conn.execute(
        `INSERT INTO hist_alt (cod_hist, id_usuario, cod_demanda, tipo_alteracao, data_hora_historico, valor_anterior, valor_novo)
         VALUES ((SELECT NVL(MAX(cod_hist), -1) + 1 FROM hist_alt),
                 :usuario, :demanda, :tipo, SYSDATE, :anterior, :novo)`,
        {usuario: idUsuario, demanda: idDemanda, tipo, anterior, novo}
    );
}

// Consulta a API externa BrasilAPI e devolve o nome do feriado nacional da data no formato: AAAA-MM-DD, ou null se não for feriado
async function verificarFeriado(data: string): Promise<string | null> {
    try {
        const ano = data.slice(0, 4);
        const resposta = await fetch(`https://brasilapi.com.br/api/feriados/v1/${ano}`);
        if (!resposta.ok) return null; // Se ocorrer erro na API não vai bloquear o cadastro
        const feriados: {date: string, name: string}[] = await resposta.json();
        return feriados.find(f => f.date === data)?.name ?? null;
    } catch {
        return null; // Se ocorrer um erro não vai bloquear o cadastro
    }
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
 
// Rotas públicas novas: arquivos de login/cadastro sem sessão e POST /usuarios (precisam vir antes das proteções abaixo)
registrarRotasPublicas(app, pastaFrontend);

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
app.use("/projetos", exigirLogin);
app.use("/dashboard", exigirLogin);
app.use("/historico", exigirLogin, exigirPermissao(Permissao.VER_HISTORICO));
 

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
        `SELECT c.cod_comentario AS "id", c.cod_demanda AS "demanda", d.titulo_demanda AS "tituloDemanda",
                u.nome_usuario || ' ' || u.sobrenome_usuario AS "usuario",
                c.conteudo AS "conteudo", c.data_hora_comentario AS "dataHora"
           FROM comentario c
           JOIN demanda d ON d.cod_demanda = c.cod_demanda
           JOIN usuario u ON u.id_usuario = c.id_usuario
          ORDER BY c.data_hora_comentario DESC, c.cod_comentario DESC`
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
                    p.nome_projeto AS "projeto", d.desc_curta_demanda AS "descCurta",
                    d.cod_projeto AS "codProjeto", d.id_usuario AS "idResponsavel",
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
 
// Cadastra uma tarefa em uma demanda (líder ou administrador com permissão de criar demandas)
app.post("/demandas/:idDemanda/tarefas", exigirPermissao(Permissao.CRIAR_DEMANDA), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const idDemanda = Number(req.params.idDemanda);
    const {titulo} = req.body ?? {};

    if (!Number.isSafeInteger(idDemanda) || idDemanda < 0) {
        return res.status(400).json({mensagem: "Demanda inválida."});
    }
    if (typeof titulo !== "string" || !titulo.trim() || titulo.trim().length > 100) {
        return res.status(400).json({mensagem: "O título da tarefa deve ter entre 1 e 100 caracteres."});
    }

    let conn;
    try {
        conn = await getConn();

        // Confirma que a demanda existe e identifica o projeto ao qual pertence.
        const rDemanda = await conn.execute<any>(
            `SELECT cod_projeto AS "projeto", prazo_demanda AS "prazo"
               FROM demanda
              WHERE cod_demanda = :idDemanda`,
            {idDemanda}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) {
            return res.status(404).json({mensagem: "Demanda não encontrada."});
        }

        // O prazo da tarefa é herdado da demanda. Como PRAZO_TAREFA é NOT NULL,
        // não permite cadastrar tarefa enquanto a demanda não tiver prazo definido.
        if (!demanda.prazo) {
            return res.status(400).json({
                mensagem: "Defina um prazo para esta demanda antes de cadastrar uma tarefa. A tarefa herdará esse prazo automaticamente."
            });
        }

        // Líderes só podem criar tarefas em projetos dos quais participam.
        // Usuários com permissão de visualizar tudo (administradores) podem criar em qualquer projeto.
        if (!(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
            const rParticipa = await conn.execute<any>(
                `SELECT COUNT(*) AS "total"
                   FROM participa
                  WHERE cod_projeto = :projeto
                    AND id_usuario = :usuario`,
                {projeto: demanda.projeto, usuario: usuario.id}
            );
            if (rParticipa.rows?.[0].total === 0) {
                return res.status(403).json({mensagem: "Você não participa deste projeto."});
            }
        }

        // A tarefa começa como Não iniciada (1), herda o prazo da demanda e
        // recebe a data de criação automaticamente pelo Oracle.
        await conn.execute<any>(
            `INSERT INTO tarefa (
                cod_tarefa,
                cod_demanda,
                titulo_tarefa,
                dt_criacao_tarefa,
                prazo_tarefa,
                tipo_tarefa,
                status_tarefa,
                prioridade_tarefa,
                desc_arquivo_tarefa
            )
            VALUES (
                (SELECT NVL(MAX(cod_tarefa), -1) + 1 FROM tarefa),
                :idDemanda,
                :titulo,
                SYSDATE,
                :prazo,
                1,
                1,
                3,
                NULL
            )`,
            {
                idDemanda,
                titulo: titulo.trim(),
                prazo: demanda.prazo
            },
            {autoCommit: true}
        );

        return res.status(201).json({mensagem: "Tarefa cadastrada."});
    } catch (erro) {
        console.error("Erro ao cadastrar tarefa:", erro);
        return res.status(500).json({mensagem: "Erro ao cadastrar tarefa. Consulte o terminal do servidor para mais detalhes."});
    } finally {
        if (conn) await conn.close();
    }
});


// Atualiza o status de uma tarefa (líder ou administrador com permissão de alterar status)
app.put("/demandas/:idDemanda/tarefas/:idTarefa/status", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const idDemanda = Number(req.params.idDemanda);
    const idTarefa = Number(req.params.idTarefa);
    const status = Number(req.body?.status);
    if (!Number.isSafeInteger(idDemanda) || !Number.isSafeInteger(idTarefa) || idDemanda < 0 || idTarefa < 0) {
        return res.status(400).json({mensagem: "Demanda ou tarefa inválida."});
    }
    if (!Number.isInteger(status) || status < 1 || status > 5) {
        return res.status(400).json({mensagem: "O status deve ser um código entre 1 e 5."});
    }

    let conn;
    try {
        conn = await getConn();
        const rDemanda = await conn.execute<any>(
            `SELECT d.cod_projeto AS "projeto", d.status_demanda AS "statusDemanda",
                    d.id_usuario AS "responsavel"
               FROM demanda d
               JOIN tarefa t ON t.cod_demanda = d.cod_demanda
              WHERE d.cod_demanda = :idDemanda
                AND t.cod_tarefa = :idTarefa`,
            {idDemanda, idTarefa}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Tarefa não encontrada nesta demanda."});

        const ehResponsavel = demanda.responsavel === usuario.id;
        const podeGerenciar = await usuarioTemPermissao(usuario.grupo, Permissao.ALTERAR_STATUS_PRIORIDADE_RESPONSAVEL);

        // Líderes/administradores podem escolher qualquer status nos projetos permitidos.
        if (podeGerenciar) {
            if (!ehResponsavel && !(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
                const rParticipa = await conn.execute<any>(
                    `SELECT COUNT(*) AS "total"
                       FROM participa
                      WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
                    {projeto: demanda.projeto, usuario: usuario.id}
                );
                if (rParticipa.rows?.[0].total === 0) {
                    return res.status(403).json({mensagem: "Você não participa deste projeto."});
                }
            }
        } else if (!ehResponsavel || demanda.statusDemanda !== 2 || ![2, 4].includes(status)) {
            // Mantém a regra anterior para membros: só o responsável pode marcar Em andamento/Concluída
            // enquanto a demanda estiver Em andamento.
            return res.status(403).json({mensagem: "Somente o responsável pode atualizar esta tarefa enquanto a demanda estiver em andamento."});
        }

        await conn.execute<any>(
            `UPDATE tarefa
                SET status_tarefa = :status
              WHERE cod_tarefa = :idTarefa AND cod_demanda = :idDemanda`,
            {status, idTarefa, idDemanda},
            {autoCommit: true}
        );
        return res.status(200).json({id: idTarefa, status, mensagem: "Status da tarefa atualizado."});
    } catch (erro) {
        console.error("Erro ao atualizar status da tarefa:", erro);
        return res.status(500).json({mensagem: "Erro ao atualizar o status da tarefa."});
    } finally {
        if (conn) await conn.close();
    }
});

// Exclui uma tarefa (líder do projeto ou administrador)
app.delete("/demandas/:idDemanda/tarefas/:idTarefa", exigirPermissao(Permissao.EDITAR_DEMANDA_PROJETO), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const idDemanda = Number(req.params.idDemanda);
    const idTarefa = Number(req.params.idTarefa);
    if (!Number.isSafeInteger(idDemanda) || !Number.isSafeInteger(idTarefa) || idDemanda < 0 || idTarefa < 0) {
        return res.status(400).json({mensagem: "Demanda ou tarefa inválida."});
    }

    let conn;
    try {
        conn = await getConn();
        const rDemanda = await conn.execute<any>(
            `SELECT cod_projeto AS "projeto"
               FROM demanda
              WHERE cod_demanda = :idDemanda`,
            {idDemanda}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});

        // Administradores podem excluir em qualquer projeto; líderes precisam participar dele.
        if (!(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
            const rParticipa = await conn.execute<any>(
                `SELECT COUNT(*) AS "total"
                   FROM participa
                  WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
                {projeto: demanda.projeto, usuario: usuario.id}
            );
            if (rParticipa.rows?.[0].total === 0) {
                return res.status(403).json({mensagem: "Você não participa deste projeto."});
            }
        }

        const resultado = await conn.execute<any>(
            `DELETE FROM tarefa WHERE cod_tarefa = :idTarefa AND cod_demanda = :idDemanda`,
            {idTarefa, idDemanda},
            {autoCommit: true}
        );
        if (!resultado.rowsAffected) return res.status(404).json({mensagem: "Tarefa não encontrada."});
        return res.status(200).json({id: idTarefa, mensagem: "Tarefa excluída."});
    } catch (erro) {
        console.error("Erro ao excluir tarefa:", erro);
        return res.status(500).json({mensagem: "Erro ao excluir tarefa."});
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
 
// Salva a descrição (Markdown) de uma tarefa (líder do projeto ou administrador)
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
        // Confirma que a tarefa pertence à demanda e verifica o acesso ao projeto.
        const rDemanda = await conn.execute<any>(
            `SELECT cod_projeto AS "projeto", id_usuario AS "responsavel"
               FROM demanda
              WHERE cod_demanda = :idDemanda`,
            {idDemanda}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});

        const ehResponsavel = demanda.responsavel === usuario.id;
        const podeGerenciar = await usuarioTemPermissao(usuario.grupo, Permissao.EDITAR_DEMANDA_PROJETO);
        if (!ehResponsavel && !podeGerenciar) {
            return res.status(403).json({mensagem: "Somente o responsável, um líder do projeto ou um administrador pode editar a descrição."});
        }
        if (podeGerenciar && !ehResponsavel && !(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
            const rParticipa = await conn.execute<any>(
                `SELECT COUNT(*) AS "total"
                   FROM participa
                  WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
                {projeto: demanda.projeto, usuario: usuario.id}
            );
            if (rParticipa.rows?.[0].total === 0) {
                return res.status(403).json({mensagem: "Você não participa deste projeto."});
            }
        }

        const resultado = await conn.execute<any>(
            `UPDATE tarefa
                SET desc_arquivo_tarefa = :arquivo
              WHERE cod_tarefa = :idTarefa AND cod_demanda = :idDemanda`,
            {arquivo, idTarefa, idDemanda},
            {autoCommit: true}
        );
        if (!resultado.rowsAffected) {
            return res.status(404).json({mensagem: "Tarefa não encontrada nesta demanda."});
        }
        return res.status(200).json({descricaoHtml: await markdownParaHtml(arquivo)});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao salvar descrição da tarefa."});
    } finally {
        if (conn) await conn.close();
    }
});

// Dashboard (conta as demandas que o usuário pode ver)
app.get("/dashboard", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    let conn;
    try {
        const escopo = await escopoDemandas(usuario.id, usuario.grupo);
        conn = await getConn();

        // Busca os campos necessários para contar
        const resultado = await conn.execute<any>(
            `SELECT d.cod_demanda AS "id", d.titulo_demanda AS "titulo", d.status_demanda AS "status",
                    d.prioridade_demanda AS "prioridade", d.tipo_demanda AS "tipo", d.prazo_demanda AS "prazo"
               FROM demanda d
              WHERE ${escopo.condicao}`,
            escopo.binds
        );
        const demandas = resultado.rows ?? [];

        // Data limite (7 dias)
        const limite = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        // As contagens feitas com filtros dos códigos de status, prioridade e tipo
        return res.status(200).json({
            total: demandas.length,
            porStatus: {
                1: demandas.filter((d) => d.status === 1).length,
                2: demandas.filter((d) => d.status === 2).length,
                3: demandas.filter((d) => d.status === 3).length,
                4: demandas.filter((d) => d.status === 4).length,
                5: demandas.filter((d) => d.status === 5).length
            },
            porPrioridade: {
                1: demandas.filter((d) => d.prioridade === 1).length,
                2: demandas.filter((d) => d.prioridade === 2).length,
                3: demandas.filter((d) => d.prioridade === 3).length,
                4: demandas.filter((d) => d.prioridade === 4).length
            },
            porTipo: {
                1: demandas.filter((d) => d.tipo === 1).length,
                2: demandas.filter((d) => d.tipo === 2).length,
                3: demandas.filter((d) => d.tipo === 3).length,
                4: demandas.filter((d) => d.tipo === 4).length
            },
            // Demandas críticas ainda não concluídas ou canceladas
            criticasAbertas: demandas.filter((d) => d.prioridade === 1 && d.status < 4),
            // Prazo até o limite e ainda não encerrada
            proximasDoPrazo: demandas.filter((d) => d.prazo && d.prazo <= limite && d.status < 4)
        });
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar dados do dashboard."});
    } finally {
        if (conn) await conn.close();
    }
});


// Cria um projeto. A permissão VISUALIZAR_TUDO é restrita ao perfil administrativo.
app.post("/projetos", exigirPermissao(Permissao.VISUALIZAR_TUDO), async (req: Request, res: Response) => {
    const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
    const descricao = typeof req.body?.descricao === "string" ? req.body.descricao.trim() : "";
    if (!nome) return res.status(400).json({mensagem: "Informe o nome do projeto."});
    if (nome.length > 100) return res.status(400).json({mensagem: "O nome do projeto deve ter até 100 caracteres."});
    if (descricao.length > 1000) return res.status(400).json({mensagem: "A descrição deve ter até 1000 caracteres."});

    let conn;
    try {
        conn = await getConn();
        const proximo = await conn.execute<any>(`SELECT NVL(MAX(cod_projeto), -1) + 1 AS "id" FROM projeto`);
        const id = Number(proximo.rows?.[0]?.id);
        await conn.execute(
            `INSERT INTO projeto (cod_projeto, nome_projeto, descricao_projeto)
             VALUES (:id, :nome, :descricao)`,
            {id, nome, descricao: descricao || null}
        );
        await conn.commit();
        return res.status(201).json({id, nome, descricao});
    } catch (erro) {
        if (conn) await conn.rollback();
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao cadastrar projeto. Verifique se a migração seq_projeto foi executada."});
    } finally {
        if (conn) await conn.close();
    }
});

// Atualiza nome e descrição de um projeto.
app.put("/projetos/:id", exigirPermissao(Permissao.VISUALIZAR_TUDO), async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
    const descricao = typeof req.body?.descricao === "string" ? req.body.descricao.trim() : "";
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({mensagem: "Projeto inválido."});
    if (!nome) return res.status(400).json({mensagem: "Informe o nome do projeto."});
    if (nome.length > 100) return res.status(400).json({mensagem: "O nome do projeto deve ter até 100 caracteres."});
    if (descricao.length > 1000) return res.status(400).json({mensagem: "A descrição deve ter até 1000 caracteres."});

    let conn;
    try {
        conn = await getConn();
        const resultado = await conn.execute(
            `UPDATE projeto SET nome_projeto = :nome, descricao_projeto = :descricao WHERE cod_projeto = :id`,
            {id, nome, descricao: descricao || null}
        );
        if (resultado.rowsAffected === 0) return res.status(404).json({mensagem: "Projeto não encontrado."});
        await conn.commit();
        return res.status(200).json({mensagem: "Projeto atualizado."});
    } catch (erro) {
        if (conn) await conn.rollback();
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao atualizar projeto."});
    } finally {
        if (conn) await conn.close();
    }
});

// Exclui um projeto e seus registros dependentes. Somente administradores podem executar esta ação.
app.delete("/projetos/:id", exigirPermissao(Permissao.VISUALIZAR_TUDO), async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({mensagem: "Projeto inválido."});
    }

    let conn;
    try {
        conn = await getConn();

        // Bloqueia o projeto durante a exclusão e evita remover um ID inexistente.
        const projeto = await conn.execute<any>(
            `SELECT cod_projeto AS "id" FROM projeto WHERE cod_projeto = :id FOR UPDATE`,
            {id}
        );
        if (!projeto.rows?.length) {
            return res.status(404).json({mensagem: "Projeto não encontrado."});
        }

        // Remove primeiro os registros filhos para respeitar as chaves estrangeiras.
        await conn.execute(
            `DELETE FROM comentario WHERE cod_demanda IN (SELECT cod_demanda FROM demanda WHERE cod_projeto = :id)`,
            {id}
        );
        await conn.execute(
            `DELETE FROM hist_alt WHERE cod_demanda IN (SELECT cod_demanda FROM demanda WHERE cod_projeto = :id)`,
            {id}
        );
        await conn.execute(
            `DELETE FROM tarefa WHERE cod_demanda IN (SELECT cod_demanda FROM demanda WHERE cod_projeto = :id)`,
            {id}
        );
        await conn.execute(`DELETE FROM demanda WHERE cod_projeto = :id`, {id});
        await conn.execute(`DELETE FROM participa WHERE cod_projeto = :id`, {id});
        await conn.execute(`DELETE FROM projeto WHERE cod_projeto = :id`, {id});

        await conn.commit();
        return res.status(200).json({mensagem: "Projeto e seus registros vinculados foram excluídos."});
    } catch (erro) {
        if (conn) await conn.rollback();
        console.error("Erro ao excluir projeto:", erro);
        return res.status(500).json({mensagem: "Não foi possível excluir o projeto. Verifique se existem outros registros vinculados a ele."});
    } finally {
        if (conn) await conn.close();
    }
});

// Lista os projetos que o usuário pode ver
app.get("/projetos", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    let conn;
    try {
        conn = await getConn();
        let sql = `SELECT p.cod_projeto AS "id", p.nome_projeto AS "nome", p.descricao_projeto AS "descricao" FROM projeto p`;
        const binds: any = {};

        // Quem não pode ver tudo vai ver apenas os projetos que participa
        if (!(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
            sql += ` WHERE p.cod_projeto IN (SELECT cod_projeto FROM participa WHERE id_usuario = :usuario)`;
            binds.usuario = usuario.id;
        }
        sql += ` ORDER BY p.nome_projeto`;

        const resultado = await conn.execute<any>(sql, binds);
        return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar projetos."});
    } finally {
        if (conn) await conn.close();
    }
});


// Lista os usuários de um projeto
app.get("/projetos/:id/membros", exigirPermissao(Permissao.ALTERAR_STATUS_PRIORIDADE_RESPONSAVEL), async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn;
    try {
        conn = await getConn();
        const resultado = await conn.execute<any>(
            `SELECT u.id_usuario AS "id", u.nome_usuario || ' ' || u.sobrenome_usuario AS "nome"
               FROM participa pa
               JOIN usuario u ON u.id_usuario = pa.id_usuario
              WHERE pa.cod_projeto = :id
              ORDER BY "nome"`,
            {id}
        );
        return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar membros do projeto."});
    } finally {
        if (conn) await conn.close();
    }
});


// Cadastro de demandas
app.post("/demandas", exigirPermissao(Permissao.CRIAR_DEMANDA), async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const {projeto, titulo, descCurta, tipo, prioridade, responsavel, prazo} = req.body ?? {};

    // Valida os dados enviados
    if (typeof projeto !== "number") {
        return res.status(400).json({mensagem: "É necessário escolher um projeto."});
    }
    if (typeof titulo !== "string" || !titulo.trim() || titulo.length > 48) {
        return res.status(400).json({mensagem: "O título deve ter entre 1 a 48 caracteres."});
    }
    if (typeof descCurta === "string" && descCurta.length > 900) {
        return res.status(400).json({mensagem: "A descrição curta deve ter até 900 caracteres."});
    }
    if (![1, 2, 3, 4].includes(tipo) || ![1, 2, 3, 4].includes(prioridade)) {
        return res.status(400).json({mensagem: "Tipo ou prioridade inválidos."});
    }
    if (typeof prazo === "string" && prazo) {
        const feriado = await verificarFeriado(prazo);
        if (feriado) {
            return res.status(400).json({mensagem: `Este prazo cai em um feriado (${feriado}). É necessário escolher outra data.`});
        }
    }

    let conn;
    try {
        conn = await getConn();

        // Quem não pode ver tudo só cria demandas nos projetos em que participa (Líder)
        if (!(await usuarioTemPermissao(usuario.grupo, Permissao.VISUALIZAR_TUDO))) {
            const rParticipa = await conn.execute<any>(
                `SELECT COUNT(*) AS "total" FROM participa WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
                {projeto, usuario: usuario.id}
            );
            if (rParticipa.rows?.[0].total === 0) {
                return res.status(403).json({mensagem: "Você não participa deste projeto."});
            }
        }

        // A demanda sempre começa como Aberta, o responsável e o prazo podem ficar vazios para adicionar depois
        await conn.execute<any>(
            `INSERT INTO demanda (cod_demanda, cod_projeto, id_usuario, titulo_demanda, dt_criacao_demanda,
                                  dt_atualizacao_demanda, prazo_demanda, tipo_demanda, status_demanda,
                                  prioridade_demanda, desc_curta_demanda)
             VALUES ((SELECT NVL(MAX(cod_demanda), -1) + 1 FROM demanda),
                     :projeto, :responsavel, :titulo, SYSDATE, SYSDATE, :prazo, :tipo, 1, :prioridade, :descCurta)`,
            {
                projeto,
                responsavel: responsavel ?? null,
                titulo: titulo.trim(),
                prazo: prazo ? new Date(prazo + "T00:00:00") : null, // Para virar a data quando for meia-noite
                tipo,
                prioridade,
                descCurta: descCurta || null
            },
            {autoCommit: true}
        );

        return res.status(201).json({mensagem: "Demanda cadastrada."});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao cadastrar demanda."});
    } finally {
        if (conn) await conn.close();
    }
});


// Edição de demanda
app.put("/demandas/:id", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const id = Number(req.params.id);
    const {titulo, descCurta, tipo, prioridade, status, responsavel, prazo} = req.body ?? {};

    // Valida os dados enviados
    if (typeof titulo !== "string" || !titulo.trim() || titulo.length > 48) {
        return res.status(400).json({mensagem: "O título deve ter entre 1 e 48 caracteres."});
    }
    if (typeof descCurta === "string" && descCurta.length > 900) {
        return res.status(400).json({mensagem: "A descrição curta deve ter até 900 caracteres."});
    }
    if (![1, 2, 3, 4].includes(tipo) || ![1, 2, 3, 4].includes(prioridade) || ![1, 2, 3, 4, 5].includes(status)) {
        return res.status(400).json({mensagem: "Tipo, prioridade ou status inválidos."});
    }

    const novoResponsavel = responsavel ?? null; // null quando está sem responsável
    const novoPrazo = prazo ? new Date(prazo + "T00:00:00") : null;

    let conn;
    try {
        conn = await getConn();

        // Dados atuais da demanda para comparar com os novos
        const rDemanda = await conn.execute<any>(
            `SELECT d.cod_projeto AS "projeto", d.status_demanda AS "status", d.prioridade_demanda AS "prioridade",
                    d.id_usuario AS "responsavel", d.prazo_demanda AS "prazo",
                    (SELECT u.nome_usuario || ' ' || u.sobrenome_usuario
                       FROM usuario u
                      WHERE u.id_usuario = d.id_usuario) AS "nomeResponsavel"
               FROM demanda d
              WHERE d.cod_demanda = :id`,
            {id}
        );
        const demanda = rDemanda.rows?.[0];
        if (!demanda) return res.status(404).json({mensagem: "Demanda não encontrada."});

        // Quem pode editar qualquer demanda não precisa verificar se participa do projeto
        if (!(await usuarioTemPermissao(usuario.grupo, Permissao.EDITAR_QUALQUER_DEMANDA))) {
            const editaProjetos = await usuarioTemPermissao(usuario.grupo, Permissao.EDITAR_DEMANDA_PROJETO);
            const rParticipa = await conn.execute<any>(
                `SELECT COUNT(*) AS "total" FROM participa WHERE cod_projeto = :projeto AND id_usuario = :usuario`,
                {projeto: demanda.projeto, usuario: usuario.id}
            );
            if (!editaProjetos || rParticipa.rows?.[0].total === 0) {
                return res.status(403).json({mensagem: "Você não tem permissão para editar esta demanda."});
            }
        }

        // Demandas concluídas ou canceladas não podem mais ser editadas
        if (demanda.status === 4 || demanda.status === 5) {
            return res.status(400).json({mensagem: "Demandas concluídas ou canceladas não podem ser editadas."});
        }

        // Altera status, prioridade ou responsável precisa de permissão para isso
        const mudouRestrito = status !== demanda.status || prioridade !== demanda.prioridade || novoResponsavel !== demanda.responsavel;
        if (mudouRestrito && !(await usuarioTemPermissao(usuario.grupo, Permissao.ALTERAR_STATUS_PRIORIDADE_RESPONSAVEL))) {
            return res.status(403).json({mensagem: "Você não pode alterar status, prioridade ou responsável."});
        }

        // Confere as regras do fluxo da demanda se o status mudou
        if (status !== demanda.status) {
            // Próximos status permitidos
            const permitidas: any = {1: [2, 5], 2: [3, 5], 3: [2, 4, 5]};
            if (!permitidas[demanda.status].includes(status)) {
                return res.status(400).json({mensagem: "Mudança de status não permitida."});
            }
            // Cancelar exige a permissão de cancelar
            if (status === 5 && !(await usuarioTemPermissao(usuario.grupo, Permissao.CANCELAR_DEMANDA))) {
                return res.status(403).json({mensagem: "Você não pode cancelar demandas."});
            }
            // Mudar para Em revisão só é possível com todas as tarefas concluídas
            if (status === 3) {
                const rTarefas = await conn.execute<any>(
                    `SELECT COUNT(*) AS "pendentes" FROM tarefa WHERE cod_demanda = :id AND status_tarefa <> 4`,
                    {id}
                );
                if (rTarefas.rows?.[0].pendentes > 0) {
                    return res.status(400).json({mensagem: "É necessário concluir todas as tarefas primeiro."});
                }
            }
        }

        // Confere se o usuário escolhido existe e guarda o nome para registrar no histórico
        let nomeResponsavel = "Sem responsável";
        if (novoResponsavel !== null) {
            const rUsuario = await conn.execute<any>(
                `SELECT nome_usuario || ' ' || sobrenome_usuario AS "nome" FROM usuario WHERE id_usuario = :id`,
                {id: novoResponsavel}
            );
            if (!rUsuario.rows?.[0]) return res.status(400).json({mensagem: "Responsável não encontrado."});
            nomeResponsavel = rUsuario.rows[0].nome;
        }

        // Atualiza a demanda
        await conn.execute<any>(
            `UPDATE demanda
                SET titulo_demanda = :titulo,
                    desc_curta_demanda = :descCurta,
                    tipo_demanda = :tipo,
                    prioridade_demanda = :prioridade,
                    status_demanda = :status,
                    id_usuario = :responsavel,
                    prazo_demanda = :prazo,
                    dt_atualizacao_demanda = SYSDATE
              WHERE cod_demanda = :id`,
            {titulo: titulo.trim(), descCurta: descCurta || null, tipo, prioridade, status, responsavel: novoResponsavel, prazo: novoPrazo, id}
        );

        // Registra no histórico o que mudou (Tipos: 1 = status, 2 = responsável, 3 = prioridade, 4 = prazo, 5 = cancelamento)
        if (status !== demanda.status) {
            await registrarHistorico(conn, usuario.id, id, status === 5 ? 5 : 1, String(demanda.status), String(status));
        }
        if (prioridade !== demanda.prioridade) {
            await registrarHistorico(conn, usuario.id, id, 3, String(demanda.prioridade), String(prioridade));
        }
        if (novoResponsavel !== demanda.responsavel) {
            await registrarHistorico(conn, usuario.id, id, 2, demanda.nomeResponsavel, nomeResponsavel);
        }
        // O prazo é comparado como um texto
        const prazoAntigo = demanda.prazo ? formatoData.format(demanda.prazo) : null;
        const prazoNovo = novoPrazo ? formatoData.format(novoPrazo) : null;
        if (prazoNovo !== prazoAntigo) {
            await registrarHistorico(conn, usuario.id, id, 4, prazoAntigo, prazoNovo ?? "Sem prazo");
        }

        await conn.commit(); // Confirma o update e os insert no histórico

        return res.status(200).json({mensagem: "Demanda atualizada."});
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao atualizar demanda."});
    } finally {
        if (conn) await conn.close();
    }
});


// Lista o histórico de alterações das demandas
app.get("/historico", async (req: Request, res: Response) => {
    const usuario = req.session.usuario;
    if (!usuario) return res.status(401).json({mensagem: "É necessário fazer login."});

    const demanda = req.query.demanda; // Código da demanda informado na URL (se tiver)

    let conn;
    try {
        const escopo = await escopoDemandas(usuario.id, usuario.grupo);
        const binds: any = escopo.binds;

        let sql = `SELECT h.cod_hist AS "id", h.cod_demanda AS "demanda", d.titulo_demanda AS "tituloDemanda",
                          h.tipo_alteracao AS "tipo", h.data_hora_historico AS "dataHora",
                          h.valor_anterior AS "valorAnterior", h.valor_novo AS "valorNovo",
                          u.nome_usuario || ' ' || u.sobrenome_usuario AS "usuario"
                     FROM hist_alt h
                     JOIN demanda d ON d.cod_demanda = h.cod_demanda
                     JOIN usuario u ON u.id_usuario = h.id_usuario
                    WHERE ${escopo.condicao}`;

        // Filtra por uma demanda se ela foi informada
        if (demanda) {
            sql += " AND h.cod_demanda = :demanda";
            binds.demanda = Number(demanda);
        }
        sql += " ORDER BY h.data_hora_historico DESC, h.cod_hist DESC";

        conn = await getConn();
        const resultado = await conn.execute<any>(sql, binds);
        return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar histórico."});
    } finally {
        if (conn) await conn.close();
    }
});

// Cargo de cada pessoa nos projetos (equipe, adicionar membro e alterar cargo)
registrarRotasMembros(app);
