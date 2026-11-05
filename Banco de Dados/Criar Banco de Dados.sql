/*
TIPO: 1 = Tarefa; 2 = Defeito; 3 = Melhoria; 4 = Documentação
PRIORIDADE: 1 = Crítica; 2 = Alta; 3 = Média; 4 = Baixa
STATUS: 1 = Aberta; 2 = Andamento; 3 = Em Revisão; 4 = Baixa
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

Create table PROJETO
(cod number(3) constraint pk_cod_projeto primary key,
nome varchar2(40),
descricao varchar2 (1200));

Create table GRUPO
 (cod number(1) constraint pk_cod_grupo primary key,
 nome varchar2(16),
 permissoes varchar2(12));

Create table USUARIO
 (identificador number(8) constraint pk_identificador primary key,
 codgrupo number(1) constraint fk_codgrupo references grupo(cod),
 nome varchar2(100),
 email varchar2(250),
 senha varchar2(250));
 
Create table PARTICIPA
 (codprojeto number(3) constraint fk_cod_projeto_participa references projeto(cod),
 identificador_usuario number(8) constraint fk_identificador_participa references usuario(identificador),
 constraint pk_participa primary key (codprojeto, identificador_usuario));
 

Create table DEMANDA
 (cod number(6) constraint pk_cod_demanda primary key,
 titulo varchar2(40),
 dt_criacao date,
 dt_atualizacao date,
 prazo date,
 tipo number(1),
 status number(1),
 prioridade number(1),
 desc_curta varchar2(900),
 desc_arquivo BLOB,
 codprojeto number(3) constraint fk_cod_projeto_demanda references projeto(cod),
 identificador_usuario number(8) constraint fk_identificador_demanda references usuario(identificador));

Create table TAREFA
 (cod number(6) constraint pk_cod_tarefa primary key,
 titulo varchar2(32),
 dt_criacao date,
 prazo date,
 tipo number(1),
 status number(1),
 prioridade number(1),
 desc_curta varchar2(900),
 desc_arquivo BLOB,
 coddemanda number(6) constraint fk_cod_demanda_tarefa references demanda(cod));
 
Create table HIST_ALT
 (cod number(8) constraint pk_cod_hist primary key,
 tipo_alteracao number(1),
 data_hora timestamp,
 valor_anterior varchar2(100),
 valor_novo varchar(100),
 identificador_usuario number(8) constraint fk_identificador_hist references usuario(identificador),
 coddemanda number(6) constraint fk_cod_demanda_hist references demanda(cod));
 
Create table COMENTARIO
 (cod number(6) constraint pk_cod_comentario primary key,
 conteudo varchar2(900),
 data_hora timestamp,
 identificador_usuario number(8) constraint fk_identificador_comentario references usuario(identificador),
 coddemanda number(6) constraint fk_cod_demanda_comentario references demanda(cod));
 

/* Permissões (1 = Verdadeiro; 0 = Falso):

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

INSERT INTO GRUPO
 VALUES(2, 'Administrador', '111111111111');
 
INSERT INTO GRUPO
 VALUES(1, 'Líder', '001111111111');

INSERT INTO GRUPO
 VALUES(0, 'Membro', '000000011111');

-- Salvar tudo o que foi feito
COMMIT;
