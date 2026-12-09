// Liga as regras de quadro.js à página: desenha as colunas, trata eventos e salva no localStorage.
import * as Q from "./quadro.js";

const CHAVE = "quadro-tarefas:v1";
const CHAVE_TEMA = "quadro-tarefas:tema";
const $ = (seletor) => document.querySelector(seletor);

let estado = carregar();
const historico = []; // pilha para o "desfazer"
const filtros = { texto: "", prioridade: "", etiqueta: "" };
let idEmEdicao = null;

function carregar() {
  try {
    const salvo = localStorage.getItem(CHAVE);
    return salvo ? Q.importar(salvo) : Q.estadoInicial();
  } catch {
    return Q.estadoInicial();
  }
}

/** Aplica uma mudança: guarda o estado anterior para desfazer, salva e redesenha. */
function aplicar(mudanca) {
  try {
    const novo = mudanca(estado);
    if (novo === estado) return;
    historico.push(estado);
    if (historico.length > 50) historico.shift();
    estado = novo;
    localStorage.setItem(CHAVE, Q.exportar(estado));
    avisar("");
    desenhar();
  } catch (erro) {
    avisar(erro.message);
  }
}

function desfazer() {
  if (!historico.length) return;
  estado = historico.pop();
  localStorage.setItem(CHAVE, Q.exportar(estado));
  desenhar();
}

function avisar(mensagem) {
  const aviso = $("#aviso");
  aviso.textContent = mensagem;
  aviso.hidden = !mensagem;
}

function formatarPrazo(prazo) {
  const [ano, mes, dia] = prazo.split("-");
  return `${dia}/${mes}/${ano}`;
}

function cartao(tarefa) {
  const el = document.createElement("article");
  el.className = `cartao prioridade-${tarefa.prioridade}`;
  if (Q.atrasada(tarefa)) el.classList.add("atrasada");
  el.draggable = true;
  el.tabIndex = 0;
  el.dataset.id = tarefa.id;

  const titulo = document.createElement("h3");
  titulo.textContent = tarefa.titulo;
  el.append(titulo);

  if (tarefa.descricao) {
    const p = document.createElement("p");
    p.textContent = tarefa.descricao;
    el.append(p);
  }

  const rodape = document.createElement("footer");
  if (tarefa.prazo) {
    const prazo = document.createElement("time");
    prazo.dateTime = tarefa.prazo;
    prazo.textContent = (Q.atrasada(tarefa) ? "Atrasada · " : "") + formatarPrazo(tarefa.prazo);
    rodape.append(prazo);
  }
  for (const etiqueta of tarefa.etiquetas) {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "etiqueta";
    tag.textContent = `#${etiqueta}`;
    tag.addEventListener("click", (e) => {
      e.stopPropagation();
      filtros.etiqueta = etiqueta;
      $("#filtro-etiqueta").value = etiqueta;
      desenhar();
    });
    rodape.append(tag);
  }
  el.append(rodape);

  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", String(tarefa.id));
    el.classList.add("arrastando");
  });
  el.addEventListener("dragend", () => el.classList.remove("arrastando"));
  el.addEventListener("dblclick", () => abrirEditor(tarefa.id));
  // Acessibilidade: Enter edita; setas esquerda/direita mudam de coluna.
  el.addEventListener("keydown", (e) => {
    const i = Q.COLUNAS.indexOf(tarefa.coluna);
    if (e.key === "Enter") abrirEditor(tarefa.id);
    if (e.key === "ArrowRight" && i < Q.COLUNAS.length - 1) aplicar((s) => Q.mover(s, tarefa.id, Q.COLUNAS[i + 1]));
    if (e.key === "ArrowLeft" && i > 0) aplicar((s) => Q.mover(s, tarefa.id, Q.COLUNAS[i - 1]));
  });
  return el;
}

function desenhar() {
  const visiveis = Q.ordenar(Q.filtrar(estado.tarefas, filtros));
  const quadro = $("#quadro");
  quadro.replaceChildren();

  for (const coluna of Q.COLUNAS) {
    const tarefas = visiveis.filter((t) => t.coluna === coluna);
    const secao = document.createElement("section");
    secao.className = "coluna";
    secao.dataset.coluna = coluna;

    const cabecalho = document.createElement("h2");
    const limite = coluna === "fazendo" ? ` / ${Q.LIMITE_FAZENDO}` : "";
    cabecalho.textContent = `${Q.NOMES_COLUNAS[coluna]} (${tarefas.length}${limite})`;
    secao.append(cabecalho);

    if (!tarefas.length) {
      const vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.textContent = "Arraste tarefas para cá";
      secao.append(vazio);
    }
    tarefas.forEach((t) => secao.append(cartao(t)));

    secao.addEventListener("dragover", (e) => {
      e.preventDefault();
      secao.classList.add("alvo");
    });
    secao.addEventListener("dragleave", () => secao.classList.remove("alvo"));
    secao.addEventListener("drop", (e) => {
      e.preventDefault();
      secao.classList.remove("alvo");
      const id = Number(e.dataTransfer.getData("text/plain"));
      aplicar((s) => Q.mover(s, id, coluna));
    });
    quadro.append(secao);
  }

  const stats = Q.estatisticas(estado);
  $("#resumo").textContent =
    `${stats.total} tarefa(s) · ${stats.percentualConcluido}% concluído` +
    (stats.atrasadas ? ` · ${stats.atrasadas} atrasada(s)` : "");

  const seletor = $("#filtro-etiqueta");
  const etiquetas = Q.todasEtiquetas(estado);
  if (filtros.etiqueta && !etiquetas.includes(filtros.etiqueta)) filtros.etiqueta = "";
  seletor.replaceChildren(new Option("Todas as etiquetas", ""), ...etiquetas.map((e) => new Option(`#${e}`, e)));
  seletor.value = filtros.etiqueta;

  $("#desfazer").disabled = historico.length === 0;
}

function abrirEditor(id) {
  const tarefa = estado.tarefas.find((t) => t.id === id);
  if (!tarefa) return;
  idEmEdicao = id;
  const form = $("#form-editor");
  form.titulo.value = tarefa.titulo;
  form.descricao.value = tarefa.descricao;
  form.prioridade.value = tarefa.prioridade;
  form.prazo.value = tarefa.prazo ?? "";
  form.etiquetas.value = tarefa.etiquetas.join(", ");
  $("#editor").returnValue = ""; // Esc não pode repetir a ação da última vez
  $("#editor").showModal();
}

function iniciar() {
  const tema = localStorage.getItem(CHAVE_TEMA);
  if (tema) document.documentElement.dataset.tema = tema;

  $("#nova").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    aplicar((s) =>
      Q.adicionar(s, {
        titulo: form.titulo.value,
        prioridade: form.prioridade.value,
        prazo: form.prazo.value || null,
        etiquetas: form.etiquetas.value,
      })
    );
    if ($("#aviso").hidden) form.reset();
    form.titulo.focus();
  });

  $("#editor").addEventListener("close", () => {
    const acao = $("#editor").returnValue;
    const form = $("#form-editor");
    if (acao === "salvar") {
      aplicar((s) =>
        Q.editar(s, idEmEdicao, {
          titulo: form.titulo.value,
          descricao: form.descricao.value,
          prioridade: form.prioridade.value,
          prazo: form.prazo.value || null,
          etiquetas: form.etiquetas.value,
        })
      );
    } else if (acao === "excluir" && confirm("Excluir esta tarefa?")) {
      aplicar((s) => Q.remover(s, idEmEdicao));
    }
    idEmEdicao = null;
  });

  $("#busca").addEventListener("input", (e) => {
    filtros.texto = e.target.value;
    desenhar();
  });
  $("#filtro-prioridade").addEventListener("change", (e) => {
    filtros.prioridade = e.target.value;
    desenhar();
  });
  $("#filtro-etiqueta").addEventListener("change", (e) => {
    filtros.etiqueta = e.target.value;
    desenhar();
  });

  $("#desfazer").addEventListener("click", desfazer);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.target.closest("input, textarea")) {
      e.preventDefault();
      desfazer();
    }
  });

  $("#exportar").addEventListener("click", () => {
    const blob = new Blob([Q.exportar(estado)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `quadro-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });

  $("#importar").addEventListener("change", async (e) => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    const texto = await arquivo.text();
    aplicar(() => Q.importar(texto));
    e.target.value = "";
  });

  $("#tema").addEventListener("click", () => {
    const atual = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
    document.documentElement.dataset.tema = atual;
    localStorage.setItem(CHAVE_TEMA, atual);
  });

  desenhar();
}

iniciar();
