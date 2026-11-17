import express, {Request, Response} from "express";
import cors from "cors";
import session from "express-session";
import "dotenv/config";
import {initPool, getConn, closePool} from "./db";

const app = express();
app.use(express.json());
app.use(cors());
iniciarServidor();
const PORT = Number(process.env.PORT ?? 3000);

const segredo = process.env.SESSION_SECRET;
if (!segredo || segredo.length < 32) {
    throw new Error("SESSION_SECRET precisa ser definida no .env com pelo menos 32 caracteres aleatórios.")
}

app.use(session({
    name: "hgp",
    secret: segredo,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 30*60*1000
    }
}))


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


app.get("/", async (req: Request, res: Response) => {
    res.send("Olá, Mundo!");
});

app.get("/usuarios", async (req: Request, res: Response) => {
    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
        `SELECT id_usuario, cod_grupo, nome_usuario, sobrenome_usuario, email, senha_hash
        FROM usuario`
        );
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
