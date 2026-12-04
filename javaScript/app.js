/* ==========================================================
   app.js — lógica do sistema Moraes Services

   Os dados ficam salvos no navegador (localStorage), ou seja,
   só existem neste computador/navegador. Não limpe os dados do
   navegador, senão os registros somem.
   ========================================================== */

const Banco = {
  ler(chave, padrao) {
    try {
      const v = localStorage.getItem(chave);
      return v ? JSON.parse(v) : padrao;
    } catch (e) {
      return padrao;
    }
  },
  gravar(chave, valor) {
    localStorage.setItem(chave, JSON.stringify(valor));
  }
};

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
  return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto == null ? "" : String(texto);
  return div.innerHTML;
}

function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- Serviços ---------- */
const Servicos = {
  todos() { return Banco.ler("servicos", []); },
  salvar(lista) { Banco.gravar("servicos", lista); },

  adicionar(dados) {
    const lista = this.todos();
    lista.push({ id: novoId(), concluido: false, ...dados });
    this.salvar(lista);
  },

  atualizar(id, mudancas) {
    this.salvar(this.todos().map(s => (s.id === id ? { ...s, ...mudancas } : s)));
  },

  remover(id) {
    this.salvar(this.todos().filter(s => s.id !== id));
    // remove também os gastos desse serviço
    Gastos.salvar(Gastos.todos().filter(g => g.servicoId !== id));
  },

  // Retorna "concluido", "atrasado" ou "pendente"
  status(servico) {
    if (servico.concluido) return "concluido";
    if (servico.prazo && servico.prazo < hojeISO()) return "atrasado";
    return "pendente";
  }
};

/* ---------- Gastos ---------- */
const Gastos = {
  todos() { return Banco.ler("gastos", []); },
  salvar(lista) { Banco.gravar("gastos", lista); },

  adicionar(dados) {
    const lista = this.todos();
    lista.push({ id: novoId(), ...dados });
    this.salvar(lista);
  },

  remover(id) {
    this.salvar(this.todos().filter(g => g.id !== id));
  },

  doServico(servicoId) {
    return this.todos().filter(g => g.servicoId === servicoId);
  },

  totalDoServico(servicoId) {
    return this.doServico(servicoId).reduce((soma, g) => soma + Number(g.valor), 0);
  }
};

/* ---------- Acompanhamento diário de clientes ---------- */
const Acompanhamento = {
  todos() { return Banco.ler("acompanhamento", []); },
  salvar(lista) { Banco.gravar("acompanhamento", lista); },

  adicionar(dados) {
    const lista = this.todos();
    lista.push({ id: novoId(), ...dados });
    this.salvar(lista);
  },

  remover(id) {
    this.salvar(this.todos().filter(c => c.id !== id));
  }
};

/* ---------- Menu ---------- */
// O menu fica escrito direto no HTML de cada página (nav class="menu").
// Aqui só destacamos a página atual. Se o <header id="cabecalho"> estiver
// vazio, o menu é montado por aqui (assim as páginas antigas continuam funcionando).
const MENU_HTML =
  '<div class="cabecalho-interno">' +
    '<a class="logo" href="index.html">Moraes Services</a>' +
    '<nav class="menu" aria-label="Menu principal">' +
      '<a href="index.html">Início</a>' +
      '<a href="servicos.html">Serviços</a>' +
      '<a href="acompanhamento.html">Acompanhamento diário</a>' +
      '<a href="gastos.html">Gastos</a>' +
    '</nav>' +
  '</div>';

function montarCabecalho() {
  const alvo = document.getElementById("cabecalho");
  if (alvo && alvo.children.length === 0) alvo.innerHTML = MENU_HTML;

  const atual = decodeURIComponent(location.pathname.split("/").pop()) || "index.html";
  document.querySelectorAll(".menu a").forEach(a => {
    const ativo = a.getAttribute("href") === atual;
    a.classList.toggle("ativo", ativo);
    if (ativo) a.setAttribute("aria-current", "page");
  });
}

document.addEventListener("DOMContentLoaded", montarCabecalho);