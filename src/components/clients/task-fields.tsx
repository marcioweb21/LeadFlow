import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { FieldCell } from "@/components/clients/field-cell";
import { getTaskFieldValues, setTaskFieldValue } from "@/lib/client-fields.functions";
import type { FieldValue } from "@/lib/client-fields";

/** Campos personalizados exibidos e editáveis dentro da tarefa. */
export function TaskCustomFields({
  taskId,
  pipelineId,
  members,
  onChanged,
}: {
  taskId: string;
  pipelineId: string;
  members: { id: string; name: string }[];
  onChanged?: () => void;
}) {
  const queryClient = useQueryClient();
  const fetchValues = useServerFn(getTaskFieldValues);
  const save = useServerFn(setTaskFieldValue);

  const { data } = useQuery({
    queryKey: ["task-fields", taskId],
    queryFn: () => fetchValues({ data: { taskId, pipelineId } }),
  });

  const mutate = useMutation({
    mutationFn: (input: { fieldId: string; value: FieldValue }) => save({ data: { taskId, ...input } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["task-fields", taskId] });
      queryClient.invalidateQueries({ queryKey: ["list-config", pipelineId] });
      onChanged?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!data || data.fields.length === 0) return null;

  return (
    <div className="rounded-xl border bg-muted/20 p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Campos personalizados</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.fields.map((f) => (
          <div key={f.id} className="space-y-1">
            <Label className="text-xs">{f.name}</Label>
            <FieldCell
              type={f.type}
              value={data.values[f.id] ?? null}
              config={f.config}
              people={members}
              onSave={(value) => mutate.mutate({ fieldId: f.id, value })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
