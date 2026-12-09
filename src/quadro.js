// Regras do quadro de tarefas, sem nada de DOM: dá para testar com `node --test`.
// Toda função devolve um estado novo em vez de alterar o anterior (estado imutável),
// o que simplifica o "desfazer" e o salvamento no localStorage.

export const COLUNAS = ["a_fazer", "fazendo", "feito"];
export const NOMES_COLUNAS = { a_fazer: "A fazer", fazendo: "Fazendo", feito: "Feito" };
export const PRIORIDADES = ["baixa", "media", "alta"];
export const LIMITE_FAZENDO = 3; // limite de trabalho em andamento (WIP)

export function estadoInicial() {
  return { versao: 1, proximoId: 1, tarefas: [] };
}

function validarTitulo(titulo) {
  const limpo = String(titulo ?? "").trim();
  if (!limpo) throw new Error("A tarefa precisa de um título.");
  if (limpo.length > 120) throw new Error("O título pode ter até 120 caracteres.");
  return limpo;
}

function validarPrazo(prazo) {
  if (!prazo) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(prazo) || Number.isNaN(Date.parse(prazo))) {
    throw new Error("Prazo inválido; use o formato AAAA-MM-DD.");
  }
  return prazo;
}

function normalizarEtiquetas(etiquetas) {
  const lista = Array.isArray(etiquetas) ? etiquetas : String(etiquetas ?? "").split(",");
  return [...new Set(lista.map((e) => e.trim().toLowerCase()).filter(Boolean))].sort();
}

export function adicionar(estado, { titulo, descricao = "", prioridade = "media", prazo = null, etiquetas = [] }, agora = new Date()) {
  if (!PRIORIDADES.includes(prioridade)) throw new Error(`Prioridade inválida: ${prioridade}`);
  const tarefa = {
    id: estado.proximoId,
    titulo: validarTitulo(titulo),
    descricao: String(descricao).trim(),
    prioridade,
    prazo: validarPrazo(prazo),
    etiquetas: normalizarEtiquetas(etiquetas),
    coluna: "a_fazer",
    criadaEm: agora.toISOString(),
    concluidaEm: null,
  };
  return { ...estado, proximoId: estado.proximoId + 1, tarefas: [...estado.tarefas, tarefa] };
}

export function editar(estado, id, mudancas) {
  return {
    ...estado,
    tarefas: estado.tarefas.map((t) => {
      if (t.id !== id) return t;
      const nova = { ...t };
      if ("titulo" in mudancas) nova.titulo = validarTitulo(mudancas.titulo);
      if ("descricao" in mudancas) nova.descricao = String(mudancas.descricao).trim();
      if ("prioridade" in mudancas) {
        if (!PRIORIDADES.includes(mudancas.prioridade)) throw new Error("Prioridade inválida.");
        nova.prioridade = mudancas.prioridade;
      }
      if ("prazo" in mudancas) nova.prazo = validarPrazo(mudancas.prazo);
      if ("etiquetas" in mudancas) nova.etiquetas = normalizarEtiquetas(mudancas.etiquetas);
      return nova;
    }),
  };
}

export function remover(estado, id) {
  return { ...estado, tarefas: estado.tarefas.filter((t) => t.id !== id) };
}

/**
 * Move a tarefa para outra coluna. A coluna "fazendo" tem limite de WIP:
 * passar do limite lança erro, para obrigar a terminar algo antes de começar outra coisa.
 */
export function mover(estado, id, coluna, agora = new Date()) {
  if (!COLUNAS.includes(coluna)) throw new Error(`Coluna inválida: ${coluna}`);
  const tarefa = estado.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error(`Tarefa ${id} não encontrada.`);
  if (tarefa.coluna === coluna) return estado;
  const emAndamento = estado.tarefas.filter((t) => t.coluna === "fazendo").length;
  if (coluna === "fazendo" && emAndamento >= LIMITE_FAZENDO) {
    throw new Error(`Já há ${LIMITE_FAZENDO} tarefas em "Fazendo". Termine uma antes de começar outra.`);
  }
  return {
    ...estado,
    tarefas: estado.tarefas.map((t) =>
      t.id === id ? { ...t, coluna, concluidaEm: coluna === "feito" ? agora.toISOString() : null } : t
    ),
  };
}

const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };

/** Ordena por prioridade, depois por prazo (sem prazo vai para o fim), depois por id. */
export function ordenar(tarefas) {
  return [...tarefas].sort(
    (a, b) =>
      PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade] ||
      (a.prazo ?? "9999-99-99").localeCompare(b.prazo ?? "9999-99-99") ||
      a.id - b.id
  );
}

function semAcento(texto) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Filtra por texto (título, descrição e etiquetas), prioridade e etiqueta. */
export function filtrar(tarefas, { texto = "", prioridade = "", etiqueta = "" } = {}) {
  const procurado = semAcento(texto.trim());
  return tarefas.filter(
    (t) =>
      (!procurado || semAcento([t.titulo, t.descricao, ...t.etiquetas].join(" ")).includes(procurado)) &&
      (!prioridade || t.prioridade === prioridade) &&
      (!etiqueta || t.etiquetas.includes(etiqueta))
  );
}

export function atrasada(tarefa, hoje = new Date()) {
  if (!tarefa.prazo || tarefa.coluna === "feito") return false;
  return tarefa.prazo < hoje.toISOString().slice(0, 10);
}

export function estatisticas(estado, hoje = new Date()) {
  const porColuna = Object.fromEntries(COLUNAS.map((c) => [c, 0]));
  estado.tarefas.forEach((t) => porColuna[t.coluna]++);
  const total = estado.tarefas.length;
  return {
    total,
    porColuna,
    atrasadas: estado.tarefas.filter((t) => atrasada(t, hoje)).length,
    percentualConcluido: total ? Math.round((porColuna.feito / total) * 100) : 0,
  };
}

export function todasEtiquetas(estado) {
  return [...new Set(estado.tarefas.flatMap((t) => t.etiquetas))].sort();
}

/** Lê um backup em JSON, conferindo o formato antes de aceitar. */
export function importar(json) {
  let dados;
  try {
    dados = JSON.parse(json);
  } catch {
    throw new Error("O arquivo não é um JSON válido.");
  }
  if (!dados || !Array.isArray(dados.tarefas)) throw new Error("O arquivo não tem a lista de tarefas.");
  let estado = estadoInicial();
  for (const t of dados.tarefas) {
    estado = adicionar(estado, t, t.criadaEm ? new Date(t.criadaEm) : new Date());
    const nova = estado.tarefas.at(-1);
    if (COLUNAS.includes(t.coluna)) nova.coluna = t.coluna;
    nova.concluidaEm = t.coluna === "feito" ? t.concluidaEm ?? null : null;
  }
  return estado;
}

export function exportar(estado) {
  return JSON.stringify(estado, null, 2);
}
