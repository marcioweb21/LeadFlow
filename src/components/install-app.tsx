import { useEffect, useState } from "react";
import { Download, MoreVertical, PlusSquare, Share } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { installApp, installPlatform, setInstallHelpOpen, startPwa, usePwa, type InstallPlatform } from "@/lib/pwa";

/** Montado uma vez na raiz: liga o app instalável e a janela de instruções. */
export function PwaRoot() {
  useEffect(() => startPwa(), []);
  return <InstallHelpDialog />;
}

/** Plataforma só no navegador (evita diferença entre servidor e cliente). */
function usePlatform(): InstallPlatform | null {
  const [p, setP] = useState<InstallPlatform | null>(null);
  useEffect(() => setP(installPlatform()), []);
  return p;
}

/** Item "Instalar app" para os menus do usuário. Some quando já está instalado. */
export function InstallAppMenuItem() {
  const { installed } = usePwa();
  if (installed) return null;
  return (
    <DropdownMenuItem onSelect={() => void installApp()}>
      <Download className="mr-2 h-4 w-4" /> Instalar app
    </DropdownMenuItem>
  );
}

/** Link discreto para a tela de login. */
export function InstallAppLink() {
  const { installed } = usePwa();
  const platform = usePlatform();
  if (installed || !platform) return null;
  return (
    <button
      type="button"
      onClick={() => void installApp()}
      className="mx-auto flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <Download className="h-4 w-4" />
      {platform === "desktop" ? "Instalar o LeadFlow no computador" : "Instalar o LeadFlow no celular"}
    </button>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
        {n}
      </span>
      <span className="pt-0.5 leading-relaxed">{children}</span>
    </li>
  );
}

const Kbd = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-md border bg-muted px-1.5 py-0.5 align-middle text-xs font-medium">
    {children}
  </span>
);

function InstallHelpDialog() {
  const { helpOpen } = usePwa();
  const platform = usePlatform();
  const isIos = platform === "ios";
  const inIosOtherBrowser =
    isIos && typeof navigator !== "undefined" && /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV/.test(navigator.userAgent);

  return (
    <Dialog open={helpOpen} onOpenChange={setInstallHelpOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="mx-auto mb-2">
            <img src="/pwa-maskable-192.png?v=3" alt="" className="h-16 w-16 rounded-2xl" />
          </div>
          <DialogTitle className="text-center">Instalar o LeadFlow</DialogTitle>
          <DialogDescription className="text-center">
            O app fica com ícone na tela inicial e abre em tela cheia, sem a barra do navegador.
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-3 text-sm">
          {isIos ? (
            <>
              {inIosOtherBrowser && (
                <li className="rounded-md bg-amber-500/10 p-2.5 text-amber-700 dark:text-amber-300">
                  Abra <b>leadflow.veazzy.site</b> no <b>Safari</b>: no iPhone a instalação funciona por ele.
                </li>
              )}
              <Step n={1}>
                Toque em <Kbd><Share className="h-3.5 w-3.5" /> Compartilhar</Kbd> na barra do Safari.
              </Step>
              <Step n={2}>
                Role e toque em <Kbd><PlusSquare className="h-3.5 w-3.5" /> Adicionar à Tela de Início</Kbd>.
              </Step>
              <Step n={3}>
                Toque em <b>Adicionar</b>. O ícone do LeadFlow aparece na tela inicial.
              </Step>
            </>
          ) : platform === "android" ? (
            <>
              <Step n={1}>
                No Chrome, toque no menu <Kbd><MoreVertical className="h-3.5 w-3.5" /></Kbd> no canto superior.
              </Step>
              <Step n={2}>
                Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).
              </Step>
              <Step n={3}>Confirme em <b>Instalar</b>.</Step>
            </>
          ) : (
            <>
              <Step n={1}>
                No Chrome ou Edge, clique no ícone <Kbd><Download className="h-3.5 w-3.5" /></Kbd> no fim da barra de
                endereço.
              </Step>
              <Step n={2}>
                Ou abra o menu do navegador e escolha <b>Instalar LeadFlow</b> (no Edge: <b>Aplicativos</b>).
              </Step>
              <Step n={3}>Confirme em <b>Instalar</b>.</Step>
            </>
          )}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
