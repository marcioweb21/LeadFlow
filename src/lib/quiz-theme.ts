/**
 * Aparência dos formulários públicos.
 *
 * Guardada em `quizzes.settings.appearance` (jsonb). Nenhuma lógica de
 * perguntas, leads ou tracking depende disto — é puramente visual.
 */

export type QuizTheme = {
  /** Tema base: define contraste de textos e campos. */
  mode: "light" | "dark";
  /** Cor principal (HEX) usada em número, botão, progresso e seleção. */
  accent: string;
  /** Tipo de fundo da tela inteira. */
  background: "white" | "color" | "image";
  /** Cor do fundo quando `background = "color"`. */
  backgroundColor: string;
  /** Imagem do fundo quando `background = "image"`. */
  backgroundImage: string;
  /** Logo (URL pública ou data URL). Vazio = sem logo. */
  logoUrl: string;
  logoPosition: "left" | "center";
  /** Estilo do campo de resposta. */
  fieldStyle: "minimal" | "line" | "underline";
  /** Arredondamento de botões e elementos. */
  radius: "sm" | "md" | "lg";
  /** Iluminação difusa no fundo (independente da cor principal). */
  glow: boolean;
  /** Cor base do efeito de iluminação (HEX). */
  glowColor: string;
};

export const DEFAULT_QUIZ_THEME: QuizTheme = {
  mode: "light",
  accent: "#FF3B30",
  background: "white",
  backgroundColor: "#FFFFFF",
  backgroundImage: "",
  logoUrl: "",
  logoPosition: "left",
  fieldStyle: "underline",
  radius: "md",
  glow: false,
  glowColor: "#FF0000",
};

export const ACCENT_PRESETS = ["#FF3B30", "#F59E0B", "#22C55E", "#3B82F6", "#8B5CF6", "#111827"];

export const GLOW_PRESETS = ["#FF0000", "#3B82F6", "#7C3AED", "#22C55E", "#F97316", "#EC4899", "#FACC15", "#06B6D4"];

const isHex = (value: unknown): value is string => typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());

/** Lê a aparência salva, sempre devolvendo valores válidos. */
export function readQuizTheme(settings: unknown): QuizTheme {
  const raw = (((settings ?? {}) as Record<string, unknown>)["appearance"] ?? {}) as Record<string, unknown>;
  const d = DEFAULT_QUIZ_THEME;
  return {
    mode: raw["mode"] === "dark" ? "dark" : "light",
    accent: isHex(raw["accent"]) ? (raw["accent"] as string).trim() : d.accent,
    background: raw["background"] === "color" || raw["background"] === "image" ? (raw["background"] as QuizTheme["background"]) : "white",
    backgroundColor: isHex(raw["backgroundColor"]) ? (raw["backgroundColor"] as string).trim() : d.backgroundColor,
    backgroundImage: typeof raw["backgroundImage"] === "string" ? (raw["backgroundImage"] as string) : "",
    logoUrl: typeof raw["logoUrl"] === "string" ? (raw["logoUrl"] as string) : "",
    logoPosition: raw["logoPosition"] === "center" ? "center" : "left",
    fieldStyle:
      raw["fieldStyle"] === "minimal" || raw["fieldStyle"] === "line" || raw["fieldStyle"] === "underline"
        ? (raw["fieldStyle"] as QuizTheme["fieldStyle"])
        : d.fieldStyle,
    radius: raw["radius"] === "sm" || raw["radius"] === "lg" ? (raw["radius"] as QuizTheme["radius"]) : "md",
    glow: raw["glow"] === true,
    glowColor: isHex(raw["glowColor"]) ? (raw["glowColor"] as string).trim() : d.glowColor,
  };
}

export const RADIUS_PX: Record<QuizTheme["radius"], string> = { sm: "6px", md: "12px", lg: "9999px" };

/** Converte HEX em canais RGB (aceita formato curto). */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const int = Number.parseInt(full, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

/** Escolhe preto ou branco para o texto sobre a cor principal. */
export function contrastOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#111111" : "#FFFFFF";
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export type QuizThemeTokens = {
  accent: string;
  accentText: string;
  text: string;
  subtleText: string;
  line: string;
  strongLine: string;
  surface: string;
  radius: string;
  backgroundStyle: React.CSSProperties;
};

/** Deriva todas as cores usadas na tela a partir do tema salvo. */
export function quizTokens(theme: QuizTheme): QuizThemeTokens {
  const dark = theme.mode === "dark";
  const backgroundStyle: React.CSSProperties =
    theme.background === "image" && theme.backgroundImage
      ? { backgroundImage: `url(${theme.backgroundImage})`, backgroundSize: "cover", backgroundPosition: "center" }
      : { backgroundColor: theme.background === "color" ? theme.backgroundColor : dark ? "#0B0B0C" : "#FFFFFF" };

  return {
    accent: theme.accent,
    accentText: contrastOn(theme.accent),
    text: dark ? "#F5F5F6" : "#141414",
    subtleText: dark ? "rgba(245,245,246,0.62)" : "rgba(20,20,20,0.55)",
    line: dark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)",
    strongLine: dark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.35)",
    surface: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.035)",
    radius: RADIUS_PX[theme.radius],
    backgroundStyle,
  };
}
