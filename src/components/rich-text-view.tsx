import { displayHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

/**
 * Exibe conteúdo rich text já sanitizado. Faz fallback automático para
 * textos antigos em markdown simples (**negrito** + quebras de linha).
 */
export function RichTextView({
  html,
  legacy,
  className,
  as: Tag = "div",
}: {
  html?: string | null;
  legacy?: string | null;
  className?: string;
  as?: "div" | "span" | "h1" | "p";
}) {
  const content = displayHtml(html, legacy);
  if (!content) return null;
  return <Tag className={cn("rich-text", className)} dangerouslySetInnerHTML={{ __html: content }} />;
}
