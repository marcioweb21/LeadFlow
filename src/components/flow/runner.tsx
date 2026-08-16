import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { blockTitle, flatBlocks, type FlowBlock, type FlowDoc } from "@/lib/flow/types";
import { advance, computeScore, initialState, startFlow, type RunState } from "@/lib/flow/engine";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export interface FlowResult {
  answers: Record<string, unknown>;
  tags: string[];
  classification: string | null;
  calendar: boolean;
  score: number;
  path: RunState["path"];
  finalMessage: { title: string; text: string } | null;
}

/** Interpola {{variavel}} com as respostas já coletadas. */
function interpolate(text: string, answers: Record<string, unknown>) {
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
    const v = answers[key];
    return v === undefined || v === null ? "" : Array.isArray(v) ? v.join(", ") : String(v);
  });
}

interface Props {
  doc: FlowDoc;
  onComplete?: (result: FlowResult) => void;
  onStepChange?: (block: FlowBlock) => void;
  debug?: boolean;
  calendarSlot?: (result: FlowResult) => React.ReactNode;
  busy?: boolean;
}

export function FlowRunner({ doc, onComplete, onStepChange, debug, calendarSlot, busy }: Props) {
  const [state, setState] = useState<RunState>(() => initialState(doc));
  const [currentId, setCurrentId] = useState<string | null>(() => startFlow(doc, initialState(doc)));
  const [history, setHistory] = useState<string[]>([]);
  const [result, setResult] = useState<FlowResult | null>(null);
  const [value, setValue] = useState<unknown>("");

  const flat = useMemo(() => flatBlocks(doc), [doc]);
  const current = flat.find((f) => f.block.id === currentId)?.block ?? null;
  const total = flat.filter((f) => f.block.kind === "question").length || 1;
  const answered = Object.keys(state.answers).length;
  const design = doc.design;

  const finish = (s: RunState, endBlock?: FlowBlock) => {
    const final: FlowResult = {
      answers: s.answers,
      tags: s.tags,
      classification: s.classification,
      calendar: s.calendar === true,
      score: computeScore(doc, s.answers),
      path: s.path,
      finalMessage:
        endBlock && endBlock.kind === "end"
          ? { title: endBlock.title, text: endBlock.text ?? "" }
          : { title: doc.settings.finalTitle, text: doc.settings.finalText },
    };
    setResult(final);
    onComplete?.(final);
  };

  const go = (answer?: unknown) => {
    if (!current) return;
    const next: RunState = JSON.parse(JSON.stringify(state));
    if (current.kind === "question") {
      const val = answer ?? value;
      if (current.required && (val === "" || val === undefined || (Array.isArray(val) && !val.length))) return;
      next.answers[current.key] = val;
      next.path.push({ blockId: current.id, title: blockTitle(current), detail: Array.isArray(val) ? val.join(", ") : String(val ?? "") });
    } else {
      next.path.push({ blockId: current.id, title: blockTitle(current) });
      if (current.kind === "message" && current.action === "calendar") next.calendar = true;
    }

    const nextId = advance(doc, current.id, next);
    setState(next);
    setHistory((h) => [...h, current.id]);
    setValue("");
    if (!nextId) {
      const endBlock = current.kind === "end" ? current : undefined;
      setCurrentId(null);
      finish(next, endBlock);
      return;
    }
    setCurrentId(nextId);
    const b = flat.find((f) => f.block.id === nextId)?.block;
    if (b) onStepChange?.(b);
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setCurrentId(prev);
    setResult(null);
  };

  const shell = (children: React.ReactNode) => (
    <div
      className="flex min-h-full w-full items-center justify-center px-4 py-10"
      style={{ background: design.background, color: design.text, fontFamily: design.fontFamily }}
    >
      <div className="w-full max-w-2xl">
        {design.showProgress && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-black/10">
            <div className="h-full transition-all" style={{ width: `${Math.min(100, (answered / total) * 100)}%`, background: design.primary }} />
          </div>
        )}
        <div
          className="mt-3 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_40px_rgba(0,0,0,0.06)]"
          style={{ background: design.surface, borderRadius: design.radius, padding: design.spacing * 1.6 }}
        >
          {design.showLogo && design.logoUrl && <img src={design.logoUrl} alt="" className="mb-6 h-8" />}
          {children}
        </div>
        {debug && <DebugPanel state={state} result={result} current={current} />}
      </div>
    </div>
  );

  if (result) {
    if (result.calendar && calendarSlot) return shell(calendarSlot(result));
    return shell(
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{interpolate(result.finalMessage?.title ?? "Obrigado!", result.answers)}</h1>
        {result.finalMessage?.text && <p className="mt-3 whitespace-pre-line text-sm opacity-70">{interpolate(result.finalMessage.text, result.answers)}</p>}
        {result.calendar && !calendarSlot && <p className="mt-4 text-sm font-medium" style={{ color: design.primary }}>Calendário será exibido para este lead.</p>}
      </div>,
    );
  }

  if (!current) return shell(<p className="text-sm opacity-70">Este fluxo ainda não possui blocos.</p>);

  const button = (label: string, onClick: () => void, disabled?: boolean) => (
    <button
      onClick={onClick}
      disabled={disabled || busy}
      className="rounded-full px-8 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
      style={{ background: design.primary }}
    >
      {busy ? "Enviando…" : label}
    </button>
  );

  return shell(
    <>
      {current.kind === "question" && (
        <>
          <h1 className="text-2xl font-normal leading-snug tracking-tight">
            {interpolate(current.label, state.answers)}
            {current.required && <span className="text-red-500">*</span>}
          </h1>
          {current.description && <p className="mt-3 whitespace-pre-line text-sm opacity-70">{interpolate(current.description, state.answers)}</p>}

          {(current.type === "single" || current.type === "boolean") && (
            <div className="mt-7 space-y-2.5">
              {current.options.map((o, i) => (
                <button
                  key={o.id}
                  onClick={() => go(o.value)}
                  className="flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition hover:opacity-80"
                  style={{ borderColor: `${design.primary}44` }}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded border text-[11px] font-semibold" style={{ borderColor: design.primary, color: design.primary }}>
                    {LETTERS[i] ?? i + 1}
                  </span>
                  {o.label}
                </button>
              ))}
            </div>
          )}

          {current.type === "multiple" && (
            <div className="mt-7 space-y-2.5">
              {current.options.map((o, i) => {
                const arr = Array.isArray(value) ? (value as string[]) : [];
                const on = arr.includes(o.value);
                return (
                  <button
                    key={o.id}
                    onClick={() => setValue(on ? arr.filter((v) => v !== o.value) : [...arr, o.value])}
                    className={cn("flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition")}
                    style={{ borderColor: on ? design.primary : `${design.primary}33`, background: on ? `${design.primary}14` : "transparent" }}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded border text-[11px] font-semibold" style={{ borderColor: design.primary, color: design.primary }}>
                      {LETTERS[i] ?? i + 1}
                    </span>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}

          {["text", "email", "number", "whatsapp", "instagram", "date"].includes(current.type) && (
            <input
              autoFocus
              type={current.type === "number" ? "number" : current.type === "email" ? "email" : current.type === "date" ? "date" : "text"}
              placeholder={current.placeholder ?? ""}
              value={(value as string) ?? ""}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && go()}
              className="mt-8 w-full border-0 border-b bg-transparent pb-2 text-lg outline-none"
              style={{ borderColor: `${design.primary}66` }}
            />
          )}

          {current.type === "textarea" && (
            <Textarea rows={4} className="mt-8" value={(value as string) ?? ""} onChange={(e) => setValue(e.target.value)} placeholder={current.placeholder ?? ""} />
          )}

          {current.type === "slider" && (
            <div className="mt-8">
              <input
                type="range"
                className="w-full"
                min={current.min ?? 0}
                max={current.max ?? 10}
                step={current.step ?? 1}
                value={Number(value) || current.min || 0}
                onChange={(e) => setValue(Number(e.target.value))}
              />
              <p className="mt-2 text-sm font-semibold">{Number(value) || current.min || 0}</p>
            </div>
          )}
        </>
      )}

      {current.kind === "message" && (
        <div>
          {current.imageUrl && <img src={current.imageUrl} alt="" className="mb-5 max-h-48 rounded-xl object-cover" />}
          <h1 className="text-2xl font-semibold">{interpolate(current.title, state.answers)}</h1>
          <p className="mt-3 whitespace-pre-line text-sm opacity-75">{interpolate(current.text, state.answers)}</p>
        </div>
      )}

      {current.kind === "calendar" && (
        <div>
          <h1 className="text-2xl font-semibold">{current.title}</h1>
          <p className="mt-2 text-sm opacity-70">O calendário de agendamento será exibido aqui.</p>
        </div>
      )}

      {current.kind === "end" && (
        <div className="text-center">
          <h1 className="text-2xl font-semibold">{interpolate(current.title, state.answers)}</h1>
          {current.text && <p className="mt-3 whitespace-pre-line text-sm opacity-70">{interpolate(current.text, state.answers)}</p>}
        </div>
      )}

      {!(current.kind === "question" && (current.type === "single" || current.type === "boolean")) && (
        <div className="mt-9 flex items-center gap-3">
          {button(
            current.kind === "message" ? (current.buttonLabel || "Continuar") : current.kind === "end" ? "Finalizar" : "Continuar",
            () => go(),
            current.kind === "question" && current.required && (value === "" || value === undefined || (Array.isArray(value) && !value.length)),
          )}
          {design.showBack && history.length > 0 && (
            <button onClick={back} className="text-sm opacity-60 hover:opacity-100">
              Voltar
            </button>
          )}
        </div>
      )}
    </>,
  );
}

function DebugPanel({ state, result, current }: { state: RunState; result: FlowResult | null; current: FlowBlock | null }) {
  return (
    <div className="mt-4 rounded-xl border bg-white/90 p-3 text-xs text-slate-700">
      <p className="mb-2 font-semibold uppercase tracking-wide text-slate-500">Caminho percorrido</p>
      <ol className="space-y-1">
        {state.path.map((p, i) => (
          <li key={i}>
            {i + 1}. {p.title}
            {p.detail ? ` → ${p.detail}` : ""}
          </li>
        ))}
        {!state.path.length && <li className="opacity-60">Nenhum passo ainda.</li>}
      </ol>
      <div className="mt-2 grid gap-1 border-t pt-2">
        <span>Classificação: <b>{state.classification ?? "—"}</b></span>
        <span>Tags: <b>{state.tags.join(", ") || "—"}</b></span>
        <span>Calendário: <b>{state.calendar === true ? "liberado" : state.calendar === false ? "bloqueado" : "herdar"}</b></span>
        <span>Próximo bloco: <b>{result ? "fim do fluxo" : current ? blockTitle(current) : "—"}</b></span>
      </div>
    </div>
  );
}
