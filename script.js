const tarefa1 = document.querySelector("#tarefa_1_status_id");
const tarefa2 = document.querySelector("#tarefa_2_status_id");
const tarefa3 = document.querySelector("#tarefa_3_status_id");
const tarefa4 = document.querySelector("#tarefa_4_status_id");
const tarefa5 = document.querySelector("#tarefa_5_status_id");
const tarefa6 = document.querySelector("#tarefa_6_status_id");
const tarefa7 = document.querySelector("#tarefa_7_status_id");
const tarefa8 = document.querySelector("#tarefa_8_status_id");
const tarefa9 = document.querySelector("#tarefa_9_status_id");
const lista_tarefas = document.querySelector("#detalhes-demanda-form-lista-tarefas");
const labels_lista_tarefas = document.querySelector(".detalhes-demanda-tarefa-label")
const detalhes_demanda_tarefa = document.querySelectorAll(".detalhes-demanda-tarefa")

const div_detalhes_demanda_mensagem = document.querySelector(".detalhes-demanda-janela-footer-mensagem");
const mensagem_detalhes_demanda = document.querySelector("#detalhes-demanda-janela-footer-mensagem-texto");
const btn_fechar_mensagem = document.querySelector("#detalhes-demanda-janela-footer-mensagem-fechar");

const ddtoolbar_editar = document.querySelector("#detalhes-demanda-toolbar-btn-editar")
const ddtoolbar_fechar = document.querySelector("#detalhes-demanda-toolbar-btn-fechar")
const ddtoolbar_apagar = document.querySelector("#detalhes-demanda-toolbar-btn-apagar")

const ddesc_texto = document.querySelector(".detalhes-demanda-desc-texto-editavel")

const tarefas = [
    tarefa1,
    tarefa2,
    tarefa3,
    tarefa4,
    tarefa5,
    tarefa6,
    tarefa7,
    tarefa8,
    tarefa9
];

const demanda_mensagem = [
    div_detalhes_demanda_mensagem,
    mensagem_detalhes_demanda,
    btn_fechar_mensagem
]


function mostrarMensagem(elementos, elemento_texto, classe, mensagem) {
    elementos.forEach((elemento) => {
        elemento.classList.remove("invisivel")
    })
    elemento_texto.classList.add(classe);
    elemento_texto.innerText = mensagem
}


function limparMensagens(elementos, elemento_texto) {
    elementos.forEach((elemento) => {
        elemento.classList.add("invisivel")
    });
    elemento_texto.classList.remove("mensagem-erro");
    elemento_texto.classList.remove("mensagem-sucesso");
    elemento_texto.innerText = "..."
}


lista_tarefas.addEventListener("submit", (event) => {
    event.preventDefault();
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
    let tarefasConcluidas = true;

    tarefas.forEach((tarefa) => {
        if (!tarefa.checked) {
            tarefasConcluidas = false;
        }
    });

    if (tarefasConcluidas === true) {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-sucesso", "Demanda Concluída com Sucesso.")
    } else {
        mostrarMensagem(demanda_mensagem, mensagem_detalhes_demanda, "mensagem-erro", "Erro! É necessário concluir todas as tarefas antes de entregar a demanda.")
    }
});


labels_lista_tarefas.addEventListener("click", (event) => {
    event.preventDefault();
});


detalhes_demanda_tarefa.forEach((detalhe_demanda_tarefa) => {
    detalhe_demanda_tarefa.addEventListener("click", () => {
        ddtoolbar_fechar.disabled = false
        ddesc_texto.innerHTML = "Texto..."
    })
});


btn_fechar_mensagem.addEventListener("click", (event) => {
    limparMensagens(demanda_mensagem, mensagem_detalhes_demanda);
});


ddtoolbar_editar.addEventListener("click", () => {
    if (ddtoolbar_editar.textContent === "✏️") {
        ddtoolbar_editar.textContent = "💾"
        ddtoolbar_editar.classList.add("detalhes-demanda-toolbar-btn-pressionado")
    } else {
        ddtoolbar_editar.textContent = "✏️"
        ddtoolbar_editar.classList.remove("detalhes-demanda-toolbar-btn-pressionado")
    }
});


ddtoolbar_fechar.addEventListener("click", () => {
    ddtoolbar_fechar.disabled = true
});

ddtoolbar_apagar.addEventListener("click", () => {
    ddesc_texto.innerHTML = ""
});
