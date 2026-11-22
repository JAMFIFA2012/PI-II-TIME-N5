// Autor: Alisson Gabriel Sanita

// Obtem o id da demanda na URL
const id_demanda = new URLSearchParams(window.location.search).get("id");
// Verifica se a página está aberta dentro de um iframe (overlay da listagem)
const no_overlay = window.parent !== window;
if (no_overlay) document.body.classList.add("em-overlay"); // Aplica o estilo próprio do overlay

// Elementos da página
// Título e botão de fechar a janela
const titulo_demanda = document.querySelector("#detalhes-demanda-titulo-texto");
const btn_fechar_janela = document.querySelector(".detalhes-demanda-btn-fechar");
// Descrição, lista de tarefas, barra de progresso e botão de entregar/iniciar
const ddesc_texto = document.querySelector(".detalhes-demanda-desc-texto-editavel");
const lista_ul = document.querySelector(".detalhes-demanda-tarefas-lista");
const lista_tarefas = document.querySelector("#detalhes-demanda-form-lista-tarefas");
const barra_progresso = document.querySelector("#detalhes-demanda-progresso_id");
const btn_entregar = document.querySelector(".detalhes-demanda-btn-entregar");

// Mensagem de aviso do rodapé da janela
const div_detalhes_demanda_mensagem = document.querySelector(".detalhes-demanda-janela-footer-mensagem");
const mensagem_detalhes_demanda = document.querySelector("#detalhes-demanda-janela-footer-mensagem-texto");
const btn_fechar_mensagem = document.querySelector("#detalhes-demanda-janela-footer-mensagem-fechar");

// Botões da barra de ferramentas da descrição
const ddtoolbar_importar = document.querySelector("#detalhes-demanda-toolbar-btn-importar");
const ddtoolbar_baixar = document.querySelector("#detalhes-demanda-toolbar-btn-baixar");
const ddtoolbar_imprimir = document.querySelector("#detalhes-demanda-toolbar-btn-imprimir");
const input_importar = document.querySelector("#detalhes-demanda-input-importar");
const ddtoolbar_editar = document.querySelector("#detalhes-demanda-toolbar-btn-editar");
const ddtoolbar_fechar = document.querySelector("#detalhes-demanda-toolbar-btn-fechar");
const ddtoolbar_recarregar = document.querySelector("#detalhes-demanda-toolbar-btn-recarregar");

// Elementos da parte de comentários
const lista_comentarios = document.querySelector("#detalhes-demanda-comentarios-lista");
const form_comentario = document.querySelector("#detalhes-demanda-form-comentario");
const comentario_texto = document.querySelector("#comentario-texto");
const btn_registrar_comentario = document.querySelector("#btn-registrar-comentario");
const comentario_mensagem = document.querySelector("#comentario-mensagem");

// Elementos que aparecem e somem juntos na mensagem do rodapé
const demanda_mensagem = [
    div_detalhes_demanda_mensagem,
    mensagem_detalhes_demanda,
    btn_fechar_mensagem
]

// Nomes de cada código do banco de dados
const nomes_tipo = {1: "Tarefa", 2: "Defeito", 3: "Melhoria", 4: "Documentação"};
const nomes_prioridade = {1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa"};
const nomes_status = {1: "Aberta", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada"};

// Consts para formatar data
const formato_data = new Intl.DateTimeFormat("pt-BR");
const formato_data_hora = new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeStyle: "medium"});

// Campos onde ficam as informações da demanda
const info = {
    status: document.querySelector("#info-status"),
    prioridade: document.querySelector("#info-prioridade"),
    tipo: document.querySelector("#info-tipo"),
    projeto: document.querySelector("#info-projeto"),
    responsavel: document.querySelector("#info-responsavel"),
    prazo: document.querySelector("#info-prazo"),
    criacao: document.querySelector("#info-criacao"),
    atualizacao: document.querySelector("#info-atualizacao")
};

// Estado da página
let demanda = null; // Dados da demanda carregada
let tarefa_atual = null; // Tarefa com a descrição sendo exibida
let editando = false; // Indica se a descrição está em modo de edição


// Mostra a mensagem do rodapé, com a classe de erro ou sucesso
function mostrarMensagem(elementos, elemento_texto, classe, mensagem) {
    elementos.forEach((elemento) => {
        elemento.classList.remove("invisivel")
    })
    elemento_texto.classList.add(classe);
    elemento_texto.innerText = mensagem
}


// Esconde a mensagem do rodapé e volta o texto ao padrão
function limparMensagens(elementos, elemento_texto) {
    elementos.forEach((elemento) => {
        elemento.classList.add("invisivel")
    });
    elemento_texto.classList.remove("mensagem-erro");
    elemento_texto.classList.remove("mensagem-sucesso");
    elemento_texto.innerText = "..."
}


// Cria o item da lista (li) de uma tarefa com o título e a caixa de seleção
function criarItemTarefa(tarefa) {
    const li = document.createElement("li");
    li.className = "detalhes-demanda-tarefa-item";
    li.dataset.id = tarefa.id; // Guarda o id da tarefa no elemento

    const div = document.createElement("div");
    div.className = "detalhes-demanda-tarefa";

    const label = document.createElement("label");
    label.className = "detalhes-demanda-tarefa-label";
    label.htmlFor = `tarefa_${tarefa.id}_status_id`; // Liga o texto à caixa de seleção
    label.textContent = tarefa.titulo;

    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "status-demanda-tarefa";
    input.id = `tarefa_${tarefa.id}_status_id`;
    input.className = "detalhes-demanda-tarefa-checkbox";
    input.checked = tarefa.concluida; // Marcada se a tarefa já estiver concluída

    div.append(label, input);
    li.append(div);
    return li;
}


// Atualiza os botões da barra de ferramentas de acordo com o estado (editando ou não)
function atualizarToolbar() {
    ddtoolbar_editar.textContent = editando ? "💾" : "✏️"; // Troca o botão de salvar durante a edição
    ddtoolbar_editar.classList.toggle("detalhes-demanda-toolbar-btn-pressionado", editando);
    // O botão de fechar só funciona editando ou vendo a descrição de uma tarefa
    ddtoolbar_fechar.disabled = !(editando || tarefa_atual !== null);
    ddtoolbar_recarregar.disabled = editando;
}


// Mostra a descrição de uma tarefa ou, se for null, a da demanda
function mostrarDescricao(tarefa) {
    tarefa_atual = tarefa;
    const item = tarefa ?? demanda;
    ddesc_texto.innerHTML = item.descricaoHtml || "<p>Adicione uma descrição.</p>"; // Texto padrão se estiver vazia
    atualizarToolbar();
}


// Sai do modo de edição sem salvar e volta a mostrar a descrição
function cancelarEdicao() {
    editando = false;
    mostrarDescricao(tarefa_atual);
}


// Calcula a porcentagem de tarefas concluídas e atualiza a barra de progresso
function atualizarProgresso() {
    const checks = lista_ul.querySelectorAll(".detalhes-demanda-tarefa-checkbox");
    const feitas = [...checks].filter((c) => c.checked).length;
    barra_progresso.value = checks.length ? Math.round((feitas / checks.length) * 100) : 0; // 0 se não houver tarefas
}


// Define o texto e o estado do botão principal e das caixas de seleção de acordo com o status da demanda
function atualizarBotaoAcao() {
    const aberta = demanda.status === 1;
    btn_entregar.classList.toggle("detalhes-demanda-btn-iniciar", aberta);
    btn_entregar.textContent = aberta ? "Iniciar" : "Entregar"; // Aberta: Iniciar. Em andamento: Entregar
    btn_entregar.disabled = demanda.status !== 1 && demanda.status !== 2; // Desabilitado nos demais status

    // As tarefas só podem ser marcadas com a demanda em andamento
    lista_ul.querySelectorAll(".detalhes-demanda-tarefa-checkbox").forEach((c) => {
        c.disabled = demanda.status !== 2;
    });
}


// Mostra na tela os dados da demanda
function exibirInfo() {
    info.status.textContent = nomes_status[demanda.status];
    info.prioridade.textContent = nomes_prioridade[demanda.prioridade];
    info.tipo.textContent = nomes_tipo[demanda.tipo];
    info.projeto.textContent = demanda.projeto;
    info.responsavel.textContent = demanda.responsavel ?? "Sem responsável";
    info.prazo.textContent = demanda.prazo ? formato_data.format(new Date(demanda.prazo)) : "Sem prazo";
    info.criacao.textContent = formato_data_hora.format(new Date(demanda.dataCriacao));
    info.atualizacao.textContent = formato_data_hora.format(new Date(demanda.dataAtualizacao));
}


// Busca de novo a demanda no servidor só para atualizar o status e a data de atualização
async function atualizarInfoDemanda() {
    const atual = await buscarDemandaAPI(id_demanda);
    demanda.status = atual.status;
    demanda.dataAtualizacao = atual.dataAtualizacao;
    exibirInfo();
}


// Busca a demanda no servidor e monta a página
async function carregarDemanda() {
    try {
        demanda = await buscarDemandaAPI(id_demanda);
        titulo_demanda.textContent = demanda.titulo;
        exibirInfo();
        lista_ul.replaceChildren(...demanda.tarefas.map(criarItemTarefa)); // Troca a lista pelas tarefas carregadas
        mostrarDescricao(null);
        atualizarProgresso();
        atualizarBotaoAcao();
    } catch (erro) {
        titulo_demanda.textContent = "Erro ao carregar demanda";
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    }
}


// Fecha a janela de detalhes
function fecharDetalhes() {
    if (no_overlay) {
        window.parent.fecharDetalhes(); // Função da listagem_demandas.js
    } else {
        window.location.href = "listagem_demandas.html"; // Fora do overlay, volta para a listagem
    }
}


// Cria o bloco de um comentário com autor, data e hora e o texto
function criarComentario(comentario) {
    const div = document.createElement("div");
    div.className = "detalhes-demanda-comentario";
    div.dataset.id = comentario.id;

    const header = document.createElement("div");
    header.className = "detalhes-demanda-comentario-header";

    const identificacao = document.createElement("div");
    identificacao.className = "detalhes-demanda-comentario-identificacao";

    const autor = document.createElement("div");
    autor.className = "detalhes-demanda-comentario-identificacao-texto";
    autor.textContent = `${comentario.nome} ${comentario.sobrenome}`;

    const dataHora = document.createElement("div");
    dataHora.className = "detalhes-demanda-comentario-identificacao-texto";
    dataHora.textContent = formato_data_hora.format(new Date(comentario.dataHora));

    identificacao.append(autor, dataHora);
    header.append(identificacao, document.createElement("hr"));

    const body = document.createElement("div");
    body.className = "detalhes-demanda-comentario-body";

    const texto = document.createElement("div");
    texto.className = "detalhes-demanda-comentario-texto";
    texto.textContent = comentario.conteudo; // Para evitar que o comentário seja interpretado como HTML

    body.append(texto);
    div.append(header, body);
    return div;
}


// Busca os comentários da demanda e mostra na lista
async function carregarComentarios() {
    try {
        const comentarios = await listarComentariosDemandaAPI(id_demanda);

        if (comentarios.length) {
            lista_comentarios.replaceChildren(...comentarios.map(criarComentario));
        } else {
            lista_comentarios.textContent = "Nenhum comentário registrado.";
        }
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    }
}


// Clique em uma tarefa da lista mostra a descrição dela (se não estiver em modo de edição)
lista_ul.addEventListener("click", (event) => {
    const item = event.target.closest(".detalhes-demanda-tarefa-item"); // Sobe até o item da tarefa clicada
    if (item && !editando) {
        mostrarDescricao(demanda.tarefas.find((t) => t.id === Number(item.dataset.id)));
    }
});


// Marcar ou desmarcar uma tarefa: salva a alteração no servidor
lista_ul.addEventListener("change", async (event) => {
    const checkbox = event.target;
    const id_tarefa = Number(checkbox.closest(".detalhes-demanda-tarefa-item").dataset.id);

    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    atualizarProgresso();
    checkbox.disabled = true; // Bloqueia a caixa enquanto salva

    try {
        await atualizarStatusTarefaAPI(id_demanda, id_tarefa, checkbox.checked);
    } catch (erro) {
        // Se der erro, desfaz a marcação e a barra de progresso
        checkbox.checked = !checkbox.checked;
        atualizarProgresso();
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        checkbox.disabled = false;
    }
});


// Botão Iniciar e Entregar (envio do formulário das tarefas)
lista_tarefas.addEventListener("submit", async (event) => {
    event.preventDefault(); // Impede o envio padrão do formulário
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    if (!demanda) return;

    // Para entregar, todas as tarefas precisam estar marcadas
    const checks = lista_ul.querySelectorAll(".detalhes-demanda-tarefa-checkbox");
    if (demanda.status === 2 && ![...checks].every((c) => c.checked)) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", "Erro! É necessário concluir todas as tarefas antes de entregar a demanda.");
        return;
    }

    btn_entregar.disabled = true; // Desativa botão de entregar
    try {
        let texto;
        if (demanda.status === 1) {
            // Aberta -> Em andamento
            const resultado = await iniciarDemandaAPI(id_demanda);
            demanda.status = resultado.status;
            texto = "Demanda iniciada. Status alterado para Em andamento.";
        } else {
            // Em andamento -> Em revisão
            const resultado = await entregarDemandaAPI(id_demanda);
            demanda.status = resultado.status;
            texto = "Demanda entregue com sucesso. Status alterado para Em revisão.";
        }
        await atualizarInfoDemanda();
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-sucesso", texto);
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        atualizarBotaoAcao(); // Ajusta o botão e as tarefas ao novo status
    }
});


// Botão de fechar da mensagem do rodapé
btn_fechar_mensagem.addEventListener("click", () => {
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
});


// Botão de fechar da barra de ferramentas, cancelar a edição ou volta para a descrição da demanda
ddtoolbar_fechar.addEventListener("click", () => {
    if (editando) {
        cancelarEdicao();
    } else {
        mostrarDescricao(null);
    }
});


// Botão de editar e salvar a descrição
ddtoolbar_editar.addEventListener("click", async () => {
    if (!demanda) return;
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    ddtoolbar_editar.disabled = true;

    try {
        if (!editando) {
            // Entra no modo de edição: busca o Markdown e mostra em um textarea
            const {markdown} = await buscarDescricaoAPI(id_demanda, tarefa_atual?.id);
            const textarea = document.createElement("textarea");
            textarea.className = "detalhes-demanda-desc-textarea";
            textarea.maxLength = 90000; // Limita os caracteres da descrição
            textarea.value = markdown;
            ddesc_texto.replaceChildren(textarea);
            editando = true;
        } else {
            // Envia o texto para o servidor e mostra a descrição atualizada
            const textarea = ddesc_texto.querySelector("textarea");
            const {descricaoHtml} = await salvarDescricaoAPI(id_demanda, tarefa_atual?.id ?? null, textarea.value);
            const item = tarefa_atual ?? demanda;
            item.descricaoHtml = descricaoHtml;
            editando = false;
            mostrarDescricao(tarefa_atual);
            mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-sucesso", "Descrição salva.");
            await atualizarInfoDemanda(); // Atualiza a data de atualização
        }
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        ddtoolbar_editar.disabled = false;
        atualizarToolbar();
    }
});


// Botão de recarregar busca a descrição de novo no servidor caso o arquivo não tenha atualizado automaticamente
ddtoolbar_recarregar.addEventListener("click", async () => {
    if (!demanda || editando) return;
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    ddtoolbar_recarregar.disabled = true;

    try {
        const {descricaoHtml} = await buscarDescricaoAPI(id_demanda, tarefa_atual?.id);
        const item = tarefa_atual ?? demanda;
        item.descricaoHtml = descricaoHtml;
        mostrarDescricao(tarefa_atual);
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        atualizarToolbar();
    }
});


// Botão de baixar salva a descrição em um arquivo .md
ddtoolbar_baixar.addEventListener("click", async () => {
    if (!demanda) return;
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    ddtoolbar_baixar.disabled = true;

    try {
        const {markdown} = await buscarDescricaoAPI(id_demanda, tarefa_atual?.id);
        if (!markdown.trim()) throw new Error("Não há descrição para baixar.");

        // Cria um link temporário para iniciar o download
        const item = tarefa_atual ?? demanda;
        const link = document.createElement("a");
        link.href = "data:text/markdown;charset=utf-8," + encodeURIComponent(markdown);
        link.download = `${item.titulo}.md`; // Nome do arquivo baixado é o mesmo do título da demanda/tarefa
        link.click();
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        ddtoolbar_baixar.disabled = false;
    }
});


// Botão de importar abre a janela de escolha de arquivo
ddtoolbar_importar.addEventListener("click", () => {
    input_importar.click();
});


// Quando um arquivo é escolhido, usa o conteúdo como a nova descrição
input_importar.addEventListener("change", async () => {
    const arquivo = input_importar.files[0];
    input_importar.value = ""; // Limpa o campo para poder escolher o mesmo arquivo de novo
    if (!demanda || !arquivo) return;
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);

    if (editando) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", "Saia do modo de edição para importar.");
        return;
    }

    ddtoolbar_importar.disabled = true;
    try {
        const markdown = await arquivo.text(); // Lê o conteúdo do arquivo como texto
        if (!markdown.trim()) throw new Error("O arquivo está vazio.");
        if (markdown.length > 90000) throw new Error("A descrição deve ter no máximo 90000 caracteres.");

        const {descricaoHtml} = await salvarDescricaoAPI(id_demanda, tarefa_atual?.id ?? null, markdown);
        const item = tarefa_atual ?? demanda;
        item.descricaoHtml = descricaoHtml;
        mostrarDescricao(tarefa_atual);
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-sucesso", "Descrição importada com sucesso.");
        await atualizarInfoDemanda();
    } catch (erro) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", erro.message);
    } finally {
        ddtoolbar_importar.disabled = false;
    }
});


// Botão de imprimir abre uma nova janela só com a descrição e chama a função de impressão do navegador
ddtoolbar_imprimir.addEventListener("click", () => {
    if (!demanda) return;
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);

    const item = tarefa_atual ?? demanda;
    if (!item.descricaoHtml) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", "Sem descrição para imprimir.");
        return;
    }

    // Define o estilo e escreve a descrição na nova janela
    const janela = window.open("", "_blank");
    janela.document.write(`<style>
        body {font-family: Arial, sans-serif; line-height: 1.5; margin: 2cm;}
        table {border-collapse: collapse;}
        th, td {border: 1px solid black; padding: 4px 8px;}
    </style>${item.descricaoHtml}`);
    janela.document.title = item.titulo;
    janela.document.close();
    janela.print();
});


// Envio do formulário de comentário
form_comentario.addEventListener("submit", async (event) => {
    event.preventDefault();
    comentario_mensagem.textContent = "";

    // Não aceita comentário vazio (ou só com espaços)
    const conteudo = comentario_texto.value.trim();
    if (!conteudo) {
        comentario_mensagem.textContent = "O comentário não pode estar vazio.";
        return;
    }

    btn_registrar_comentario.disabled = true;
    try {
        await registrarComentarioAPI(id_demanda, conteudo);
        comentario_texto.value = ""; // Limpa o campo
        await carregarComentarios(); // Atualiza a lista com o novo comentário
    } catch (erro) {
        comentario_mensagem.textContent = erro.message;
    } finally {
        btn_registrar_comentario.disabled = false;
    }
});


// Botão de fechar do cabeçalho
btn_fechar_janela.addEventListener("click", fecharDetalhes);


// Tecla Esc cancela a edição ou fecha a janela (se não estiver editando)
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        if (editando) cancelarEdicao();
        else fecharDetalhes();
    }
});


// Clique fora da janela fecha o overlay
document.addEventListener("click", (event) => {
    const foraDaJanela = event.target === document.documentElement || event.target === document.body;
    if (no_overlay && foraDaJanela) fecharDetalhes();
});


// Ao abrir a página, carrega a demanda e os comentários
carregarDemanda();
carregarComentarios();
