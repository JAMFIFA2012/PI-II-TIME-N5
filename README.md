
<!-- Autor: Alisson Gabriel Sanita -->

# Servidor e Banco de Dados

### Instruções para configurar

Com o Visual Studio Code aberto na pasta do Servidor, no terminal:

1. Instalar Módulos do servidor com `npm install`
2. Converter TS em JS com `npx tsc`
3. Criar arquivo `.env`
4. Colar dentro do `.env`:

Na rede ou VPN da PUC:
```env
ORACLE_HOST=172.16.12.14
ORACLE_PORT=1521
ORACLE_SERVICE=XE
ORACLE_USER=SEU_USUARIO
ORACLE_PASSWORD=SUA_SENHA
PORT=3000

SESSION_SECRET=CODIGO_GERADO_AQUI
```

Com Oracle Local:
```env
ORACLE_HOST=localhost
ORACLE_PORT=1521
ORACLE_SERVICE=XEPDB1 ou FREEPDB1
ORACLE_USER=SEU_USUARIO
ORACLE_PASSWORD=SUA_SENHA
PORT=3000

SESSION_SECRET=CODIGO_GERADO_AQUI
```

Gerar o código para `SESSION_SECRET` com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`

5. Abrir SQL Developer, conectar no Banco de Dados, abrir arquivo `Criar Banco de Dados.sql` (`Banco de Dados\Criar Banco de Dados.sql`) e executar o Script
6. Iniciar servidor Node.js com `npm start`
7. O servidor pode ser acessado com a porta definida no arquivo `.env` (3000, por padrão) em [localhost:3000](http://localhost:3000/) ou [127.0.0.1:3000](http://127.0.0.1:3000/)

---

- Se for usado outra porta no arquivo `.env`, como por exemplo, `5500` no lugar da porta padrão (`3000`), é necessário alterar a porta definida no `api.js` (`Servidor\frontend\js\api.js`)
- Hash de senha pode ser gerada manualmente com `npm run gerar:hash` e verificada com `npm run verificar:hash`
- O `index.html` pode ser acessado em [localhost:3000/index.html](http://localhost:3000/index.html) ou ([127.0.0.1:3000/index.html](http://127.0.0.1:3000/index.html)). As outras páginas HTML podem ser acessadas em `/pages/` (por exemplo, [localhost:3000/pages/login.html](http://localhost:3000/pages/login.html))
