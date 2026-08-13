import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { collectTracking, initPixel, trackPixel } from "@/lib/tracking";

/**
 * Carrega o Meta Pixel configurado em Integrações (fonte única) e dispara PageView
 * uma única vez por carregamento/rota. Compatível com navegação SPA.
 */
export function useMetaPixel(pixelId?: string | null) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const firedFor = useRef<string | null>(null);

  useEffect(() => {
    collectTracking();
    if (!pixelId) return;
    if (!initPixel(pixelId)) return;
    const key = `${pixelId}:${pathname}`;
    if (firedFor.current === key) return;
    firedFor.current = key;
    trackPixel("PageView");
  }, [pixelId, pathname]);
}

/** Dispara um evento apenas uma vez por montagem/execução (guard local, sem sessionStorage). */
export function useOnceTracker() {
  const fired = useRef<Set<string>>(new Set());
  return (key: string, run: () => void) => {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    run();
  };
}
