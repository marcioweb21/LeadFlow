import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CalendarX,
  CircleCheck,
  CircleX,
  FileCheck,
  GitBranch,
  MessageCircleOff,
  MessageSquare,
  Phone,
  SquareCheck,
  Trash2,
  UserRoundPen,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";

/**
 * Mapeia o tipo do evento para um ícone semanticamente correspondente.
 * Regra: nunca usar um ícone genérico (raio/estrela) para eventos distintos.
 */
const MAP: Array<[RegExp, LucideIcon]> = [
  [/whatsapp_no_reply|no_reply|sem_resposta/, MessageCircleOff],
  [/whatsapp|conversation|message|mensagem/, MessageSquare],
  [/quiz|form/, FileCheck],
  [/stage_changed|pipeline|etapa/, GitBranch],
  [/appointment_cancel|no_show|reuniao_cancel/, CalendarX],
  [/appointment|meeting|agendamento|reuniao/, CalendarCheck],
  [/task_completed|tarefa_concluida/, CircleCheck],
  [/task|tarefa/, SquareCheck],
  [/lead_created|novo_lead|created/, UserRoundPlus],
  [/lead_updated|updated|atualiz/, UserRoundPen],
  [/won|ganho/, CircleCheck],
  [/lost|perdido/, CircleX],
  [/call|ligacao|phone/, Phone],
  [/deleted|excluid/, Trash2],
  [/moved|movimenta/, ArrowRight],
];

export function activityIcon(type: string): LucideIcon {
  const key = (type || "").toLowerCase();
  for (const [pattern, icon] of MAP) if (pattern.test(key)) return icon;
  return Activity;
}
