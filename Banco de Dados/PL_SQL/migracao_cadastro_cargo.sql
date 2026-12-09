-- Autor: Bruno Fogaça dos Santos

-- Migração do banco Oracle para as novas funcionalidades (pode ser executada mais de uma vez)
--  1) Cadastro de usuário (POST /usuarios): colunas CPF e TELEFONE na tabela USUARIO
--  2) Cargo da pessoa no projeto: coluna CARGO na tabela PARTICIPA

DECLARE
    v_existe NUMBER;
BEGIN
    -- USUARIO.CPF
    SELECT COUNT(*) INTO v_existe FROM user_tab_cols WHERE table_name = 'USUARIO' AND column_name = 'CPF';
    IF v_existe = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuario ADD (cpf VARCHAR2(11))';
    END IF;

    -- USUARIO.TELEFONE
    SELECT COUNT(*) INTO v_existe FROM user_tab_cols WHERE table_name = 'USUARIO' AND column_name = 'TELEFONE';
    IF v_existe = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuario ADD (telefone VARCHAR2(11))';
    END IF;

    -- CPF único (usuários antigos com CPF nulo não conflitam entre si)
    SELECT COUNT(*) INTO v_existe FROM user_constraints WHERE constraint_name = 'UK_USUARIO_CPF';
    IF v_existe = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuario ADD CONSTRAINT uk_usuario_cpf UNIQUE (cpf)';
    END IF;

    -- PARTICIPA.CARGO
    SELECT COUNT(*) INTO v_existe FROM user_tab_cols WHERE table_name = 'PARTICIPA' AND column_name = 'CARGO';
    IF v_existe = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE participa ADD (cargo VARCHAR2(60))';
    END IF;
END;
/
