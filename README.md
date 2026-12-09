<!-- Autor: Rodrigo Mechetti de Moraes -->

CURSO DE ENGENHARIA DE SOFTWARE DA UNIVERSIDADE PUC-C

- REPOSITÓRIO GITHUB CRIADO PARA ORGANIZAR E EFETUAR OS TRABALHOS DO GRUPO N5 REFERENTE AO PROJETO INTEGRADOR 2.

##### (INFORMAÇÕES GERAIS)

- **NOME DO GRUPO**: Novatos 5.

- **NOME COMPLETO DE CADA MEMBRO**: Alisson Gabriel Sanita , Bruno Fogaça dos Santos, Davi Ribeiro de Jesus, Kaique Marques Soares, Rodrigo Mechetti de Moraes.

- **CURSO**: Engenharia de Software.

- **COMPONENTE CURRICULAR**: Projeto Integrador II.

- **SEMESTRE/ANO**: Segundo Semestre/Primeiro Ano.

- **NOME DO PROFESSOR ORIENTADOR**: Fernando Luiz de Almeida Silveira

---

## Guia de instalação e execução

### Requisitos:

- Node.js
- Visual Studio Code
- SQL Developer
- Git (Caso queira usar o método 2 da etapa 1)
- Oracle Database (Para banco de dados local, se não tiver o remoto)

### 1. Baixar arquivos do projeto

##### Método 1

1. No repositório do projeto ([https://github.com/JAMFIFA2012/PI-II-TIME-N5](https://github.com/JAMFIFA2012/PI-II-TIME-N5)), em "**Releases**", clicar em "**1.0.0-final**";

2. Na página da Tag aberta, clicar em "**Source code (zip)**" para baixar o código fonte do projeto;

3. Extrair o arquivo `.zip` baixado;

4. Abrir a pasta resultante da extração (`PI-II-TIME-N5`).

##### Método 2

1. No Prompt de Comando (*CMD*), digitar o comando: `git clone --branch 1.0.0-final https://github.com/JAMFIFA2012/PI-II-TIME-N5.git` para clonar a tag 1.0.0-final do repositório;

2. Abrir a pasta resultante do `git clone` (`PI-II-TIME-N5`).

### 2. Configurar Banco de Dados

1. Abrir o SQL Developer e conectar no Banco de Dados;

2. Com o SQL Developer conectado no Banco de Dados, abrir o arquivo `Criar Banco de Dados.sql` (`Banco de Dados\Criar Banco de Dados.sql`) e executar o Script;

3. Em seguida, no SQL Developer, abrir o arquivo `corrigir_data_criacao_tarefa.sql` (`Banco de Dados\PL_SQL\corrigir_data_criacao_tarefa.sql`) e executar o Script;

4. Por último, no SQL Developer, abrir o arquivo `migracao_cadastro_cargo.sql` (`Banco de Dados\PL_SQL\migracao_cadastro_cargo.sql`) e executar o Script.

### 3. Configurar e Iniciar o Servidor

Com o Visual Studio Code aberto na pasta do Servidor (`PI-II-TIME-N5\Servidor`), no terminal do Visual Studio Code:

1. Instalar Módulos do servidor com `npm install`;

2. Converter TS em JS com `npx tsc`;

3. Criar arquivo `.env` na raiz da pasta do servidor;

4. Colar dentro do `.env` um dos blocos abaixo para o Banco de Dados:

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
ORACLE_SERVICE=XEPDB1
ORACLE_USER=SEU_USUARIO
ORACLE_PASSWORD=SUA_SENHA
PORT=3000

SESSION_SECRET=CODIGO_GERADO_AQUI
```

5. Gerar o código para `SESSION_SECRET` do `.env` com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` e substituir `CODIGO_GERADO_AQUI` com o código gerado.

6. Iniciar servidor Node.js com `npm start`;

7. O servidor pode ser acessado com a porta definida no arquivo `.env` (3000, por padrão) em [localhost:3000](http://localhost:3000/). A página inicial do projeto pode ser acessada em [localhost:3000/index.html](http://localhost:3000/index.html).

---

- Se for usada outra porta no arquivo `.env`, como por exemplo, `5500` no lugar da porta padrão (`3000`), é necessário alterar a porta definida no `api.js` (`Servidor\frontend\js\api.js`)
- As demais páginas HTML podem ser acessadas em `/pages/` (por exemplo, [localhost:3000/pages/login.html](http://localhost:3000/pages/login.html))
