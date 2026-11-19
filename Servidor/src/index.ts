import express, {NextFunction, Request, Response} from "express";
import cors from "cors";
import session from "express-session";
import path from "node:path";
import "dotenv/config";
import {initPool, getConn, closePool} from "./db";
import {autenticar, exigirLogin, exigirPermissao, Permissao} from "./autenticacao"

const app = express();
app.use(express.json());
app.use(cors());
const PORT = Number(process.env.PORT ?? 3000);

const segredo = process.env.SESSION_SECRET;
if (!segredo || segredo.length < 32) {
    throw new Error("SESSION_SECRET precisa ser definida no .env com pelo menos 32 caracteres aleatórios.")
}

const pastaFrontend = path.resolve(__dirname, "../frontend");

for (const pasta of ["css", "js", "vendor"]) {
  app.use(`/${pasta}`, express.static(path.join(pastaFrontend, pasta)));
}


async function iniciarServidor() {
    try {
        await initPool();
        app.listen(PORT, () => {
            console.log(`Servidor ativo na porta ${PORT}`);
        });
        process.on("SIGINT", encerrarServidor);
        process.on("SIGTERM", encerrarServidor);
    } catch (erro) {
        console.error("Falha ao iniciar o servidor:", erro);
        process.exit(1);
    }
}

async function encerrarServidor() {
    try {
        await closePool();
        console.log("Pool de conexões encerrado.");
        process.exit(0);
    } catch (erro) {
        console.error("Falha ao encerrar o pool:", erro);
        process.exit(1);
    }
}

iniciarServidor();


app.use(session({
    name: "hgp.sid",
    secret: segredo,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 60*60*1000
    }
}));

app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});

app.use((req: Request, res: Response, next: NextFunction) => {
    const origem = req.get("Origin");
    const origemEsperada = `${req.protocol}://${req.get("Host")}`;
    const alteraDados = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
    if (alteraDados && origem && origem !== origemEsperada) {
        return res.status(403).json({mensagem: "Origem da requisição não permitida."});
    }
    return next();
});

app.use("/pages", (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.usuario && req.path !== "/login.html") return res.redirect("/pages/login.html");
    return next();
}, express.static(path.join(pastaFrontend, "pages")));

// Consultar "autenticacao.ts" para ver a lista de permissões
app.use("/usuarios", exigirLogin, exigirPermissao(Permissao.VISUALIZAR_TUDO));
app.use("/comentarios", exigirLogin, exigirPermissao(6));


app.get("/", async (req: Request, res: Response, next: NextFunction) => {
    res.send("Olá, Mundo!");
});

app.get(["/", "/index.html"], (req, res) => {
  return res.sendFile("index.html", { root: pastaFrontend });
});

app.post("/login", autenticar);

app.post("/logout", exigirLogin, (req: Request, res: Response, next: NextFunction) => {
    req.session.destroy((erro) => {
        if (erro) return next(erro);
        res.clearCookie("hgp.sid", { path: "/", httpOnly: true, sameSite: "lax", secure: false });
        return res.json({mensagem: "Sessão encerrada."});
    });
});

app.get("/sessao", exigirLogin, (req: Request, res: Response) => {
    return res.json(req.session.usuario);
});

app.get("/usuarios", async (req: Request, res: Response) => {
    const grupo = String(req.query.grupo ?? "");
    let conn;
    try {
        conn = await getConn();

        let sql = `SELECT id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email, senha_hash
        FROM usuario`

        if (grupo) {
            sql += ` WHERE cod_grupo IN (SELECT cod_grupo FROM grupo WHERE nome_grupo = :grupo)`
        }

        const result = await conn.execute(sql, grupo ? {grupo}: {});
        return res.status(200).json(result.rows ?? null)
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar usuários."})
    } finally {
        if (conn) await conn.close();
    }
});

app.get("/usuarios/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    let conn; try {
        conn = await getConn();
        const result = await conn.execute(
        `SELECT id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email, senha_hash
        FROM usuario
        WHERE id_usuario = :id`,
            {id}
        );
        return res.status(200).json(result.rows?.[0] ?? null)
    } catch (erro) {
        console.error(erro);
        return res.status(500).json({mensagem: "Erro ao buscar usuário."})
    } finally {
        if (conn) await conn.close();
    }
})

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
