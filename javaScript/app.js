/* ==========================================================
   app.js — lógica do sistema Moraes Services

   Os dados ficam salvos no navegador (localStorage), ou seja,
   só existem neste computador/navegador. Não limpe os dados do
   navegador, senão os registros somem.
   ========================================================== */

const SUPABASE_URL = "https://zcihvynvxpobtrsvfuph.supabase.co";
const SUPABASE_KEY = "sb_publishable_maXr9XJMGEStkk_VJGqNog_B0_qEA1y";

const clienteSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* ---------- Autenticação ---------- */

async function exigirLogin() {
    const paginaAtual = location.pathname.split("/").pop();

    if (paginaAtual === "index.html") {
        return true;
    }

    const { data, error } = await clienteSupabase.auth.getSession();

    if (error || !data.session) {
        const destino = location.pathname.includes("/pages/")
            ? "../index.html"
            : "./index.html";

        window.location.replace(destino);
        return false;
    }

    return true;
}

async function fazerLogout() {
    await clienteSupabase.auth.signOut();

    const destino = location.pathname.includes("/pages/")
        ? "../index.html"
        : "./index.html";

    window.location.replace(destino);
}

async function usuarioAtual() {
    const { data, error } = await clienteSupabase.auth.getUser();

    if (error || !data.user) {
        throw new Error("Usuário não autenticado.");
    }

    return data.user;
}

/* ---------- Tratamento de erros ---------- */

function verificarErro(error) {
    if (error) {
        console.error("Erro no Supabase:", error);
        throw error;
    }
}

/* ---------- Utilitários ---------- */

function hojeISO() {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");

    return d.getFullYear() + "-" + mes + "-" + dia;
}

function formatarData(iso) {
    if (!iso) return "—";

    const [a, m, d] = iso.split("-");
    return d + "/" + m + "/" + a;
}

function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function escapar(texto) {
    const div = document.createElement("div");
    div.textContent = texto == null ? "" : String(texto);

    return div.innerHTML;
}

/* ---------- Serviços ---------- */

const Servicos = {

    async todos() {
        const { data, error } = await clienteSupabase
            .from("servicos")
            .select("*");

        verificarErro(error);

        return data || [];
    },

    async adicionar(dados) {
        const usuario = await usuarioAtual();

        const { data, error } = await clienteSupabase
            .from("servicos")
            .insert({
                user_id: usuario.id,
                cliente: dados.cliente,
                descricao: dados.descricao,
                prazo: dados.prazo,
                valor: dados.valor,
                concluido: false
            })
            .select()
            .single();

        verificarErro(error);

        return data;
    },

    async atualizar(id, mudancas) {
        const { data, error } = await clienteSupabase
            .from("servicos")
            .update(mudancas)
            .eq("id", id)
            .select()
            .single();

        verificarErro(error);

        return data;
    },

    async remover(id) {
        const { error } = await clienteSupabase
            .from("servicos")
            .delete()
            .eq("id", id);

        verificarErro(error);
    },

    status(servico) {
        if (servico.concluido) return "concluido";

        if (servico.prazo && servico.prazo < hojeISO()) {
            return "atrasado";
        }

        return "pendente";
    }
};

/* ---------- Gastos ---------- */

const Gastos = {

    async todos() {
        const { data, error } = await clienteSupabase
            .from("gastos")
            .select("*");

        verificarErro(error);

        return (data || []).map(g => ({
            ...g,
            servicoId: g.servico_id
        }));
    },

    async adicionar(dados) {
        const usuario = await usuarioAtual();

        const { data, error } = await clienteSupabase
            .from("gastos")
            .insert({
                user_id: usuario.id,
                servico_id: dados.servicoId,
                item: dados.item,
                valor: dados.valor,
                data: dados.data
            })
            .select()
            .single();

        verificarErro(error);

        return {
            ...data,
            servicoId: data.servico_id
        };
    },

    async remover(id) {
        const { error } = await clienteSupabase
            .from("gastos")
            .delete()
            .eq("id", id);

        verificarErro(error);
    },

    async doServico(servicoId) {
        const gastos = await this.todos();

        return gastos.filter(g => g.servicoId === servicoId);
    },

    async totalDoServico(servicoId) {
        const gastos = await this.doServico(servicoId);

        return gastos.reduce(
            (soma, g) => soma + Number(g.valor),
            0
        );
    }
};

/* ---------- Acompanhamento diário ---------- */

const Acompanhamento = {

    async todos() {
        const { data, error } = await clienteSupabase
            .from("acompanhamento")
            .select("*");

        verificarErro(error);

        return data || [];
    },

    async adicionar(dados) {
        const usuario = await usuarioAtual();

        const { data, error } = await clienteSupabase
            .from("acompanhamento")
            .insert({
                user_id: usuario.id,
                data: dados.data,
                cliente: dados.cliente,
                endereco: dados.endereco,
                montador: dados.montador,
                origem: dados.origem,
                material: dados.material
            })
            .select()
            .single();

        verificarErro(error);

        return data;
    },

    async remover(id) {
        const { error } = await clienteSupabase
            .from("acompanhamento")
            .delete()
            .eq("id", id);

        verificarErro(error);
    }
};

/* ---------- Menu ---------- */

const CAMINHO_BASE = "/prjMoraesServices/";

const MENU_HTML =
    '<div class="cabecalho-interno">' +
        '<a class="logo" href="' + CAMINHO_BASE + 'home.html">Moraes Services</a>' +
        '<nav class="menu" aria-label="Menu principal">' +
            '<a href="' + CAMINHO_BASE + 'home.html">Início</a>' +
            '<a href="' + CAMINHO_BASE + 'pages/servicos.html">Serviços</a>' +
            '<a href="' + CAMINHO_BASE + 'pages/acompanhamento.html">Acompanhamento diário</a>' +
            '<a href="' + CAMINHO_BASE + 'pages/gastos.html">Gastos</a>' +
        '</nav>' +
    '</div>';

function montarCabecalho() {
    const alvo = document.getElementById("cabecalho");

    if (alvo && alvo.children.length === 0) {
        alvo.innerHTML = MENU_HTML;
    }

    const atual = decodeURIComponent(
        location.pathname.split("/").pop()
    ) || "home.html";

    document.querySelectorAll(".menu a").forEach(a => {
        const destino = a.getAttribute("href").split("/").pop();
        const ativo = destino === atual;

        a.classList.toggle("ativo", ativo);

        if (ativo) {
            a.setAttribute("aria-current", "page");
        }
    });
}

document.addEventListener("DOMContentLoaded", montarCabecalho);


const BASE_PWA = location.pathname.includes("/prjMoraesServices/")
    ? "/prjMoraesServices/"
    : "/";

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register(
            BASE_PWA + "service-worker.js"
        )
        .then(() => {
            console.log("Aplicativo preparado para instalação!");
        })
        .catch(erro => {
            console.error("Erro ao registrar o Service Worker:", erro);
        });
    });
}