import { useMemo } from "react";
import { cn } from "@/lib/utils";

/**
 * Campo de telefone com seletor de país (bandeira + DDI).
 * O valor é sempre armazenado em formato internacional (+DDI número).
 * Padrão: Brasil (+55).
 */
export type Country = { code: string; flag: string; dial: string; name: string };

export const COUNTRIES: Country[] = [
  { code: "BR", flag: "🇧🇷", dial: "55", name: "Brasil" },
  { code: "PT", flag: "🇵🇹", dial: "351", name: "Portugal" },
  { code: "US", flag: "🇺🇸", dial: "1", name: "Estados Unidos" },
  { code: "AR", flag: "🇦🇷", dial: "54", name: "Argentina" },
  { code: "CL", flag: "🇨🇱", dial: "56", name: "Chile" },
  { code: "CO", flag: "🇨🇴", dial: "57", name: "Colômbia" },
  { code: "MX", flag: "🇲🇽", dial: "52", name: "México" },
  { code: "ES", flag: "🇪🇸", dial: "34", name: "Espanha" },
  { code: "IT", flag: "🇮🇹", dial: "39", name: "Itália" },
  { code: "GB", flag: "🇬🇧", dial: "44", name: "Reino Unido" },
  { code: "PY", flag: "🇵🇾", dial: "595", name: "Paraguai" },
  { code: "UY", flag: "🇺🇾", dial: "598", name: "Uruguai" },
];

const DEFAULT = COUNTRIES[0]!;

/** Formata o número nacional (sem DDI) — máscara brasileira quando aplicável. */
function maskNational(dial: string, digits: string) {
  if (dial !== "55") return digits;
  const d = digits.slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Separa o valor internacional guardado em país + número nacional. */
function split(value: string) {
  const digits = (value ?? "").replace(/\D/g, "");
  const match = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => digits.startsWith(c.dial));
  const country = match ?? DEFAULT;
  return { country, national: digits.startsWith(country.dial) ? digits.slice(country.dial.length) : digits };
}

export function PhoneInput({
  value,
  onChange,
  placeholder,
  className,
  autoFocus,
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  onEnter?: () => void;
}) {
  const { country, national } = useMemo(() => split(value), [value]);

  const emit = (dial: string, digits: string) => onChange(digits ? `+${dial}${digits}` : "");

  return (
    <div className={cn("flex items-end gap-2", className)}>
      <select
        aria-label="País"
        className="h-10 shrink-0 rounded-md border border-input bg-background px-2 text-sm outline-none"
        value={country.code}
        onChange={(e) => {
          const next = COUNTRIES.find((c) => c.code === e.target.value) ?? DEFAULT;
          emit(next.dial, national);
        }}
      >
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.flag} +{c.dial}
          </option>
        ))}
      </select>
      <input
        autoFocus={autoFocus}
        inputMode="tel"
        className="w-full border-0 border-b border-quiz-line bg-transparent pb-2 text-lg outline-none placeholder:text-muted-foreground/60 focus:border-quiz"
        placeholder={placeholder ?? (country.dial === "55" ? "(11) 90000-0000" : "Número com DDD")}
        value={maskNational(country.dial, national)}
        onChange={(e) => emit(country.dial, e.target.value.replace(/\D/g, "").slice(0, 15))}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
      />
    </div>
  );
}
