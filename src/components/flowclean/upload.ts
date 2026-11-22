import { fcCreateUpload } from "@/lib/flowclean.functions";
import { MAX_PHOTO_BYTES, PHOTO_MIME } from "@/lib/flowclean/shared";

function mimeOf(file: File) {
  if (file.type) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".heic")) return "image/heic";
  if (name.endsWith(".heif")) return "image/heif";
  return "";
}

/** Reduz fotos grandes de celular (lado maior 2048px) antes do envio. */
async function shrink(file: File): Promise<Blob> {
  const type = mimeOf(file);
  if (!["image/jpeg", "image/png", "image/webp"].includes(type) || file.size < 1_500_000)
    return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function validateImage(file: File): string | null {
  const type = mimeOf(file);
  if (!PHOTO_MIME.includes(type))
    return `"${file.name}" não é uma imagem suportada (JPG, PNG, WEBP ou HEIC).`;
  if (file.size > MAX_PHOTO_BYTES * 3) return `"${file.name}" é muito grande.`;
  return null;
}

/**
 * Envia uma imagem ao armazenamento privado do FlowClean.
 * O servidor confere a permissão e emite uma URL de envio de uso único;
 * o arquivo vai direto do navegador para o storage.
 */
export async function uploadFcImage(
  file: File,
  target: "service" | "cleaner",
  targetId: string,
): Promise<string> {
  const problem = validateImage(file);
  if (problem) throw new Error(problem);
  const body = await shrink(file);
  const contentType = body === file ? mimeOf(file) : "image/jpeg";
  if (body.size > MAX_PHOTO_BYTES) throw new Error(`"${file.name}" passa de 10 MB.`);

  const slot = await fcCreateUpload({ data: { target, targetId, contentType, size: body.size } });
  const { supabase } = await import("@/integrations/supabase/client");
  const { error } = await supabase.storage
    .from("flowclean-media")
    .uploadToSignedUrl(slot.path, slot.token, body, { contentType });
  if (error) throw new Error(`Falha ao enviar "${file.name}": ${error.message}`);
  return slot.path;
}
