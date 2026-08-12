import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Heading1, Heading2, Italic, Link2, List, ListOrdered,
  Palette, Smile, Strikethrough, Underline as UnderlineIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeHtml } from "@/lib/rich-text";

const COLORS = ["#0f172a", "#475569", "#3b5af6", "#0ea5e9", "#16a34a", "#f59e0b", "#dc2626", "#9333ea"];
const SIZES = [
  { label: "Pequeno", value: "14px" },
  { label: "Normal", value: "" },
  { label: "Médio", value: "20px" },
  { label: "Grande", value: "26px" },
  { label: "Enorme", value: "34px" },
];
const EMOJIS = ["🎯", "🚀", "✅", "🔥", "💰", "📈", "📱", "⭐", "👉", "💡", "⚡", "🤝", "❤️", "😀", "😎", "🙌"];

function Btn({
  active, onClick, title, children,
}: { active?: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        active && "bg-primary/10 text-primary",
      )}
    >
      {children}
    </button>
  );
}

function Popover({ icon, children }: { icon: React.ReactNode; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <Btn title="Mais" onClick={() => setOpen((o) => !o)} active={open}>
        {icon}
      </Btn>
      {open && (
        <div className="absolute left-0 top-8 z-50 w-52 rounded-lg border border-border bg-popover p-2 shadow-lg">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 px-1.5 py-1">
      <Btn title="Negrito" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Itálico" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Sublinhado" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <UnderlineIcon className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Riscado" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="h-3.5 w-3.5" />
      </Btn>

      <span className="mx-1 h-4 w-px bg-border" />

      <Btn title="Título" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading1 className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Subtítulo" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        <Heading2 className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Lista" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Lista numerada" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="h-3.5 w-3.5" />
      </Btn>

      <span className="mx-1 h-4 w-px bg-border" />

      <Btn title="Alinhar à esquerda" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
        <AlignLeft className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Centralizar" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
        <AlignCenter className="h-3.5 w-3.5" />
      </Btn>
      <Btn title="Alinhar à direita" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
        <AlignRight className="h-3.5 w-3.5" />
      </Btn>

      <span className="mx-1 h-4 w-px bg-border" />

      <Popover icon={<Palette className="h-3.5 w-3.5" />}>
        {(close) => (
          <div>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">Cor do texto</p>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="h-5 w-5 rounded-full border border-border"
                  style={{ backgroundColor: c }}
                  onClick={() => {
                    editor.chain().focus().setColor(c).run();
                    close();
                  }}
                />
              ))}
              <button
                type="button"
                className="rounded px-1.5 text-[11px] text-muted-foreground hover:bg-muted"
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  close();
                }}
              >
                limpar
              </button>
            </div>
            <p className="mb-1 mt-2 text-[11px] font-medium text-muted-foreground">Tamanho</p>
            <div className="flex flex-col">
              {SIZES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="rounded px-1.5 py-0.5 text-left text-xs hover:bg-muted"
                  onClick={() => {
                    if (s.value) editor.chain().focus().setFontSize(s.value).run();
                    else editor.chain().focus().unsetFontSize().run();
                    close();
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Popover>

      <Popover icon={<Smile className="h-3.5 w-3.5" />}>
        {(close) => (
          <div className="flex flex-wrap gap-1">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                className="rounded p-1 text-base hover:bg-muted"
                onClick={() => {
                  editor.chain().focus().insertContent(e).run();
                  close();
                }}
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </Popover>

      <Btn
        title="Link"
        active={editor.isActive("link")}
        onClick={() => {
          const previous = (editor.getAttributes("link")["href"] as string) ?? "";
          const url = window.prompt("URL do link", previous);
          if (url === null) return;
          if (!url.trim()) {
            editor.chain().focus().unsetLink().run();
            return;
          }
          editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
        }}
      >
        <Link2 className="h-3.5 w-3.5" />
      </Btn>
    </div>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeight = 90,
  className,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  className?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "rich-text prose-quiz focus:outline-none px-3 py-2",
        style: `min-height:${minHeight}px`,
        ...(placeholder ? { "data-placeholder": placeholder } : {}),
      },
    },
    onUpdate: ({ editor: e }) => onChange(sanitizeHtml(e.getHTML())),
  });

  // sincroniza quando o conteúdo é carregado do banco
  const loaded = useRef(false);
  useEffect(() => {
    if (!editor) return;
    if (loaded.current) return;
    if (value && value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
      loaded.current = true;
    } else if (value) {
      loaded.current = true;
    }
  }, [editor, value]);

  if (!editor) return <div className="h-24 rounded-lg border border-input bg-background" />;

  return (
    <div className={cn("overflow-hidden rounded-lg border border-input bg-background", className)}>
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
