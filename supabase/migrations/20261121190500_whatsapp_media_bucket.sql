-- Bucket privado das mídias do WhatsApp (src/lib/whatsapp/connector.server.ts).
-- Leitura e upload acontecem só no servidor (service role, URLs assinadas),
-- por isso não há políticas de storage para usuários.
INSERT INTO storage.buckets (id, name, public)
VALUES ('whatsapp-media', 'whatsapp-media', false)
ON CONFLICT (id) DO NOTHING;
