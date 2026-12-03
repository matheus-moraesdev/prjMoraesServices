/* ==========================================================
   app.js — lógica do sistema (dados salvos no navegador)

   IMPORTANTE: os dados ficam no localStorage, ou seja, só existem
   neste navegador/computador. Para vários dispositivos e para um
   cadastro por email de verdade (com confirmação), será preciso
   um servidor/banco de dados (ex.: Firebase ou Supabase).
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

/* ---------- Sessão, cadastro e segurança ---------- */
const MAX_TENTATIVAS = 5;          // erros de senha antes de bloquear
const MINUTOS_BLOQUEIO = 5;        // tempo de bloqueio

const Seguranca = {
  bytesParaHex(buf) {
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  },

  sal() {
    return this.bytesParaHex(crypto.getRandomValues(new Uint8Array(16)));
  },

  // Nunca guardamos a senha em si, só um "hash" (PBKDF2 + sal aleatório)
  async hash(texto, sal) {
    const enc = new TextEncoder();
    const chave = await crypto.subtle.importKey("raw", enc.encode(texto), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(sal), iterations: 150000, hash: "SHA-256" },
      chave, 256
    );
    return this.bytesParaHex(bits);
  },

  // Código de recuperação no formato XXXX-XXXX-XXXX
  gerarCodigo() {
    const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0/I/1 para não confundir
    const sorteio = crypto.getRandomValues(new Uint8Array(12));
    const txt = Array.from(sorteio).map(n => letras[n % letras.length]).join("");
    return txt.match(/.{4}/g).join("-");
  },

  normalizarCodigo(c) {
    return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  },

  // Regras da senha: mínimo 8 caracteres, com letra e número
  validarSenha(senha) {
    if (senha.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
    if (!/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) return "A senha precisa ter letras e números.";
    return null;
  }
};

const Sessao = {
  usuarios() { return Banco.ler("usuarios", []); },
  salvarUsuarios(lista) { Banco.gravar("usuarios", lista); },
  atual() { return Banco.ler("sessao", null); },

  // Retorna { erro } ou { codigo } (código de recuperação, mostrado uma única vez)
  async cadastrar(nome, email, senha) {
    email = email.trim().toLowerCase();
    const lista = this.usuarios();
    if (lista.some(u => u.email === email)) {
      return { erro: "Email já existente" };
    }
    const erroSenha = Seguranca.validarSenha(senha);
    if (erroSenha) return { erro: erroSenha };

    const codigo = Seguranca.gerarCodigo();
    const sal = Seguranca.sal();
    const salCodigo = Seguranca.sal();
    lista.push({
      nome: nome.trim(),
      email,
      sal,
      hash: await Seguranca.hash(senha, sal),
      salCodigo,
      hashCodigo: await Seguranca.hash(Seguranca.normalizarCodigo(codigo), salCodigo),
      tentativas: 0,
      bloqueadoAte: 0
    });
    this.salvarUsuarios(lista);
    Banco.gravar("sessao", { nome: nome.trim(), email });
    return { codigo };
  },

  // Retorna mensagem de erro ou null se deu certo
  async entrar(email, senha) {
    email = email.trim().toLowerCase();
    const lista = this.usuarios();
    const u = lista.find(x => x.email === email);
    const generico = "Email ou senha incorretos.";
    if (!u || !u.hash) return generico;

    if (u.bloqueadoAte && Date.now() < u.bloqueadoAte) {
      const min = Math.ceil((u.bloqueadoAte - Date.now()) / 60000);
      return "Muitas tentativas. Tente de novo em " + min + " min.";
    }

    if ((await Seguranca.hash(senha, u.sal)) !== u.hash) {
      u.tentativas = (u.tentativas || 0) + 1;
      if (u.tentativas >= MAX_TENTATIVAS) {
        u.bloqueadoAte = Date.now() + MINUTOS_BLOQUEIO * 60000;
        u.tentativas = 0;
      }
      this.salvarUsuarios(lista);
      return generico;
    }

    u.tentativas = 0;
    u.bloqueadoAte = 0;
    this.salvarUsuarios(lista);
    Banco.gravar("sessao", { nome: u.nome, email: u.email });
    return null;
  },

  // Esqueci minha senha: email + código de recuperação → nova senha
  // Retorna { erro } ou { codigo } (novo código de recuperação)
  async redefinirSenha(email, codigo, novaSenha) {
    email = email.trim().toLowerCase();
    const lista = this.usuarios();
    const u = lista.find(x => x.email === email);
    const generico = "Email ou código de recuperação incorretos.";
    if (!u || !u.hashCodigo) return { erro: generico };

    if (u.bloqueadoAte && Date.now() < u.bloqueadoAte) {
      const min = Math.ceil((u.bloqueadoAte - Date.now()) / 60000);
      return { erro: "Muitas tentativas. Tente de novo em " + min + " min." };
    }

    const erroSenha = Seguranca.validarSenha(novaSenha);
    if (erroSenha) return { erro: erroSenha };

    const confere = (await Seguranca.hash(Seguranca.normalizarCodigo(codigo), u.salCodigo)) === u.hashCodigo;
    if (!confere) {
      u.tentativas = (u.tentativas || 0) + 1;
      if (u.tentativas >= MAX_TENTATIVAS) {
        u.bloqueadoAte = Date.now() + MINUTOS_BLOQUEIO * 60000;
        u.tentativas = 0;
      }
      this.salvarUsuarios(lista);
      return { erro: generico };
    }

    // Código correto: troca a senha e gera um novo código (o antigo deixa de valer)
    const novoCodigo = Seguranca.gerarCodigo();
    u.sal = Seguranca.sal();
    u.hash = await Seguranca.hash(novaSenha, u.sal);
    u.salCodigo = Seguranca.sal();
    u.hashCodigo = await Seguranca.hash(Seguranca.normalizarCodigo(novoCodigo), u.salCodigo);
    u.tentativas = 0;
    u.bloqueadoAte = 0;
    this.salvarUsuarios(lista);
    return { codigo: novoCodigo };
  },

  sair() {
    localStorage.removeItem("sessao");
    window.location.href = "index.html";
  },

  // Chame no começo das páginas internas
  exigirLogin() {
    if (!this.atual()) window.location.href = "index.html";
  }
};

/* ---------- Dados separados por usuário ---------- */
function chaveUsuario(nome) {
  const s = Sessao.atual();
  return nome + ":" + (s ? s.email : "anonimo");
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
  todos() { return Banco.ler(chaveUsuario("servicos"), []); },
  salvar(lista) { Banco.gravar(chaveUsuario("servicos"), lista); },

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
  todos() { return Banco.ler(chaveUsuario("gastos"), []); },
  salvar(lista) { Banco.gravar(chaveUsuario("gastos"), lista); },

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
  todos() { return Banco.ler(chaveUsuario("acompanhamento"), []); },
  salvar(lista) { Banco.gravar(chaveUsuario("acompanhamento"), lista); },

  adicionar(dados) {
    const lista = this.todos();
    lista.push({ id: novoId(), ...dados });
    this.salvar(lista);
  },

  remover(id) {
    this.salvar(this.todos().filter(c => c.id !== id));
  }
};

/* ---------- Menu das páginas internas ---------- */
function montarCabecalho(paginaAtiva) {
  const s = Sessao.atual();
  const alvo = document.getElementById("cabecalho");
  if (!alvo || !s) return;

  // Para adicionar uma página ao menu, acrescente uma linha aqui
  const paginas = [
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
      '<span class="logo">Moraes Services</span>' +
      '<button type="button" class="btn-menu" id="btn-menu" aria-expanded="false" aria-controls="menu-principal">☰ Menu</button>' +
      '<nav class="menu" id="menu-principal" aria-label="Menu principal">' + itens + '</nav>' +
      '<div class="usuario"><span>' + escapar(s.nome) + '</span>' +
        '<button type="button" class="btn btn-claro btn-pequeno" id="btn-sair">Sair</button></div>' +
    '</div>';

  document.getElementById("btn-sair").addEventListener("click", () => Sessao.sair());

  // Botão do menu no celular
  const btnMenu = document.getElementById("btn-menu");
  const menu = document.getElementById("menu-principal");
  btnMenu.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    btnMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
  });
}