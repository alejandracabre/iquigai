import "./test-db-env";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DndContext } from "@dnd-kit/core";
import { Column } from "./Column";

function header(props: Partial<Parameters<typeof Column>[0]>) {
  return renderToStaticMarkup(
    h(DndContext, null, h(Column, { stage: "Applied", count: 3, children: null, ...props } as Parameters<typeof Column>[0])),
  );
}

test("a column header shows its sort as a short label and a menu button", () => {
  const html = header({ sort: "match", onSort: () => {} });
  assert.match(html, />Sorted by Match</);
  assert.match(html, /aria-label="Sort Applied: Match, highest first"/);
  assert.match(html, /aria-haspopup="menu"/);
});

test("a collapsed column has no sort menu", () => {
  const html = header({ sort: "match", onSort: () => {}, collapsed: true });
  assert.doesNotMatch(html, /Sorted by/);
});

test("the board top control sets every column and offers Reset to defaults", () => {
  const board = readFileSync(new URL("./Board.tsx", import.meta.url), "utf8");
  assert.match(board, /Sort all columns by/);
  assert.match(board, /Reset to defaults/);
  assert.doesNotMatch(board, /Sort cards by/);
  // Drag and drop moves a card; it never writes a sort choice.
  const onDragEnd = board.slice(board.indexOf("function onDragEnd"), board.indexOf("async function confirmMove"));
  assert.doesNotMatch(onDragEnd, /changeSorts|saveBoardSort|setSortPrefs/);
});
