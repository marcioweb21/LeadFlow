import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, MessageCircle } from "lucide-react";
import { startConversationForLead } from "@/lib/whatsapp.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WhatsappButton({
  leadId,
  label = "Conversar no WhatsApp",
  size = "sm",
  variant = "outline",
  className,
  iconOnly = false,
  showText = false,
}: {
  leadId: string;
  label?: string;
  size?: "sm" | "icon" | "default";
  variant?: "outline" | "ghost" | "secondary" | "default";
  className?: string;
  iconOnly?: boolean;
  showText?: boolean;
}) {
  const navigate = useNavigate();
  const start = useServerFn(startConversationForLead);
  const [busy, setBusy] = useState(false);

  const open = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      const res = await start({ data: { leadId } });
      navigate({ to: "/conversas", search: { c: res.conversationId } });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button size={size} variant={variant} className={cn(className)} disabled={busy} onClick={open} aria-label={label}>
      {busy ? (
        <Loader2 className={cn("h-4 w-4 animate-spin", (!iconOnly || showText) && "mr-2")} />
      ) : (
        <MessageCircle className={cn("h-4 w-4 text-emerald-500", (!iconOnly || showText) && "mr-2")} />
      )}
      {(!iconOnly || showText) && (showText ? "WhatsApp" : label)}
    </Button>
  );
}
