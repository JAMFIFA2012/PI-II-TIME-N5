-- Autor: Bruno Fogaça dos Santos

-- ================================================================
-- Projeto Integrador HGP
-- Corrige o preenchimento da coluna TAREFA.DT_CRIACAO_TAREFA
-- Erro relacionado: ORA-01400 (tentativa de inserir NULL)
--
-- Execute conectado ao usuario/schema que e dono da tabela TAREFA.
-- A coluna continua obrigatoria: a data sera preenchida automaticamente.
-- ================================================================

-- 1) Define SYSDATE como valor padrao quando a coluna for omitida no INSERT.
ALTER TABLE tarefa
    MODIFY (dt_criacao_tarefa DEFAULT SYSDATE);

-- 2) Garante o preenchimento mesmo quando a aplicacao enviar NULL explicitamente.
CREATE OR REPLACE TRIGGER trg_tarefa_dt_criacao
BEFORE INSERT ON tarefa
FOR EACH ROW
BEGIN
    IF :NEW.dt_criacao_tarefa IS NULL THEN
        :NEW.dt_criacao_tarefa := SYSDATE;
    END IF;
END;
/

-- 3) Confere a definicao da coluna apos a migracao.
SELECT column_name, nullable, data_default
FROM user_tab_columns
WHERE table_name = 'TAREFA'
  AND column_name = 'DT_CRIACAO_TAREFA';

-- Observacao:
-- O backend tambem pode informar SYSDATE diretamente no INSERT.
-- Nao remova a restricao NOT NULL dessa coluna: ela representa a data
-- obrigatoria de criacao da tarefa.
