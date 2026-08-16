import {
  type ConditionBlock,
  type FlowBlock,
  type FlowDoc,
  type Operator,
  blockTitle,
  flatBlocks,
} from "./types";

export type Answers = Record<string, unknown>;

export interface RunState {
  answers: Answers;
  tags: string[];
  classification: string | null;
  calendar: boolean | null;
  path: { blockId: string; title: string; detail?: string }[];
}

export function initialState(doc: FlowDoc): RunState {
  return { answers: {}, tags: [], classification: null, calendar: doc.settings.calendarByDefault ? true : null, path: [] };
}

function asNumber(v: unknown) {
  const n = Number(String(v ?? "").replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function evalRule(operator: Operator, actual: unknown, expected: string): boolean {
  const a = Array.isArray(actual) ? actual.join(", ") : String(actual ?? "");
  switch (operator) {
    case "eq":
      return a.trim().toLowerCase() === expected.trim().toLowerCase();
    case "neq":
      return a.trim().toLowerCase() !== expected.trim().toLowerCase();
    case "contains":
      return a.toLowerCase().includes(expected.toLowerCase());
    case "not_contains":
      return !a.toLowerCase().includes(expected.toLowerCase());
    case "gt":
      return asNumber(a) > asNumber(expected);
    case "lt":
      return asNumber(a) < asNumber(expected);
    case "gte":
      return asNumber(a) >= asNumber(expected);
    case "lte":
      return asNumber(a) <= asNumber(expected);
    case "filled":
      return a.trim().length > 0;
    case "empty":
      return a.trim().length === 0;
  }
}

export function evalCondition(block: ConditionBlock, answers: Answers): boolean {
  if (!block.rules.length) return true;
  const results = block.rules.map((r) => evalRule(r.operator, answers[r.field], r.value));
  return block.mode === "and" ? results.every(Boolean) : results.some(Boolean);
}

/** Resolve um destino (id de bloco, id de etapa, "end" ou null = próximo na ordem). */
export function resolveTarget(doc: FlowDoc, currentId: string, target?: string | null): string | null {
  const flat = flatBlocks(doc);
  if (target === "end" ) return null;
  if (target) {
    const direct = flat.find((f) => f.block.id === target);
    if (direct) return direct.block.id;
    const step = doc.steps.find((s) => s.id === target);
    if (step?.blocks[0]) return step.blocks[0].id;
    return null;
  }
  const idx = flat.findIndex((f) => f.block.id === currentId);
  if (idx === -1 || idx + 1 >= flat.length) return null;
  return flat[idx + 1]!.block.id;
}

export function firstBlockId(doc: FlowDoc): string | null {
  return flatBlocks(doc)[0]?.block.id ?? null;
}

function applyMeta(state: RunState, block: FlowBlock) {
  if (block.tag && !state.tags.includes(block.tag)) state.tags.push(block.tag);
  if (block.classification) state.classification = block.classification;
  if (block.showCalendar !== null && block.showCalendar !== undefined) state.calendar = block.showCalendar;
}

/**
 * Avança a partir de um bloco já respondido e retorna o próximo bloco interativo.
 * Blocos de condição/integração são atravessados automaticamente.
 */
export function advance(doc: FlowDoc, fromId: string, state: RunState): string | null {
  const current = flatBlocks(doc).find((f) => f.block.id === fromId)?.block;
  if (!current) return null;
  let nextId: string | null = null;

  if (current.kind === "question") {
    applyMeta(state, current);
    const answer = state.answers[current.key];
    const chosen = current.options.find(
      (o) => o.value === answer || o.label === answer || (Array.isArray(answer) && (answer as string[]).includes(o.value)),
    );
    if (chosen) {
      if (chosen.tag && !state.tags.includes(chosen.tag)) state.tags.push(chosen.tag);
      if (chosen.classification) state.classification = chosen.classification;
      nextId = resolveTarget(doc, current.id, chosen.next ?? current.next ?? null);
    } else {
      nextId = resolveTarget(doc, current.id, current.next ?? null);
    }
  } else if (current.kind === "message") {
    applyMeta(state, current);
    if (current.action === "end") return null;
    if (current.action === "calendar") state.calendar = true;
    nextId = resolveTarget(doc, current.id, current.next ?? null);
  } else if (current.kind === "calendar") {
    applyMeta(state, current);
    nextId = resolveTarget(doc, current.id, current.next ?? null);
  } else if (current.kind === "end") {
    return null;
  } else {
    nextId = resolveTarget(doc, current.id, current.next ?? null);
  }

  return nextId ? settle(doc, nextId, state) : null;
}

/** Atravessa blocos automáticos (condição/integração) até chegar num bloco visível. */
export function settle(doc: FlowDoc, blockId: string | null, state: RunState, guard = 0): string | null {
  if (!blockId || guard > 200) return null;
  const block = flatBlocks(doc).find((f) => f.block.id === blockId)?.block;
  if (!block) return null;

  if (block.kind === "condition") {
    const ok = evalCondition(block, state.answers);
    state.path.push({ blockId: block.id, title: blockTitle(block), detail: ok ? "verdadeira" : "falsa" });
    if (ok) applyMeta(state, block);
    const target = ok ? (block.thenNext ?? block.next ?? null) : (block.elseNext ?? null);
    if (!ok && !block.elseNext) return settle(doc, resolveTarget(doc, block.id, null), state, guard + 1);
    return settle(doc, resolveTarget(doc, block.id, target), state, guard + 1);
  }

  if (block.kind === "integration") {
    applyMeta(state, block);
    state.path.push({ blockId: block.id, title: blockTitle(block), detail: block.action });
    return settle(doc, resolveTarget(doc, block.id, block.next ?? null), state, guard + 1);
  }

  if (block.kind === "calendar" && state.calendar === false) {
    state.path.push({ blockId: block.id, title: "Calendário ignorado", detail: "não liberado neste caminho" });
    return settle(doc, resolveTarget(doc, block.id, block.next ?? null), state, guard + 1);
  }

  return block.id;
}

export function startFlow(doc: FlowDoc, state: RunState): string | null {
  return settle(doc, firstBlockId(doc), state);
}

export function computeScore(doc: FlowDoc, answers: Answers): number {
  let score = 0;
  for (const { block } of flatBlocks(doc)) {
    if (block.kind !== "question") continue;
    const value = answers[block.key];
    for (const opt of block.options) {
      if (value === opt.value || (Array.isArray(value) && (value as string[]).includes(opt.value))) score += opt.score ?? 0;
    }
  }
  return score;
}

/* ------------------------------- validação ------------------------------- */

export interface FlowIssue {
  level: "error" | "warning";
  blockId?: string;
  message: string;
}

export function validateFlow(doc: FlowDoc): FlowIssue[] {
  const issues: FlowIssue[] = [];
  const flat = flatBlocks(doc);
  const ids = new Set(flat.map((f) => f.block.id));
  const stepIds = new Set(doc.steps.map((s) => s.id));
  const keys = new Set(flat.filter((f) => f.block.kind === "question").map((f) => (f.block as any).key));

  if (!flat.length) issues.push({ level: "error", message: "O fluxo não possui nenhum bloco." });

  const validTarget = (t?: string | null) => !t || t === "end" || ids.has(t) || stepIds.has(t);

  for (const step of doc.steps) {
    if (!step.blocks.length) issues.push({ level: "warning", message: `Etapa "${step.name}" está vazia.` });
  }

  const reachable = new Set<string>();
  const walk = (id: string | null, depth = 0) => {
    if (!id || reachable.has(id) || depth > 300) return;
    reachable.add(id);
    const block = flat.find((f) => f.block.id === id)?.block;
    if (!block) return;
    const targets: (string | null | undefined)[] = [block.next ?? null];
    if (block.kind === "question") targets.push(...block.options.map((o) => o.next ?? null));
    if (block.kind === "condition") targets.push(block.thenNext, block.elseNext);
    for (const t of targets) {
      if (t === "end") continue;
      const resolved = resolveTarget(doc, id, t ?? null);
      walk(resolved, depth + 1);
    }
  };
  walk(flat[0]?.block.id ?? null);

  for (const { block } of flat) {
    const title = blockTitle(block);
    if (!reachable.has(block.id)) issues.push({ level: "warning", blockId: block.id, message: `Bloco isolado: "${title}" não é alcançável.` });
    if (!validTarget(block.next ?? null)) issues.push({ level: "error", blockId: block.id, message: `"${title}" aponta para um destino inexistente.` });

    if (block.kind === "question") {
      if (!block.label.trim()) issues.push({ level: "error", blockId: block.id, message: "Existe uma pergunta sem texto." });
      if (["single", "multiple", "boolean"].includes(block.type) && block.options.length < 2)
        issues.push({ level: "error", blockId: block.id, message: `"${title}" precisa de pelo menos 2 opções.` });
      const seen = new Set<string>();
      for (const o of block.options) {
        if (seen.has(o.value.toLowerCase())) issues.push({ level: "error", blockId: block.id, message: `"${title}" possui respostas duplicadas.` });
        seen.add(o.value.toLowerCase());
        if (!validTarget(o.next ?? null))
          issues.push({ level: "error", blockId: block.id, message: `A resposta "${o.label}" aponta para um destino inexistente.` });
      }
    }

    if (block.kind === "condition") {
      if (!block.rules.length) issues.push({ level: "error", blockId: block.id, message: `Condição "${title}" não possui regras.` });
      for (const rule of block.rules) {
        if (!rule.field) issues.push({ level: "error", blockId: block.id, message: `Condição "${title}" possui regra sem campo.` });
        else if (!keys.has(rule.field)) issues.push({ level: "warning", blockId: block.id, message: `Condição "${title}" usa a variável inexistente {{${rule.field}}}.` });
      }
      if (!validTarget(block.thenNext) || !validTarget(block.elseNext))
        issues.push({ level: "error", blockId: block.id, message: `Condição "${title}" aponta para um destino inexistente.` });
    }

    if (block.kind === "message" && !block.text.trim() && !block.title.trim())
      issues.push({ level: "error", blockId: block.id, message: "Existe uma mensagem sem conteúdo." });
  }

  const hasEnd = flat.some((f) => f.block.kind === "end") || flat.some((f) => f.block.kind === "message" && (f.block as any).action === "end");
  if (!hasEnd) issues.push({ level: "warning", message: "O fluxo não possui um bloco de finalização." });

  const calendarBlocks = flat.filter((f) => f.block.kind === "calendar");
  if (calendarBlocks.length && !calendarBlocks.some((c) => reachable.has(c.block.id)))
    issues.push({ level: "warning", message: "O calendário existe no fluxo mas não é alcançável." });

  return issues;
}
