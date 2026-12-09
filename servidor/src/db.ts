// Autor: Alisson Gabriel Sanita

// Importações
import oracledb from "oracledb";
import "dotenv/config";

// Obtem os dados definidos no arquivo .env
const {ORACLE_HOST, ORACLE_PORT, ORACLE_SERVICE, ORACLE_USER, ORACLE_PASSWORD} = process.env;


// Monta a connect string no formato host:porta/serviço
const connectString = `${ORACLE_HOST}:${ORACLE_PORT}/${ORACLE_SERVICE}`;

// Configurações globais
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT; // Cada linha do select vem como objeto
oracledb.fetchAsBuffer = [oracledb.BLOB]; // BLOB são devolvidas em Buffer para converter em texto

// Criação do poll de conexões
export async function initPool() {
    await oracledb.createPool({
        user: ORACLE_USER,
        password: ORACLE_PASSWORD,
        connectString,
        poolMin: 1,
        poolMax: 10,
        poolIncrement: 1
    })
}

// Obtenção de uma conexão
// As rotas chamam o getConn() para utilizar uma conexão e depois devolve-la com conn.close()
export async function getConn() {
    return oracledb.getPool().getConnection(); // retorna uma conexão livre do pool padrão
}

// Encerramento do pool
// Quando o processo do servidor para
export async function closePool() {
    try {
        // Fecha o pool em até 10 segundos para terminar as conexões em uso
        await oracledb.getPool().close(10);
    } catch {
        // Não faz nada em caso de erro
    }
}
