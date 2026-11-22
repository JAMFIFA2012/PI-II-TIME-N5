/* Autor: Alisson Gabriel Sanita */

/* Códigos usados para tipo/prioridade/status/tipo_alteracao
TIPO: 1 = Tarefa; 2 = Defeito; 3 = Melhoria; 4 = Documentação
PRIORIDADE: 1 = Crítica; 2 = Alta; 3 = Média; 4 = Baixa
STATUS: 1 = Aberta; 2 = Andamento; 3 = Em Revisão; 4 = Concluida; 5 = Cancelada
TIPO ALTERAÇÃO: 1 = Status; 2 = Responsável; 3 = Prioridade; 4 = Prazo; 5 = Cancelamento
*/

-- Apagar as tabelas se já criadas
/*
DROP TABLE COMENTARIO;
DROP TABLE HIST_ALT;
DROP TABLE TAREFA;
DROP TABLE DEMANDA;
DROP TABLE PARTICIPA;
DROP TABLE USUARIO;
DROP TABLE GRUPO;
DROP TABLE PROJETO;
*/

-- Criar tabelas

-- Tabela Projeto - Agrupa as demandas
-- Possui: 
-- Código do Projeto (até 3 dígitos numéricos),
-- Nome do projeto (até 48 caracteres, não pode ser nulo),
-- Descrição do Projeto (até 1200 caracteres)
Create table PROJETO
(cod_projeto number(3) constraint pk_cod_projeto primary key,
nome_projeto varchar2(48) NOT NULL,
descricao_projeto varchar2(1200));

-- Tabela Grupo - São os perfis de acesso dos usuários
-- Possui:
-- Código do Grupo (até 1 digito numérico),
-- Nome do Grupo (até 16 caracteres, não pode ser nulo e deve ser Administrador, Líder ou Membro),
-- Permissões (Deve ter exatamente 12 caracteres e não pode ser nulo)
Create table GRUPO
 (cod_grupo number(1) constraint pk_cod_grupo primary key, CONSTRAINT cods_disponiveis_grupo CHECK (cod_grupo BETWEEN 0 AND 2),
 nome_grupo varchar2(16) NOT NULL, CONSTRAINT nomes_disponiveis_grupo CHECK (nome_grupo IN ('Administrador', 'Líder', 'Membro')),
 permissoes varchar2(12) NOT NULL, CONSTRAINT tamanho_permissoes CHECK (LENGTH(permissoes) = 12));


-- Tabela Usuário - Registro dos usuários que usam o sistema
-- Possui:
-- ID do usuário (até 8 digitos numérios),
-- Código do Grupo que pertence (Até 1 dígito numérico e não pode ser nulo),
-- Nome do Usuário (Até 120 caracteres e não pode ser nulo),
-- Sobrenome do Usuário (Até 120 caracteres e não pode ser nulo),
-- Email do Usuário (Até 180 caracteres, não pode ser nulo, deve ser único e deve ter ao menos 1 caractere antes e depois de @ e de .),
-- Senha Hash (Até 60 caracteres, não pode ser nula e deve começar com $2b$12$%)
Create table USUARIO
 (id_usuario number(8) constraint pk_id_usuario primary key,
 cod_grupo number(1) constraint fk_codgrupo references grupo(cod_grupo) NOT NULL,
 nome_usuario varchar2(120) NOT NULL,
 sobrenome_usuario varchar2(120) NOT NULL,
 email varchar2(180) NOT NULL UNIQUE, CONSTRAINT padrao_email CHECK (email LIKE '_%@_%._%'),
 senha_hash varchar2(60) NOT NULL, CONSTRAINT padrao_bcrypt CHECK (senha_hash LIKE '$2b$12$%'));

-- Tabela Participa - Relaciona os usuários aos projetos (relacionamento N:N)
-- Possui:
-- Código do Projeto (até 3 dígitos numéricos, referencia a tabela PROJETO),
-- ID do usuário (até 8 dígitos numéricos, referencia a tabela USUARIO),
-- A chave primária é composta pelos dois campos, para impedir o mesmo usuário de ser vinculado duas vezes no mesmo projeto)
Create table PARTICIPA
 (cod_projeto number(3) constraint fk_cod_projeto_participa references projeto(cod_projeto),
 id_usuario number(8) constraint fk_identificador_participa references usuario(id_usuario),
 constraint pk_participa primary key (cod_projeto, id_usuario));

-- Tabela Demanda - Principal tabela do sistema
-- Uma demanda quando não é mais necessária deve recebe o status 5 (Cancelada)
-- Possui:
-- Código da Demanda (até 6 dígitos numéricos),
-- Código do Projeto ao qual pertence (até 3 dígitos numéricos e não pode ser nulo),
-- ID do usuário responsável (até 8 dígitos numéricos, pode ser nulo pois a atribuição pode ser feita depois),
-- Título da Demanda (até 48 caracteres e não pode ser nulo),
-- Data de criação (não pode ser nula, registrada no cadastro),
-- Data da última atualização (não pode ser nula, atualizada a cada alteração relevante),
-- Prazo de finalização (pode ser nulo, pode ser definido depois),
-- Tipo da Demanda (1 a 4, não pode ser nulo),
-- Status da Demanda (1 a 5, não pode ser nulo),
-- Prioridade da Demanda (1 a 4, não pode ser nula),
-- Descrição curta (até 900 caracteres),
-- Descrição em arquivo (BLOB para arquivo markdown)
-- Os códigos de tipo, status e prioridade estão no início do arquivo
Create table DEMANDA
 (cod_demanda number(6) constraint pk_cod_demanda primary key,
 cod_projeto number(3) constraint fk_cod_projeto_demanda references projeto(cod_projeto) NOT NULL,
 id_usuario number(8) constraint fk_id_usuario references usuario(id_usuario),
 titulo_demanda varchar2(48) NOT NULL,
 dt_criacao_demanda date NOT NULL,
 dt_atualizacao_demanda date NOT NULL,
 prazo_demanda date,
 tipo_demanda number(1) NOT NULL, CONSTRAINT tipos_disponiveis_demanda CHECK (tipo_demanda BETWEEN 1 AND 4),
 status_demanda number(1) NOT NULL, CONSTRAINT status_disponiveis_demanda CHECK (status_demanda BETWEEN 1 AND 5),
 prioridade_demanda number(1) NOT NULL, CONSTRAINT prioridades_disponiveis_demanda CHECK (prioridade_demanda BETWEEN 1 AND 4),
 desc_curta_demanda varchar2(900),
 desc_arquivo_demanda BLOB);

-- Tabela Tarefa - Divide uma demanda em partes menores
-- Possui:
-- Código da Tarefa (até 6 dígitos numéricos),
-- Código da Demanda à qual pertence (até 6 dígitos numéricos e não pode ser nulo),
-- Título da Tarefa (até 32 caracteres e não pode ser nulo),
-- Data de criação (não pode ser nula),
-- Prazo da tarefa (não pode ser nulo),
-- Tipo da Tarefa (1 a 4, não pode ser nulo),
-- Status da Tarefa (1 a 5, não pode ser nulo),
-- Prioridade da Tarefa (1 a 4, não pode ser nula),
-- Descrição curta (até 900 caracteres),
-- Descrição em arquivo (BLOB para arquivo markdown)
Create table TAREFA
 (cod_tarefa number(6) constraint pk_cod_tarefa primary key,
 cod_demanda number(6) constraint fk_cod_demanda_tarefa references demanda(cod_demanda) NOT NULL,
 titulo_tarefa varchar2(32) NOT NULL,
 dt_criacao_tarefa date NOT NULL,
 prazo_tarefa date NOT NULL,
 tipo_tarefa number(1) NOT NULL, CONSTRAINT tipos_disponiveis_tarefa CHECK (tipo_tarefa BETWEEN 1 AND 4),
 status_tarefa number(1) NOT NULL, CONSTRAINT status_disponiveis_tarefa CHECK (status_tarefa BETWEEN 1 AND 5),
 prioridade_tarefa number(1) NOT NULL, CONSTRAINT prioridades_disponiveis_tarefa CHECK (prioridade_tarefa BETWEEN 1 AND 4),
 desc_curta_tarefa varchar2(900),
 desc_arquivo_tarefa BLOB);

-- Tabela Hist_Alt - Histórico de alterações relevantes das demandas
-- Os registros não devem ser apagados, nem quando a demanda é cancelada
-- Possui:
-- Código do Histórico (até 8 dígitos numéricos),
-- ID do usuário que fez a alteração (até 8 dígitos numéricos e não pode ser nulo),
-- Código da Demanda alterada (até 6 dígitos numéricos e não pode ser nulo),
-- Tipo da Alteração (1 a 5, não pode ser nulo),
-- Data e hora da alteração (não pode ser nula),
-- Valor anterior (até 120 caracteres, pode ser nulo, quando por exemplo, estava vazio),
-- Valor novo (até 120 caracteres e não pode ser nulo)
Create table HIST_ALT
 (cod_hist number(8) constraint pk_cod_hist primary key,
 id_usuario number(8) constraint fk_identificador_hist references usuario(id_usuario) NOT NULL,
 cod_demanda number(6) constraint fk_cod_demanda_hist references demanda(cod_demanda) NOT NULL,
 tipo_alteracao number(1) NOT NULL, CONSTRAINT tipos_alteracao_disponiveis CHECK (tipo_alteracao BETWEEN 1 AND 5),
 data_hora_historico timestamp NOT NULL,
 valor_anterior varchar2(120),
 valor_novo varchar2(120) NOT NULL);

-- Tabela Comentario - Comentários registrados pelos usuários nas demandas
-- (dúvidas, observações, justificativas ou atualizações de andamento)
-- Possui:
-- Código do Comentário (até 6 dígitos numéricos),
-- ID do usuário que comentou (até 8 dígitos numéricos e não pode ser nulo),
-- Código da Demanda comentada (até 6 dígitos numéricos e não pode ser nulo),
-- Conteúdo (até 900 caracteres e não pode ser nulo),
-- Data e hora do comentário (não pode ser nula)
Create table COMENTARIO
 (cod_comentario number(6) constraint pk_cod_comentario primary key,
 id_usuario number(8) constraint fk_identificador_comentario references usuario(id_usuario) NOT NULL,
 cod_demanda number(6) constraint fk_cod_demanda_comentario references demanda(cod_demanda) NOT NULL,
 conteudo varchar2(900) NOT NULL,
 data_hora_comentario timestamp NOT NULL);


-- Inserir dados

/* Permissões (1 = Verdadeiro; 0 = Falso)
Cada posição da string de 12 caracteres da tabela GRUPO corresponde a uma permissão, na ordem abaixo
(a primeira da lista é a posição 1 e a última é a posição 12):

- visualizar todos os projetos/usuários/demandas;
- editar qualquer demanda;

- criar demandas;
- editar demandas dos projetos aos quais estiver vinculado;
- alterar status (todas as transições de status previstas no fluxo da demanda como por exemplo: Aberta, Em andamento , Em revisão , Concluída e Cancelada) / alterar prioridade / atribuir ou alterar responsável
- cancelar demandas;
- visualizar todos os comentários;

- visualizar os projetos e demandas aos quais estiver vinculado;
- visualizar as demandas atribuídas a ele;
- registrar comentários;
- visualizar o histórico de alterações;
- alterar o status das demandas atribuídas a ele de Aberta para Em andamento e de Em andamento para Em revisão.
*/

-- Grupos (perfis de acesso): 2 = Administrador, 1 = Líder, 0 = Membro
INSERT INTO GRUPO
 VALUES(2, 'Administrador', '111111111111');
 
INSERT INTO GRUPO
 VALUES(1, 'Líder', '001111111111');

INSERT INTO GRUPO
 VALUES(0, 'Membro', '000000011111');


/* Usuarios Iniciais
 (Administrador)    Email: administrador@exemplo.com   Senha: Admin123@
 (Líder)            Email: lider@exemplo.com           Senha: Lider123@
 (Membro)           Email: membro@exemplo.com          Senha: Membro123@
*/

-- As senhas são armazenadas apenas como hash bcrypt
INSERT INTO USUARIO
 VALUES(0, 2, 'Felipe', 'Almeida', 'administrador@exemplo.com', '$2b$12$0N6NaZr.YR5maGwkPpYUneBJycZZjEkiCgaudNYbLQx6cmGZhP3tO');

INSERT INTO USUARIO
 VALUES(1, 1, 'Carlos', 'Silva', 'lider@exemplo.com', '$2b$12$KQiDxjlP8Er7/NpMCnqTgusNFGXCqSCaI2sRa1hag5tO04MKQCtCe');

INSERT INTO USUARIO
 VALUES(2, 0, 'Caio', 'Santos', 'membro@exemplo.com', '$2b$12$MJPj0Fe3Qdk9fszKBs0VJumGsCTz3cqBmVRkM7K3Sy01I8w1GHNBS');


-- Projetos, Demandas, Tarefas, Historico de Alteração e Comentarios para testes
/*
INSERT INTO PROJETO
 VALUES(0, 'Desenvolvimento do Banco de Dados Oracle', 'Desenvolvimento do Arquivo SQL para o Banco de Dados Oracle do Projeto Integrador.');

INSERT INTO PROJETO
 VALUES(1, 'Desenvolvimento do Servidor Node', 'Desenvolvimento do Servidor Node com TypeScript conectado ao Banco de Dados Oracle do Projeto Integrador.');
 
INSERT INTO DEMANDA
 VALUES(0, 0, 2, 'Criar MER do Banco de Dados', SYSDATE, SYSDATE, (SYSDATE+1), 1, 2, 3, 'Definir Entidades, Atributos e Relacionamentos.', NULL);

INSERT INTO DEMANDA
 VALUES(1, 1, 2, 'Adicionar Scripts do package.json', SYSDATE, SYSDATE, (SYSDATE+1), 3, 1, 2, 'Adicionar Script para verificar hash de senha digitada e scipt para conferir o hash com a senha.', NULL);

INSERT INTO TAREFA
 VALUES(0, 0, 'Levantar os Requisitos', SYSDATE, (SYSDATE+1), 1, 1, 4, 'Entender os problemas e objetivos.', NULL);
 
INSERT INTO TAREFA
 VALUES(1, 1, 'Criar arquivo gerar-hash.ts', SYSDATE, (SYSDATE+1), 1, 2, 2, 'Deve usar bcrypt.', NULL);

INSERT INTO PARTICIPA
 VALUES(0, 0);
 
INSERT INTO PARTICIPA
 VALUES(0, 1);

INSERT INTO PARTICIPA
 VALUES(0, 2);

INSERT INTO PARTICIPA
 VALUES(1, 0);

INSERT INTO PARTICIPA
 VALUES(1, 1);
 
INSERT INTO PARTICIPA
 VALUES(1, 2);

INSERT INTO COMENTARIO
 VALUES(0, 2, 0, 'Por favor, consultar o cliente novamente.', SYSDATE);
 
INSERT INTO COMENTARIO
 VALUES(1, 2, 1, 'É necessário definir um prazo maior para essa demanda.', SYSDATE);

INSERT INTO HIST_ALT
 VALUES(0, 1, 0, 2, SYSDATE, NULL, 2);
 
INSERT INTO HIST_ALT
 VALUES(1, 2, 0, 1, SYSDATE, 1, 2);
*/


-- Salvar tudo o que foi feito
COMMIT;
