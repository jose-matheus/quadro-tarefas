# Quadro de Tarefas

Quadro estilo **Kanban** feito em HTML, CSS e JavaScript puro (sem framework e sem dependências).
Funciona no navegador e guarda os dados no próprio aparelho.

**Acesse:** https://jose-matheus.github.io/quadro-tarefas/

## Funcionalidades

- Três colunas: A fazer, Fazendo e Feito. Os cartões mudam de coluna arrastando ou pelo teclado (setas ← →).
- Limite de 3 tarefas em "Fazendo" (limite de WIP, como no Kanban).
- Prioridade (cor do cartão), prazo com destaque para tarefas atrasadas e etiquetas clicáveis.
- Ordenação automática: prioridade alta primeiro, depois o prazo mais próximo.
- Busca por texto (sem diferenciar acentos) e filtros por prioridade e etiqueta.
- Edição em janela (`<dialog>`), exclusão com confirmação e **desfazer** (Ctrl+Z).
- Exportar e importar backup em JSON, com validação do arquivo.
- Tema claro e escuro; layout responsivo para celular.

## Como funciona

```
src/quadro.js   regras (estado imutável, sem DOM) ← testado com node --test
src/app.js      liga as regras à página: desenha, trata eventos, salva no localStorage
index.html      estrutura e formulários
styles.css      visual, temas e responsividade
```

Toda mudança passa por `aplicar()`, que guarda o estado anterior numa pilha (para o desfazer),
salva no `localStorage` e redesenha o quadro. Como as funções de `quadro.js` não mexem no
estado recebido, desfazer é só voltar para o estado anterior.

## Como rodar

A página usa módulos ES, então precisa de um servidor local (abrir o arquivo direto não funciona):

```bash
npx serve .          # ou: python -m http.server 8000
```

## Testes

Requisito: Node.js 20 ou mais novo.

```bash
npm test
```

11 testes cobrindo criação, validação, movimentação com limite de WIP, ordenação, filtros,
estatísticas e exportação/importação.
