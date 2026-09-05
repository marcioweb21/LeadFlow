import { useMemo, useState } from "react";
import { quizTokens, type QuizTheme } from "@/lib/quiz-theme";

/** Países mais usados; Brasil é o padrão. */
export const COUNTRIES = [
  { code: "BR", dial: "55", flag: "🇧🇷", name: "Brasil" },
  { code: "PT", dial: "351", flag: "🇵🇹", name: "Portugal" },
  { code: "US", dial: "1", flag: "🇺🇸", name: "Estados Unidos" },
  { code: "AR", dial: "54", flag: "🇦🇷", name: "Argentina" },
  { code: "CL", dial: "56", flag: "🇨🇱", name: "Chile" },
  { code: "CO", dial: "57", flag: "🇨🇴", name: "Colômbia" },
  { code: "MX", dial: "52", flag: "🇲🇽", name: "México" },
  { code: "PY", dial: "595", flag: "🇵🇾", name: "Paraguai" },
  { code: "UY", dial: "598", flag: "🇺🇾", name: "Uruguai" },
  { code: "ES", dial: "34", flag: "🇪🇸", name: "Espanha" },
  { code: "AO", dial: "244", flag: "🇦🇴", name: "Angola" },
  { code: "MZ", dial: "258", flag: "🇲🇿", name: "Moçambique" },
] as const;

/** Formata o número local (padrão brasileiro quando o país é o Brasil). */
function formatLocal(dial: string, digits: string): string {
  if (dial !== "55") return digits;
  const d = digits.slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Separa um valor salvo ("+55 (11) 99999-9999") em DDI + dígitos locais. */
function parseValue(value: string): { dial: string; digits: string } {
  const raw = (value ?? "").trim();
  if (raw.startsWith("+")) {
    const onlyDigits = raw.replace(/\D/g, "");
    const match = [...COUNTRIES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => onlyDigits.startsWith(c.dial));
    if (match) return { dial: match.dial, digits: onlyDigits.slice(match.dial.length) };
  }
  return { dial: "55", digits: raw.replace(/\D/g, "") };
}

/**
 * Campo de telefone com DDI fixo visível (padrão +55 com bandeira) e opção
 * de trocar o país. O valor emitido é sempre "+<ddi> <número formatado>".
 */
export function QuizPhoneField({
  theme,
  value,
  onChange,
  onEnter,
  placeholder,
  autoFocus,
  compact,
}: {
  theme: QuizTheme;
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const t = quizTokens(theme);
  const parsed = useMemo(() => parseValue(value), [value]);
  const [dial, setDial] = useState(parsed.dial);
  const country = COUNTRIES.find((c) => c.dial === dial) ?? COUNTRIES[0];
  const digits = parsed.digits;

  const emit = (nextDial: string, nextDigits: string) => {
    const local = formatLocal(nextDial, nextDigits);
    onChange(nextDigits ? `+${nextDial} ${local}` : "");
  };

  return (
    <div className="flex items-end gap-3" style={{ borderBottom: `1px solid ${t.line}` }}>
      <label className="flex shrink-0 cursor-pointer items-center gap-1.5 pb-2">
        <span className={compact ? "text-base" : "text-xl"} aria-hidden>
          {country.flag}
        </span>
        <span className={compact ? "text-sm" : "text-lg"}>+{country.dial}</span>
        <select
          aria-label="País"
          className="absolute h-8 w-24 cursor-pointer opacity-0"
          value={dial}
          onChange={(e) => {
            setDial(e.target.value);
            emit(e.target.value, digits);
          }}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.dial}>
              {c.flag} {c.name} (+{c.dial})
            </option>
          ))}
        </select>
      </label>
      <input
        autoFocus={autoFocus}
        inputMode="tel"
        className={`w-full min-w-0 bg-transparent pb-2 outline-none ${compact ? "text-base" : "text-2xl"}`}
        style={{ color: t.text }}
        placeholder={placeholder || (dial === "55" ? "(11) 99999-9999" : "número")}
        value={formatLocal(dial, digits)}
        onChange={(e) => emit(dial, e.target.value.replace(/\D/g, "").slice(0, 15))}
        onKeyDown={(e) => {
          if (e.key === "Enter") onEnter?.();
        }}
      />
    </div>
  );
}
