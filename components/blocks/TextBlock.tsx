'use client';

import { useEffect, useRef } from 'react';
import { textBlockClass, textBlockHtml } from '@/lib/textBlock';

const FONT_OPTIONS = ['EB Garamond', 'Playfair Display', 'Lora', 'Cormorant Garamond', 'Special Elite', 'Caveat'];

interface TextBlockProps {
  content: {
    text?: string;
    html?: string;
    fontFamily?: string;
    fontSize?: number;
    italic?: boolean;
    dropCap?: 2 | 3;
  };
  onUpdate: (content: any) => void;
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toHex(c: string): string | null {
  if (!c) return null;
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  return null;
}

// Walks the editable DOM and returns only what we allow to be stored (see
// lib/textBlock.ts). The base ink colour is the default, so it is dropped
// (which also lets dark mode show it in the light colour).
function serialize(root: HTMLElement): { html: string; text: string } {
  let html = '';
  let text = '';
  let started = false;
  let afterHeading = false;

  const lineBreak = () => {
    html += '<br>';
    text += '\n';
  };

  const walk = (node: Node, onlyBr: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent || '';
      if (t) {
        html += esc(t);
        text += t;
        started = true;
        afterHeading = false;
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === 'BR') {
      if (onlyBr) return;
      lineBreak();
      started = true;
      afterHeading = false;
      return;
    }

    const children = () => {
      const only = el.childNodes.length === 1;
      el.childNodes.forEach((ch) => walk(ch, only && /^(DIV|P|H[1-6])$/.test(tag)));
    };

    if (/^H[1-6]$/.test(tag)) {
      const h = tag === 'H1' || tag === 'H2' ? 'h2' : 'h3';
      html += `<${h}>`;
      children();
      html += `</${h}>`;
      text += '\n';
      started = true;
      afterHeading = true;
      return;
    }
    if (tag === 'DIV' || tag === 'P') {
      if (started && !afterHeading) lineBreak();
      started = true;
      afterHeading = false;
    }

    const open: string[] = [];
    const close: string[] = [];
    const wrap = (o: string, c: string) => {
      open.push(o);
      close.unshift(c);
    };
    const href = tag === 'A' ? el.getAttribute('href') : null;
    if (href) wrap(`<a href="${esc(href).replace(/"/g, '&quot;')}">`, '</a>');
    if (tag === 'B' || tag === 'STRONG' || el.style.fontWeight === 'bold' || Number(el.style.fontWeight) >= 600) wrap('<b>', '</b>');
    if (tag === 'I' || tag === 'EM' || el.style.fontStyle === 'italic') wrap('<i>', '</i>');
    if (tag === 'U' || el.style.textDecorationLine.includes('underline')) wrap('<u>', '</u>');
    let color = tag === 'FONT' ? toHex(el.getAttribute('color') || '') : toHex(el.style.color);
    if (color === '#000000' || color === '#2c2c27') color = null;
    if (color) wrap(`<span style="color:${color}">`, '</span>');

    html += open.join('');
    children();
    html += close.join('');
  };

  root.childNodes.forEach((ch) => walk(ch, false));
  return { html, text };
}

export default function TextBlock({ content, onUpdate }: TextBlockProps) {
  const ref = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const latest = useRef(content);
  latest.current = content;

  // Uncontrolled after mount: the browser owns the caret and selection.
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = textBlockHtml(content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Remember the last selection inside the editor, because opening the colour
  // picker moves focus away from it.
  useEffect(() => {
    const onSel = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !ref.current) return;
      const r = sel.getRangeAt(0);
      if (ref.current.contains(r.commonAncestorContainer)) savedRange.current = r.cloneRange();
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  const push = () => {
    const el = ref.current;
    if (!el) return;
    const { html, text } = serialize(el);
    if (!text.trim()) el.innerHTML = '';
    onUpdate({ ...latest.current, text: text.trim() ? text : '', html: text.trim() ? html : '' });
  };

  // Puts the selection back (pickers and prompts move focus away), runs one
  // formatting command, then saves.
  const format = (command: string, value?: string, withCss = false) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    document.execCommand('styleWithCSS', false, withCss ? 'true' : 'false');
    document.execCommand(command, false, value);
    push();
  };

  const applyColor = (hex: string) => format('foreColor', hex, true);

  const toggleHeading = (tag: 'h2' | 'h3') => {
    const current = String(document.queryCommandValue('formatBlock')).toLowerCase();
    format('formatBlock', current === tag ? 'div' : tag);
  };

  const addLink = () => {
    const typed = window.prompt('Link address', 'https://')?.trim();
    if (!typed || typed === 'https://') return;
    const url = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    if (!savedRange.current || savedRange.current.collapsed) {
      const safe = esc(url).replace(/"/g, '&quot;');
      format('insertHTML', `<a href="${safe}">${esc(url)}</a>`);
    } else {
      format('createLink', url);
    }
  };

  const tools: { label: string; name: string; run: () => void; className?: string }[] = [
    { label: 'B', name: 'Bold', run: () => format('bold'), className: 'font-bold' },
    { label: 'I', name: 'Italic', run: () => format('italic'), className: 'italic' },
    { label: 'U', name: 'Underline', run: () => format('underline'), className: 'underline' },
    { label: 'Heading', name: 'Heading', run: () => toggleHeading('h2') },
    { label: 'Subheading', name: 'Subheading', run: () => toggleHeading('h3') },
    { label: 'Link', name: 'Add link', run: addLink },
    { label: 'Unlink', name: 'Remove link', run: () => format('unlink') },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
        <select
          value={content.fontFamily || 'EB Garamond'}
          onChange={(e) => onUpdate({ ...content, fontFamily: e.target.value })}
          className="border border-gray-300 dark:border-gray-700 bg-transparent px-2 py-1"
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <input
          type="number"
          value={content.fontSize || 16}
          onChange={(e) => onUpdate({ ...content, fontSize: Number(e.target.value) })}
          className="border border-gray-300 dark:border-gray-700 bg-transparent px-2 py-1 w-16"
          min={10}
          max={72}
        />
        <select
          aria-label="Drop cap"
          value={content.dropCap || ''}
          onChange={(e) => onUpdate({ ...content, dropCap: e.target.value ? Number(e.target.value) : undefined })}
          className="border border-gray-300 dark:border-gray-700 bg-transparent px-2 py-1"
        >
          <option value="">No drop cap</option>
          <option value="2">Drop cap: 2 lines</option>
          <option value="3">Drop cap: 3 lines</option>
        </select>
        {tools.map((t) => (
          <button
            key={t.name}
            type="button"
            aria-label={t.name}
            title={t.name}
            // Keeps the selected words selected while the button is pressed.
            onMouseDown={(e) => e.preventDefault()}
            onClick={t.run}
            className={`border border-black/20 dark:border-white/25 px-2.5 py-1 ${t.className ?? ''}`}
          >
            {t.label}
          </button>
        ))}
        <label className="flex items-center gap-2 text-black dark:text-white">
          <input
            type="color"
            defaultValue="#cc0000"
            onChange={(e) => applyColor(e.target.value)}
            className="w-8 h-8 border border-gray-300 dark:border-gray-700 p-0 cursor-pointer bg-transparent"
          />
          <span className="opacity-60">Select words, then format or colour them</span>
        </label>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder="Write your text here..."
        onInput={push}
        onPaste={(e) => {
          e.preventDefault();
          const t = e.clipboardData.getData('text/plain');
          document.execCommand('insertText', false, t);
        }}
        style={{
          fontFamily: content.fontFamily || 'EB Garamond',
          fontSize: (content.fontSize || 16) / 16 + 'rem',
          fontStyle: content.italic ? 'italic' : 'normal',
        }}
        className={`${textBlockClass(content)} w-full border-b border-black/15 dark:border-white/20 bg-transparent text-black dark:text-white py-2 focus:outline-none focus:border-black dark:focus:border-white transition-colors min-h-[8rem] whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:opacity-40`}
      />
    </div>
  );
}
