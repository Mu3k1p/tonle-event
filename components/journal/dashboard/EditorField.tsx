"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useT } from "@/lib/journal/dash-i18n";
import type { MediaItem } from "./upload";

export type EditorHandle = { save: () => Promise<Record<string, unknown>> };

type Props = {
  initial: Record<string, unknown>;
  onChange: () => void;
  pickImage: () => Promise<MediaItem | null>;
  readOnly?: boolean;
  placeholder?: string;
};

// Editor.js loads only in the browser. Its blocks map one-to-one onto lib/journal/render.ts.
export const EditorField = forwardRef<EditorHandle, Props>(function EditorField({ initial, onChange, pickImage, readOnly = false, placeholder }, ref) {
  const t = useT();
  const holder = useRef<HTMLDivElement>(null);
  const editor = useRef<any>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const pickRef = useRef(pickImage);
  pickRef.current = pickImage;

  useImperativeHandle(ref, () => ({
    save: async () => (editor.current ? await editor.current.save() : initial)
  }), [initial]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ default: EditorJS }, { default: Header }, { default: List }, { default: Quote }, { default: Table }, { default: Delimiter }, tools] = await Promise.all([
        import("@editorjs/editorjs"), import("@editorjs/header"), import("@editorjs/list"), import("@editorjs/quote"),
        import("@editorjs/table"), import("@editorjs/delimiter"), import("./editor-tools")
      ]);
      if (cancelled || !holder.current) return;
      const labels = {
        quote: t({ km: "សម្រង់", en: "Quote" }), caption: t({ km: "ចំណងជើងរង (ស្រេចចិត្ត)", en: "Caption (optional)" }),
        title: t({ km: "ចំណងជើង (ស្រេចចិត្ត)", en: "Title (optional)" }), text: t({ km: "អត្ថបទ", en: "Text" }),
        note: t({ km: "កំណត់ចំណាំ", en: "Note" }), insight: t({ km: "គំនិត", en: "Insight" }), key: t({ km: "ចំណុចសំខាន់", en: "Key point" }),
        choose: t({ km: "ជ្រើសរូបភាពពីបណ្ណាល័យ", en: "Choose an image from the library" }),
        alt: t({ km: "អត្ថបទជំនួស (ចាំបាច់)", en: "Alt text (required)" }), replace: t({ km: "ប្តូររូបភាព", en: "Replace image" }),
        inline: t({ km: "ក្នុងជួរ", en: "Inline" }), wide: t({ km: "ធំ", en: "Wide" }), full: t({ km: "ពេញទទឹង", en: "Full width" }),
        url: t({ km: "តំណ YouTube, Vimeo, Instagram ឬ X", en: "YouTube, Vimeo, Instagram or X link" }),
        unsupported: t({ km: "ទទួលយកតែ YouTube, Vimeo, Instagram និង X ប៉ុណ្ណោះ។", en: "Only YouTube, Vimeo, Instagram and X links work." })
      };
      editor.current = new EditorJS({
        holder: holder.current,
        data: initial?.blocks ? (initial as any) : { blocks: [] },
        readOnly,
        placeholder: placeholder ?? t({ km: "ចាប់ផ្តើមសរសេរ… ចុច Tab ឬ + ដើម្បីបន្ថែមប្លុក", en: "Start writing… press Tab or + to add a block" }),
        inlineToolbar: ["bold", "italic", "link"],
        tools: {
          header: { class: Header as any, config: { levels: [2, 3], defaultLevel: 2 }, inlineToolbar: false },
          list: { class: List as any, inlineToolbar: true },
          quote: { class: Quote as any, inlineToolbar: true },
          pullquote: { class: tools.PullquoteTool as any, config: { labels } },
          callout: { class: tools.CalloutTool as any, config: { labels } },
          image: { class: tools.LibraryImageTool as any, config: { labels, pick: () => pickRef.current() } },
          embed: { class: tools.EmbedTool as any, config: { labels } },
          table: { class: Table as any, inlineToolbar: true },
          delimiter: Delimiter as any
        },
        onChange: () => changeRef.current()
      });
    })();
    return () => {
      cancelled = true;
      const e = editor.current;
      editor.current = null;
      if (e?.destroy) { try { e.isReady?.then(() => e.destroy()); } catch { /* already gone */ } }
    };
    // The editor is created once per article; later prop changes are ignored on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={holder} className="journal-editor min-h-[320px] rounded-2xl bg-white px-4 py-6 shadow-e1 ring-1 ring-stone/60 sm:px-14" />;
});
