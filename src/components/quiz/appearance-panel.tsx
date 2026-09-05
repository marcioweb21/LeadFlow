import { useRef, useState } from "react";
import { ImageUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ACCENT_PRESETS, GLOW_PRESETS, quizTokens, type QuizTheme } from "@/lib/quiz-theme";
import { QuizCanvas, QuizRequiredMark, QuizStepBadge, QuizSubmitRow } from "@/components/quiz/quiz-canvas";

/** Reduz a imagem no navegador e devolve um data URL leve para salvar no formulário. */
async function shrinkImage(file: File, maxWidth: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Selecione um arquivo de imagem.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 5MB).");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Imagem inválida."));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxWidth / (img.width || maxWidth));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Navegador não suporta o redimensionamento.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
            value === o.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ImagePicker({
  value,
  onChange,
  maxWidth,
  hint,
}: {
  value: string;
  onChange: (value: string) => void;
  maxWidth: number;
  hint: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await shrinkImage(file, maxWidth));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao carregar a imagem.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <ImageUp className="mr-1.5 h-3.5 w-3.5" />}
          Enviar imagem
        </Button>
        {value && (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remover
          </Button>
        )}
      </div>
      <Input
        placeholder="ou cole um endereço https://…"
        value={value.startsWith("data:") ? "" : value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

export type AppearancePanelProps = {
  theme: QuizTheme;
  onChange: (patch: Partial<QuizTheme>) => void;
  /** Textos reais do formulário para o preview ficar fiel. */
  sampleQuestion?: string | undefined;
  sampleTotal?: number;
};

/** Configurações visuais do formulário + preview ao vivo. */
export function QuizAppearancePanel({ theme, onChange, sampleQuestion, sampleTotal = 8 }: AppearancePanelProps) {
  const t = quizTokens(theme);
  const question = sampleQuestion?.trim() || "Digite seu primeiro nome";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="card-soft space-y-5 p-4">
        <h2 className="text-sm font-semibold">Aparência do formulário</h2>

        <Row label="Tema">
          <Segmented
            value={theme.mode}
            onChange={(mode) => onChange({ mode })}
            options={[
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
            ]}
          />
        </Row>

        <Row label="Cor principal">
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor ${c}`}
                onClick={() => onChange({ accent: c })}
                className={cn("h-7 w-7 rounded-full border-2", theme.accent.toLowerCase() === c.toLowerCase() ? "border-foreground" : "border-transparent")}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="color"
              aria-label="Cor personalizada"
              className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
              value={theme.accent}
              onChange={(e) => onChange({ accent: e.target.value })}
            />
          </div>
        </Row>

        <Row label="Fundo">
          <Segmented
            value={theme.background}
            onChange={(background) => onChange({ background })}
            options={[
              { value: "white", label: "Padrão" },
              { value: "color", label: "Cor" },
              { value: "image", label: "Imagem" },
            ]}
          />
        </Row>

        {theme.background === "color" && (
          <Row label="Cor do fundo">
            <input
              type="color"
              aria-label="Cor do fundo"
              className="h-9 w-full cursor-pointer rounded border border-border bg-transparent"
              value={theme.backgroundColor}
              onChange={(e) => onChange({ backgroundColor: e.target.value })}
            />
          </Row>
        )}

        {theme.background === "image" && (
          <Row label="Imagem de fundo">
            <ImagePicker
              value={theme.backgroundImage}
              maxWidth={1600}
              hint="Ideal em paisagem. A imagem cobre a tela inteira."
              onChange={(backgroundImage) => onChange({ backgroundImage })}
            />
          </Row>
        )}

        <Row label="Efeito de background">
          <Segmented
            value={theme.glow ? "on" : "off"}
            onChange={(v) => onChange({ glow: v === "on" })}
            options={[
              { value: "off", label: "Desligado" },
              { value: "on", label: "Ligado" },
            ]}
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">Iluminação suave e difusa atrás do conteúdo.</p>
        </Row>

        {theme.glow && (
          <Row label="Cor do efeito">
            <div className="flex flex-wrap items-center gap-2">
              {GLOW_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Cor do efeito ${c}`}
                  onClick={() => onChange({ glowColor: c })}
                  className={cn(
                    "h-7 w-7 rounded-full border-2",
                    theme.glowColor.toLowerCase() === c.toLowerCase() ? "border-foreground" : "border-transparent",
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                aria-label="Cor do efeito personalizada"
                className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
                value={theme.glowColor}
                onChange={(e) => onChange({ glowColor: e.target.value })}
              />
            </div>
            <Input
              className="mt-2"
              value={theme.glowColor}
              onChange={(e) => onChange({ glowColor: e.target.value })}
              placeholder="#FF0000"
            />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Independente da cor principal — os tons e gradientes são gerados automaticamente.
            </p>
          </Row>
        )}

        <Row label="Logo">
          <ImagePicker
            value={theme.logoUrl}
            maxWidth={480}
            hint="Aparece no topo do formulário. Fundo transparente (PNG) fica melhor."
            onChange={(logoUrl) => onChange({ logoUrl })}
          />
        </Row>

        <Row label="Posição da logo">
          <Segmented
            value={theme.logoPosition}
            onChange={(logoPosition) => onChange({ logoPosition })}
            options={[
              { value: "left", label: "Esquerda" },
              { value: "center", label: "Centro" },
            ]}
          />
        </Row>

        <Row label="Estilo do campo de resposta">
          <Segmented
            value={theme.fieldStyle}
            onChange={(fieldStyle) => onChange({ fieldStyle })}
            options={[
              { value: "underline", label: "Sublinhado" },
              { value: "minimal", label: "Fino" },
              { value: "line", label: "Caixa" },
            ]}
          />
        </Row>

        <Row label="Cantos">
          <Segmented
            value={theme.radius}
            onChange={(radius) => onChange({ radius })}
            options={[
              { value: "sm", label: "Retos" },
              { value: "md", label: "Suaves" },
              { value: "lg", label: "Redondos" },
            ]}
          />
        </Row>
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Pré-visualização (atualiza enquanto você edita)</p>
        <div className="overflow-hidden rounded-2xl border border-border shadow-sm" style={{ height: 520 }}>
          <QuizCanvas theme={theme} step={1} total={sampleTotal} compact canNext canPrev={false}>
            <div className="flex items-start gap-3">
              <div className="pt-0.5">
                <QuizStepBadge theme={theme} n={1} compact />
              </div>
              <h3 className="text-xl font-semibold leading-tight sm:text-2xl">
                {question}
                <span style={{ color: theme.accent }}> *</span>
              </h3>
            </div>
            <div
              className="mt-6 pb-2 text-base"
              style={
                theme.fieldStyle === "line"
                  ? { backgroundColor: t.surface, borderBottom: `2px solid ${theme.accent}`, borderRadius: t.radius, padding: "8px 12px" }
                  : { borderBottom: `${theme.fieldStyle === "minimal" ? 1 : 2}px solid ${theme.accent}` }
              }
            >
              João
            </div>
            <QuizSubmitRow theme={theme} label="OK" compact />
          </QuizCanvas>
        </div>
      </div>
    </div>
  );
}
