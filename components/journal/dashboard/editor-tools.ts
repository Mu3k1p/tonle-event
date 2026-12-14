"use client";

// Custom Editor.js blocks for the Journal. Each saves exactly what
// lib/journal/render.ts reads, and nothing it does not sanitise.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { embedSrc } from "@/lib/journal/embed";

type Labels = Record<string, string>;
type Ctor = { data: any; config?: any; api: any; readOnly: boolean };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

/** Editable field. Plain fields set text, never HTML; rich fields hold HTML that the server cleaned on save. */
function editable(cls: string, value: string, placeholder: string, readOnly: boolean, rich = false): HTMLDivElement {
  const d = el("div", `${cls} outline-none empty:before:text-obsidian/35 empty:before:content-[attr(data-placeholder)]`, { "data-placeholder": placeholder });
  d.contentEditable = readOnly ? "false" : rich ? "true" : "plaintext-only";
  if (rich) d.innerHTML = value ?? "";
  // DOMParser builds an inert document: nothing in it runs. Used only to turn &amp; back into &.
  else d.textContent = new DOMParser().parseFromString(value ?? "", "text/html").body.textContent ?? "";
  return d;
}

const L = (config: any): Labels => config?.labels ?? {};

export class PullquoteTool {
  static get toolbox() { return { title: "Pull quote", icon: "<span style='font:700 15px serif'>❝</span>" }; }
  static get isReadOnlySupported() { return true; }
  private wrap!: HTMLElement; private text!: HTMLDivElement; private cap!: HTMLDivElement;
  constructor(private o: Ctor) {}
  render() {
    const l = L(this.o.config);
    this.wrap = el("figure", "my-2 border-y border-stone py-4 text-center");
    this.text = editable("font-accent text-2xl italic text-forest", this.o.data?.text ?? "", l.quote ?? "Quote", this.o.readOnly);
    this.cap = editable("mt-2 text-xs text-obsidian/60", this.o.data?.caption ?? "", l.caption ?? "Who said it (optional)", this.o.readOnly);
    this.wrap.append(this.text, this.cap);
    return this.wrap;
  }
  save() { return { text: this.text.innerText.trim(), caption: this.cap.innerText.trim() }; }
  validate(d: any) { return Boolean(d.text); }
}

export class CalloutTool {
  static get toolbox() { return { title: "Callout", icon: "<span style='font:700 14px sans-serif'>ⓘ</span>" }; }
  static get isReadOnlySupported() { return true; }
  private variant = "note"; private box!: HTMLElement; private title!: HTMLDivElement; private text!: HTMLDivElement;
  constructor(private o: Ctor) { this.variant = ["note", "insight", "key"].includes(o.data?.variant) ? o.data.variant : "note"; }
  private paint() {
    const tone: Record<string, string> = { note: "bg-success-soft", insight: "bg-warning-soft", key: "bg-forest text-ivory" };
    this.box.className = `my-2 rounded-xl p-4 ${tone[this.variant]}`;
  }
  render() {
    const l = L(this.o.config);
    this.box = el("div");
    const bar = el("div", "mb-2 flex gap-1");
    for (const v of ["note", "insight", "key"]) {
      const b = el("button", "rounded-pill border border-current/20 px-2 py-0.5 text-[10px] font-bold uppercase opacity-70 hover:opacity-100", { type: "button" });
      b.textContent = l[v] ?? v;
      b.onclick = () => { this.variant = v; this.paint(); };
      if (!this.o.readOnly) bar.append(b);
    }
    this.title = editable("font-bold", this.o.data?.title ?? "", l.title ?? "Title (optional)", this.o.readOnly);
    this.text = editable("text-sm", this.o.data?.text ?? "", l.text ?? "Text", this.o.readOnly, true);
    this.box.append(bar, this.title, this.text);
    this.paint();
    return this.box;
  }
  save() { return { variant: this.variant, title: this.title.innerText.trim(), text: this.text.innerHTML.trim() }; }
  validate(d: any) { return Boolean(d.text || d.title); }
}

/** Image from the media library. config.pick() opens the picker and resolves to {id, thumbUrl, altText} or null. */
export class LibraryImageTool {
  static get toolbox() { return { title: "Image", icon: "<span style='font:700 14px sans-serif'>▣</span>" }; }
  static get isReadOnlySupported() { return true; }
  private data: { media_id: string; alt: string; caption: string; layout: string; preview: string };
  private wrap!: HTMLElement;
  constructor(private o: Ctor) {
    const d = o.data ?? {};
    this.data = { media_id: d.media_id ?? "", alt: d.alt ?? "", caption: d.caption ?? "", layout: d.layout ?? "inline", preview: d.preview ?? "" };
  }
  render() {
    this.wrap = el("div", "my-2");
    this.draw();
    if (!this.data.media_id && !this.o.readOnly) setTimeout(() => this.choose(), 0);
    return this.wrap;
  }
  private async choose() {
    const m = await this.o.config?.pick?.();
    if (!m) return;
    this.data.media_id = m.id; this.data.preview = m.thumbUrl;
    if (!this.data.alt) this.data.alt = m.altText ?? "";
    this.draw();
  }
  private draw() {
    const l = L(this.o.config);
    this.wrap.innerHTML = "";
    if (!this.data.media_id) {
      const b = el("button", "w-full rounded-xl border-2 border-dashed border-stone p-8 text-sm text-obsidian/60 hover:border-forest/40", { type: "button" });
      b.textContent = l.choose ?? "Choose an image";
      b.onclick = () => this.choose();
      this.wrap.append(b);
      return;
    }
    const img = el("img", "w-full rounded-xl object-cover", { src: this.data.preview, alt: "" });
    img.style.maxHeight = "420px";
    const row = el("div", "mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]");
    const field = (key: "alt" | "caption", ph: string) => {
      const i = el("input", "rounded-lg border border-stone px-2 py-1.5 text-xs", { placeholder: ph, value: this.data[key] });
      i.oninput = () => { this.data[key] = i.value; };
      if (this.o.readOnly) i.disabled = true;
      return i;
    };
    const layout = el("select", "rounded-lg border border-stone px-2 py-1.5 text-xs");
    for (const v of ["inline", "wide", "full"]) {
      const opt = el("option", "", { value: v });
      opt.textContent = l[v] ?? v;
      if (v === this.data.layout) opt.selected = true;
      layout.append(opt);
    }
    layout.onchange = () => { this.data.layout = layout.value; };
    row.append(field("alt", l.alt ?? "Alt text (required)"), field("caption", l.caption ?? "Caption"), layout);
    const change = el("button", "mt-1 text-xs font-semibold text-forest underline", { type: "button" });
    change.textContent = l.replace ?? "Replace image";
    change.onclick = () => this.choose();
    this.wrap.append(img, row);
    if (!this.o.readOnly) this.wrap.append(change);
  }
  save() { return { ...this.data }; }
  validate(d: any) { return Boolean(d.media_id); }
}

export class EmbedTool {
  static get toolbox() { return { title: "Video or post", icon: "<span style='font:700 13px sans-serif'>▶</span>" }; }
  static get isReadOnlySupported() { return true; }
  private source = ""; private caption = ""; private wrap!: HTMLElement;
  constructor(private o: Ctor) { this.source = o.data?.source ?? ""; this.caption = o.data?.caption ?? ""; }
  render() {
    const l = L(this.o.config);
    this.wrap = el("div", "my-2 rounded-xl bg-ivory p-3 ring-1 ring-stone");
    const url = el("input", "w-full rounded-lg border border-stone px-2 py-1.5 text-sm", { placeholder: l.url ?? "YouTube, Vimeo, Instagram or X link", value: this.source });
    const note = el("p", "mt-1 text-xs");
    const cap = el("input", "mt-2 w-full rounded-lg border border-stone px-2 py-1.5 text-xs", { placeholder: l.caption ?? "Caption", value: this.caption });
    const check = () => {
      const found = embedSrc(url.value.trim());
      note.textContent = !url.value.trim() ? "" : found ? `✓ ${found.provider}` : (l.unsupported ?? "Only YouTube, Vimeo, Instagram and X links work.");
      note.className = `mt-1 text-xs ${found ? "text-success" : "text-danger"}`;
    };
    url.oninput = () => { this.source = url.value.trim(); check(); };
    cap.oninput = () => { this.caption = cap.value; };
    if (this.o.readOnly) { url.disabled = true; cap.disabled = true; }
    this.wrap.append(url, note, cap);
    check();
    return this.wrap;
  }
  save() { return { source: this.source, caption: this.caption }; }
  validate(d: any) { return Boolean(embedSrc(d.source)); }
}
