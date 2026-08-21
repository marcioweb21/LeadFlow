import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getAvailableSlots = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        calendarId: z.string().uuid(),
        date: z.string(), // YYYY-MM-DD
        excludeAppointmentId: z.string().uuid().optional(),
      })
      .parse(input)
  )
  .handler(async ({ data }) => {
    const { loadCalendarById, getDaySlots } = await import("@/lib/booking.server");
    const calendar = await loadCalendarById(data.calendarId);
    if (!calendar) throw new Error("Agenda não encontrada");

    return await getDaySlots(calendar, data.date, data.excludeAppointmentId);
  });
