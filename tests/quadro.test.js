import { test } from "node:test";
import assert from "node:assert/strict";
import * as Q from "../src/quadro.js";

const HOJE = new Date("2026-12-09T12:00:00Z");

function com(...titulos) {
  return titulos.reduce((s, titulo) => Q.adicionar(s, { titulo }, HOJE), Q.estadoInicial());
}

test("adicionar cria a tarefa em 'A fazer' com id sequencial e etiquetas limpas", () => {
  let s = Q.estadoInicial();
  s = Q.adicionar(s, { titulo: "  Estudar Java  ", etiquetas: "UFC, prova, ufc," }, HOJE);
  s = Q.adicionar(s, { titulo: "Lavar louça" }, HOJE);
  assert.equal(s.tarefas.length, 2);
  assert.deepEqual(s.tarefas.map((t) => t.id), [1, 2]);
  assert.equal(s.tarefas[0].titulo, "Estudar Java");
  assert.equal(s.tarefas[0].coluna, "a_fazer");
  assert.deepEqual(s.tarefas[0].etiquetas, ["prova", "ufc"]);
});

test("adicionar não altera o estado anterior", () => {
  const antes = Q.estadoInicial();
  Q.adicionar(antes, { titulo: "x" }, HOJE);
  assert.equal(antes.tarefas.length, 0);
});

test("adicionar valida título, prioridade e prazo", () => {
  const s = Q.estadoInicial();
  assert.throws(() => Q.adicionar(s, { titulo: "   " }), /título/);
  assert.throws(() => Q.adicionar(s, { titulo: "x", prioridade: "urgente" }), /Prioridade/);
  assert.throws(() => Q.adicionar(s, { titulo: "x", prazo: "09/12/2026" }), /Prazo/);
});

test("mover registra a conclusão e respeita o limite de 'Fazendo'", () => {
  let s = com("a", "b", "c", "d");
  s = Q.mover(s, 1, "fazendo", HOJE);
  s = Q.mover(s, 2, "fazendo", HOJE);
  s = Q.mover(s, 3, "fazendo", HOJE);
  assert.throws(() => Q.mover(s, 4, "fazendo", HOJE), /Termine uma/);

  s = Q.mover(s, 1, "feito", HOJE);
  assert.equal(s.tarefas[0].concluidaEm, HOJE.toISOString());
  s = Q.mover(s, 4, "fazendo", HOJE); // agora cabe
  s = Q.mover(s, 1, "a_fazer", HOJE);
  assert.equal(s.tarefas[0].concluidaEm, null);
});

test("mover para a mesma coluna devolve o mesmo estado (nada para desfazer)", () => {
  const s = com("a");
  assert.equal(Q.mover(s, 1, "a_fazer"), s);
});

test("ordenar põe alta prioridade primeiro e depois o prazo mais próximo", () => {
  let s = Q.estadoInicial();
  s = Q.adicionar(s, { titulo: "baixa", prioridade: "baixa" }, HOJE);
  s = Q.adicionar(s, { titulo: "alta sem prazo", prioridade: "alta" }, HOJE);
  s = Q.adicionar(s, { titulo: "alta amanhã", prioridade: "alta", prazo: "2026-12-10" }, HOJE);
  const ordem = Q.ordenar(s.tarefas).map((t) => t.titulo);
  assert.deepEqual(ordem, ["alta amanhã", "alta sem prazo", "baixa"]);
});

test("filtrar busca sem acento e combina com prioridade e etiqueta", () => {
  let s = Q.estadoInicial();
  s = Q.adicionar(s, { titulo: "Revisar relatório", prioridade: "alta", etiquetas: "trabalho" }, HOJE);
  s = Q.adicionar(s, { titulo: "Relatorio da disciplina", etiquetas: "ufc" }, HOJE);
  assert.equal(Q.filtrar(s.tarefas, { texto: "RELATORIO" }).length, 2);
  assert.equal(Q.filtrar(s.tarefas, { texto: "relatorio", prioridade: "alta" }).length, 1);
  assert.equal(Q.filtrar(s.tarefas, { etiqueta: "ufc" })[0].id, 2);
});

test("estatísticas contam atrasadas só fora de 'Feito'", () => {
  let s = Q.estadoInicial();
  s = Q.adicionar(s, { titulo: "atrasada", prazo: "2026-12-01" }, HOJE);
  s = Q.adicionar(s, { titulo: "feita atrasada", prazo: "2026-12-01" }, HOJE);
  s = Q.adicionar(s, { titulo: "no prazo", prazo: "2026-12-20" }, HOJE);
  s = Q.mover(s, 2, "feito", HOJE);
  const e = Q.estatisticas(s, HOJE);
  assert.equal(e.total, 3);
  assert.equal(e.atrasadas, 1);
  assert.equal(e.percentualConcluido, 33);
  assert.deepEqual(e.porColuna, { a_fazer: 2, fazendo: 0, feito: 1 });
});

test("exportar e importar preservam as tarefas", () => {
  let s = com("a", "b");
  s = Q.editar(s, 2, { descricao: "detalhe", etiquetas: ["x"] });
  s = Q.mover(s, 2, "feito", HOJE);
  const volta = Q.importar(Q.exportar(s));
  assert.deepEqual(volta.tarefas, s.tarefas);
  assert.equal(volta.proximoId, 3);
});

test("importar recusa arquivos inválidos", () => {
  assert.throws(() => Q.importar("isto não é json"), /JSON/);
  assert.throws(() => Q.importar('{"outra":1}'), /lista de tarefas/);
});

test("remover tira só a tarefa indicada", () => {
  const s = Q.remover(com("a", "b", "c"), 2);
  assert.deepEqual(s.tarefas.map((t) => t.titulo), ["a", "c"]);
});
