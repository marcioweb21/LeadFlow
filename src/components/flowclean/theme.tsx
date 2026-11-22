import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tema claro/escuro do FlowClean. Fica salvo no navegador e só vale dentro do
 * FlowClean: a classe `dark` é aplicada ao <html> (para diálogos e menus, que
 * são renderizados fora da árvore) e removida ao sair do produto.
 */
export type FcTheme = "light" | "dark";

const STORAGE_KEY = "flowclean-theme";

const ThemeContext = createContext<{ theme: FcTheme; toggle: () => void }>({
  theme: "light",
  toggle: () => {},
});

function initialTheme(): FcTheme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* armazenamento indisponível: segue o sistema */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function FcThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<FcTheme>("light");

  // Lido só no cliente, depois de montar, para não divergir do HTML do servidor.
  useEffect(() => {
    setTheme(initialTheme());
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    return () => {
      root.classList.remove("dark");
      root.style.colorScheme = "";
    };
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* sem persistência: vale só nesta sessão */
      }
      return next;
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useFcTheme() {
  return useContext(ThemeContext);
}

/** Botão claro/escuro. `onDark` para usar sobre o cabeçalho colorido do app. */
export function FcThemeToggle({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  const { theme, toggle } = useFcTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Usar tema claro" : "Usar tema escuro"}
      title={isDark ? "Tema claro" : "Tema escuro"}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors",
        onDark ? "text-white/90 hover:bg-white/15" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
