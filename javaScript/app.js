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

/* ---------- Menu de todas as páginas ---------- */
function montarCabecalho(paginaAtiva) {
  const alvo = document.getElementById("cabecalho");
  if (!alvo) return;

  // Para adicionar uma página ao menu, acrescente uma linha aqui
  const paginas = [
    { id: "inicio", nome: "Início", link: "index.html" },
    { id: "servicos", nome: "Serviços", link: "servicos.html" },
    { id: "acompanhamento", nome: "Acompanhamento diário", link: "acompanhamento.html" },
    { id: "gastos", nome: "Gastos", link: "gastos.html" }
  ];

  const itens = paginas.map(p =>
    '<a href="' + p.link + '" class="' + (p.id === paginaAtiva ? "ativo" : "") + '"' +
    (p.id === paginaAtiva ? ' aria-current="page"' : "") + '>' + p.nome + '</a>'
  ).join("");

  alvo.innerHTML =
    '<div class="cabecalho-interno">' +
      '<a class="logo" href="index.html">Moraes Services</a>' +
      '<button type="button" class="btn-menu" id="btn-menu" aria-expanded="false" aria-controls="menu-principal">☰ Menu</button>' +
      '<nav class="menu" id="menu-principal" aria-label="Menu principal">' + itens + '</nav>' +
    '</div>';

  // Botão do menu no celular
  const btnMenu = document.getElementById("btn-menu");
  const menu = document.getElementById("menu-principal");
  btnMenu.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    btnMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
  });
}