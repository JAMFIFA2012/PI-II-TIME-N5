// Autor: Bruno Fogaça dos Santos
// Dashboard: mostra o usuário logado, os totais de demandas e a atividade recente, tudo vindo do servidor.
// Usa as funções do api.js e do api_login.js (buscarSessaoAPI, buscarDashboardAPI, listarHistoricoAPI, listarComentariosAPI, logoutAPI)
// e do sessao.js (exigirSessao, tratarErroSessao, sairDoSistema).

// Atalho para buscar elementos pelo id
const $ = (id) => document.getElementById(id);

// Nomes de cada código do banco de dados
const nomesStatus = {1: "Aberta", 2: "Em andamento", 3: "Em revisão", 4: "Concluída", 5: "Cancelada"};
const nomesPrioridade = {1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa"};
const nomesTipoAlteracao = {1: "Status", 2: "Responsável", 3: "Prioridade", 4: "Prazo", 5: "Cancelamento"};

// Descrição do acesso de cada grupo, mostrada no quadro "Seu acesso"
const descricoesGrupo = {
    0: "Acompanhamento das demandas atribuídas a você",
    1: "Acompanhamento e organização da equipe",
    2: "Visão administrativa do sistema"
};

// Formata datas no padrão brasileiro
const formatoData = new Intl.DateTimeFormat("pt-BR");
const formatoDataHora = new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeStyle: "short"});

// Escapa caracteres especiais para o texto vindo do banco não ser interpretado como HTML
function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]));
}


// PARTE 1 - DADOS DO USUÁRIO LOGADO

// Preenche o nome, o perfil (grupo) e a inicial do avatar com os dados da sessão
function aplicarPerfil(usuario) {
    const nomeGrupo = NOMES_GRUPO[usuario.grupo] ?? "Perfil não definido";
    const nomeCompleto = `${usuario.nome} ${usuario.sobrenome}`;
    $("user-name").textContent = nomeCompleto;
    $("welcome-name").textContent = usuario.nome;
    $("user-role").textContent = nomeGrupo;
    $("role-label").textContent = nomeGrupo;
    $("role-description").textContent = descricoesGrupo[usuario.grupo] ?? "";
    document.querySelector(".avatar").textContent = usuario.nome.charAt(0).toUpperCase();
}

// O botão ao lado do nome passa a ser o botão de sair
$("profile-toggle").title = "Sair do sistema";
$("profile-toggle").addEventListener("click", () => {
    if (confirm("Deseja sair do sistema?")) sairDoSistema();
});


// PARTE 2 - RESUMO DAS DEMANDAS

// Cria o HTML de uma demanda do resumo (clicar abre os detalhes dela)
function itemDemanda(demanda, detalhe) {
    return `<a class="summary-item" href="detalhes_demanda.html?id=${demanda.id}" style="text-decoration:none;color:inherit">
        <div><strong>${esc(demanda.titulo)}</strong><small>${esc(detalhe)}</small></div>
        <span class="tag">${esc(nomesStatus[demanda.status] ?? "Sem status")}</span>
    </a>`;
}

// Busca os números do dashboard no servidor e mostra os totais e as demandas que precisam de atenção
async function carregarResumo() {
    $("summary-list").innerHTML = "<p class=\"muted\">Carregando...</p>";
    try {
        const dados = await buscarDashboardAPI();

        // Totais dos cartões de cima
        $("total-demandas").textContent = dados.total;
        $("andamento").textContent = dados.porStatus[2];
        $("concluidas").textContent = dados.porStatus[4];

        // Lista de atenção: críticas ainda abertas e as que vencem em até 7 dias
        let html = "";
        if (dados.criticasAbertas.length) {
            html += "<p class=\"muted\"><strong>Demandas críticas em aberto</strong></p>";
            html += dados.criticasAbertas.slice(0, 5).map(d =>
                itemDemanda(d, `Prioridade ${nomesPrioridade[d.prioridade]}${d.prazo ? " · Prazo: " + formatoData.format(new Date(d.prazo)) : ""}`)
            ).join("");
        }
        if (dados.proximasDoPrazo.length) {
            html += "<p class=\"muted\"><strong>Próximas do prazo (7 dias)</strong></p>";
            html += dados.proximasDoPrazo.slice(0, 5).map(d =>
                itemDemanda(d, `Prazo: ${formatoData.format(new Date(d.prazo))}`)
            ).join("");
        }
        $("summary-list").innerHTML = html || "<p class=\"muted\">Nenhuma demanda crítica ou próxima do prazo.</p>";
        $("notice").textContent = "Resumo atualizado pelo servidor.";
    } catch (erro) {
        if (tratarErroSessao(erro)) return;
        // Em caso de erro, mostra os traços e a mensagem do servidor
        $("total-demandas").textContent = "—";
        $("andamento").textContent = "—";
        $("concluidas").textContent = "—";
        $("summary-list").innerHTML = `<p class="muted">${esc(erro.message)}</p>`;
        $("notice").textContent = "Não foi possível atualizar o resumo.";
    }
}


// PARTE 3 - ATIVIDADE RECENTE (HISTÓRICO E COMENTÁRIOS)

// Cria a seção "Atividade recente" logo depois do resumo (o dashboard.html não precisa ser alterado)
const secaoAtividade = document.createElement("section");
secaoAtividade.className = "content";
secaoAtividade.innerHTML = `
    <div class="section-head"><div><h2>Atividade recente</h2><p>Últimas alterações e comentários nas demandas.</p></div></div>
    <div id="atividade-historico" class="summary-list"></div>
    <div id="atividade-comentarios" class="summary-list"></div>`;
$("summary-list").closest("section").insertAdjacentElement("afterend", secaoAtividade);

// Transforma um registro do histórico em texto (os valores de status e prioridade vêm como código)
function descreverAlteracao(h) {
    const traduzir = (valor) => {
        if (valor === null || valor === undefined) return "—";
        if (h.tipo === 1) return nomesStatus[valor] ?? valor;
        if (h.tipo === 3) return nomesPrioridade[valor] ?? valor;
        return valor;
    };
    if (h.tipo === 5) return "Demanda cancelada";
    return `${nomesTipoAlteracao[h.tipo]}: ${traduzir(h.valorAnterior)} → ${traduzir(h.valorNovo)}`;
}

// Busca o histórico de alterações (todas as demandas que o usuário pode ver) e mostra as 5 mais recentes
async function carregarHistorico() {
    const area = $("atividade-historico");
    try {
        const historico = await listarHistoricoAPI();
        area.innerHTML = "<p class=\"muted\"><strong>Histórico de alterações</strong></p>" + (historico.length
            ? historico.slice(0, 5).map(h => `<div class="summary-item">
                <div><strong>${esc(h.tituloDemanda)}</strong>
                <small>${esc(h.usuario)} · ${esc(descreverAlteracao(h))} · ${formatoDataHora.format(new Date(h.dataHora))}</small></div>
                <span class="tag">${esc(nomesTipoAlteracao[h.tipo])}</span></div>`).join("")
            : "<p class=\"muted\">Nenhuma alteração registrada.</p>");
    } catch (erro) {
        if (tratarErroSessao(erro)) return;
        area.innerHTML = `<p class="muted">${esc(erro.message)}</p>`;
    }
}

// Busca os comentários de todas as demandas (só quem tem a permissão de ver todos os comentários recebe os dados)
async function carregarComentarios() {
    const area = $("atividade-comentarios");
    try {
        const comentarios = await listarComentariosAPI();
        area.innerHTML = "<p class=\"muted\"><strong>Comentários recentes</strong></p>" + (comentarios.length
            ? comentarios.slice(0, 5).map(c => `<a class="summary-item" href="detalhes_demanda.html?id=${c.demanda}" style="text-decoration:none;color:inherit">
                <div><strong>${esc(c.tituloDemanda)}</strong>
                <small>${esc(c.usuario)}: ${esc(c.conteudo.length > 90 ? c.conteudo.slice(0, 90) + "..." : c.conteudo)} · ${formatoDataHora.format(new Date(c.dataHora))}</small></div>
                <span class="tag">Comentário</span></a>`).join("")
            : "<p class=\"muted\">Nenhum comentário registrado.</p>");
    } catch (erro) {
        if (tratarErroSessao(erro)) return;
        area.innerHTML = ""; // Sem permissão (ou erro): simplesmente não mostra este bloco
    }
}


// PARTE 4 - INICIAR O DASHBOARD

// Recarrega os dados da tela
function atualizarTudo() {
    carregarResumo();
    carregarHistorico();
    carregarComentarios();
}

$("refresh").addEventListener("click", atualizarTudo);

// Primeiro confere a sessão (se não houver, vai para o login), depois carrega tudo
(async function iniciar() {
    try {
        const usuario = await exigirSessao();
        if (!usuario) return;
        aplicarPerfil(usuario);
        atualizarTudo();
    } catch (erro) {
        $("notice").textContent = "Não foi possível conectar ao servidor. Verifique se ele está ligado.";
    }
})();
