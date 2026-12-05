/**
 * Turns the schema into HTML text. The renderer and toHTML() share this, so the live form and the copied code are
 * the same markup.
 */
import type { Field, FieldOption, FormSchema } from './types';
import { THEME_ASSETS, colWidth, getTheme, type Theme } from './themes';

export interface MarkupOptions {
  /** Prefix of the element ids (default "wdsf-"). */
  idPrefix?: string;
  /**
   * true for the live renderer: adds the data-wdsf-* hooks, splits steps and leaves browser validation off.
   * false for static HTML: native validation attributes only, page breaks become headings.
   */
  live?: boolean;
}

export const INPUT_TYPES = new Set(['text', 'email', 'tel', 'number', 'password', 'url', 'date', 'time']);
const LAYOUT_TYPES = new Set(['heading', 'paragraph', 'divider', 'page']);

/** True for fields that hold a value. */
export const hasValue = (field: Field): boolean => !LAYOUT_TYPES.has(field.type);

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

type AttrValue = string | number | boolean | undefined | null;

/** ` name="value"` pairs; false, null, undefined and '' are left out, true becomes a bare attribute. */
export function attrs(map: Record<string, AttrValue>): string {
  let out = '';
  for (const [key, value] of Object.entries(map)) {
    if (value === false || value === null || value === undefined || value === '') continue;
    out += value === true ? ` ${key}` : ` ${key}="${esc(value)}"`;
  }
  return out;
}

const cls = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

export function fieldId(field: Field, options: MarkupOptions): string {
  return `${options.idPrefix ?? 'wdsf-'}${(field.name || field.id).replace(/[^\w-]/g, '_')}`;
}

/** Values selected by default, as strings. */
export function defaultValues(field: Field): string[] {
  const v = field.value;
  if (v === undefined || v === null || v === '') return [];
  return Array.isArray(v) ? v.map(String) : [String(v)];
}

function textBlock(text: string): string {
  return esc(text).replace(/\r?\n/g, '<br>');
}

function labelHtml(field: Field, theme: Theme, id: string, tag = 'label', live = false): string {
  if (!field.label) return '';
  const req = field.required ? ` <span class="${theme.required}" aria-hidden="true">*</span>` : '';
  const forAttr = tag === 'label' ? attrs({ for: id }) : '';
  const extra = field.type === 'range' && live ? ` <output class="${theme.rangeValue}"${attrs({ for: id, 'data-wdsf-output': true })}>${esc(field.value ?? midpoint(field))}</output>` : '';
  return `<${tag}${attrs({ class: tag === 'legend' ? theme.legend : theme.labelClass })}${forAttr}>${esc(field.label)}${req}${extra}</${tag}>`;
}

function midpoint(field: Field): number {
  const min = Number(field.min ?? 0);
  const max = Number(field.max ?? 100);
  return Math.round((min + max) / 2);
}

function helpHtml(field: Field, theme: Theme, id: string): string {
  return field.help ? `<div${attrs({ class: theme.help, id: `${id}-help` })}>${textBlock(field.help)}</div>` : '';
}

function feedbackHtml(theme: Theme, id: string, live: boolean): string {
  return live ? `<div${attrs({ class: theme.feedback, id: `${id}-error`, 'data-wdsf-error': true, hidden: true })}></div>` : '';
}

function describedBy(field: Field, id: string): string | undefined {
  return field.help ? `${id}-help` : undefined;
}

function common(field: Field, id: string, live: boolean) {
  return {
    id,
    name: field.name,
    required: !!field.required,
    disabled: !!field.disabled,
    readonly: !!field.readonly,
    'aria-describedby': describedBy(field, id),
    'data-wdsf-input': live || undefined
  };
}

function controlHtml(field: Field, theme: Theme, id: string, live: boolean): string {
  const base = common(field, id, live);
  const value = defaultValues(field);
  switch (field.type) {
    case 'textarea':
      return `<textarea${attrs({
        class: theme.textarea,
        ...base,
        rows: field.rows ?? 4,
        placeholder: field.placeholder,
        minlength: field.minLength,
        maxlength: field.maxLength
      })}>${esc(value[0] ?? '')}</textarea>`;
    case 'select': {
      const opts = (field.options ?? []).map((o) => `<option${attrs({ value: o.value, selected: value.includes(o.value) })}>${esc(o.label)}</option>`);
      const first = !field.multiple && field.placeholder ? `<option value=""${value.length ? '' : ' selected'}${field.required ? ' disabled' : ''}>${esc(field.placeholder)}</option>` : '';
      const name = field.multiple && field.name ? `${field.name}[]` : field.name;
      return `<select${attrs({ class: theme.select, ...base, name, multiple: !!field.multiple })}>${first}${opts.join('')}</select>`;
    }
    case 'file': {
      const name = field.multiple && field.name ? `${field.name}[]` : field.name;
      return `<input${attrs({ type: 'file', class: theme.file, ...base, name, accept: field.accept, multiple: !!field.multiple, readonly: false })}>`;
    }
    case 'range': {
      const input = `<input${attrs({
        type: 'range',
        class: theme.range,
        ...base,
        min: field.min ?? 0,
        max: field.max ?? 100,
        step: field.step,
        value: value[0] ?? midpoint(field),
        required: false,
        readonly: false
      })}>`;
      return theme.rangeWrap ? `<div class="${theme.rangeWrap}">${input}</div>` : input;
    }
    default:
      return `<input${attrs({
        type: field.type,
        class: theme.input,
        ...base,
        value: value[0],
        placeholder: field.placeholder,
        min: field.min,
        max: field.max,
        step: field.step,
        minlength: field.minLength,
        maxlength: field.maxLength,
        pattern: live ? undefined : field.pattern,
        autocomplete: field.autocomplete
      })}>`;
  }
}

function checkInput(field: Field, theme: Theme, kind: 'checkbox' | 'radio' | 'switch', id: string, live: boolean, option?: FieldOption, index = 0): string {
  const selected = defaultValues(field);
  const single = !option;
  const checked = single ? field.value === true || selected[0] === 'true' || selected[0] === '1' || selected[0] === 'on' : selected.includes(option.value);
  const name = field.type === 'checkboxes' && field.name ? `${field.name}[]` : field.name;
  return `<input${attrs({
    type: kind === 'radio' ? 'radio' : 'checkbox',
    class: theme.checkInput[kind],
    id: single ? id : `${id}-${index}`,
    name,
    value: single ? 'true' : option.value,
    checked,
    // a group is required as a whole (the renderer checks it); native validation can only require radio buttons
    required: single ? !!field.required : field.type === 'radio' && !!field.required && !live,
    disabled: !!field.disabled,
    role: kind === 'switch' ? 'switch' : undefined,
    switch: kind === 'switch' && theme.name === 'bootstrap6',
    'aria-describedby': single ? describedBy(field, id) : undefined,
    'data-wdsf-input': live || undefined
  })}>`;
}

function checkLabel(theme: Theme, forId: string, text: string, required = false): string {
  const cls_ = theme.name === 'bootstrap5' ? 'form-check-label' : theme.name === 'tailwind' ? 'font-medium text-gray-900' : theme.name === 'plain' ? 'wdsf-check-label' : '';
  const req = required ? ` <span class="${theme.required}" aria-hidden="true">*</span>` : '';
  return `<label${attrs({ class: cls_, for: forId })}>${esc(text)}${req}</label>`;
}

/** The inner HTML of one field (without its grid column). */
export function fieldHtml(field: Field, themeOrName: Theme | string = 'bootstrap5', options: MarkupOptions = {}): string {
  const theme = getTheme(themeOrName as Theme);
  const live = !!options.live;
  const id = fieldId(field, options);
  switch (field.type) {
    case 'heading': {
      const level = Math.min(5, Math.max(2, Number(field.level) || 3));
      return `<h${level}${attrs({ class: theme.heading })}>${esc(field.text ?? field.label ?? '')}</h${level}>`;
    }
    case 'paragraph':
      return `<p${attrs({ class: theme.paragraph })}>${textBlock(field.text ?? '')}</p>`;
    case 'divider':
      return `<hr${attrs({ class: theme.divider })}>`;
    case 'page':
      return field.label ? `<h3${attrs({ class: theme.stepTitle })}>${esc(field.label)}</h3>` : `<hr${attrs({ class: theme.divider })}>`;
    case 'hidden':
      return `<input${attrs({ type: 'hidden', id, name: field.name, value: defaultValues(field)[0], 'data-wdsf-input': live || undefined })}>`;
    case 'checkbox':
    case 'switch': {
      const kind = field.type === 'switch' ? 'switch' : 'checkbox';
      const extra = helpHtml(field, theme, id) + feedbackHtml(theme, id, live);
      return theme.check(kind, checkInput(field, theme, kind, id, live), checkLabel(theme, id, field.label ?? '', field.required), extra);
    }
    case 'radio':
    case 'checkboxes': {
      const kind = field.type === 'radio' ? 'radio' : 'checkbox';
      const items = (field.options ?? []).map((o, i) => theme.check(kind, checkInput(field, theme, kind, id, live, o, i), checkLabel(theme, `${id}-${i}`, o.label), '', !!field.inline));
      const list = `<div${attrs({ class: field.inline ? theme.optionsInline : theme.options })}>${items.join('')}</div>`;
      return `<fieldset${attrs({
        class: theme.group,
        id,
        'aria-describedby': describedBy(field, id),
        'data-wdsf-group': live || undefined
      })}>${labelHtml(field, theme, id, 'legend')}${list}${helpHtml(field, theme, id)}${feedbackHtml(theme, id, live)}</fieldset>`;
    }
    default: {
      const inner = labelHtml(field, theme, id, 'label', live) + controlHtml(field, theme, id, live) + helpHtml(field, theme, id) + feedbackHtml(theme, id, live);
      return theme.field ? `<div class="${theme.field}">${inner}</div>` : inner;
    }
  }
}

/** One field in its grid column. */
export function columnHtml(field: Field, theme: Theme, options: MarkupOptions = {}): string {
  if (field.type === 'hidden') return fieldHtml(field, theme, options);
  const live = !!options.live;
  const width = field.type === 'divider' || field.type === 'heading' || field.type === 'page' ? 12 : colWidth(field.width);
  const a = attrs({
    class: cls(theme.col[width], field.className),
    'data-wdsf-field': live ? field.id : undefined,
    'data-wdsf-type': live ? field.type : undefined
  });
  return `<div${a}>${fieldHtml(field, theme, options)}</div>`;
}

/** Splits the fields into steps at each page break. A form without page breaks is one step. */
export function splitSteps(fields: Field[]): { title?: string; fields: Field[] }[] {
  const steps: { title?: string; fields: Field[] }[] = [{ fields: [] }];
  for (const field of fields) {
    if (field.type === 'page') {
      if (steps[steps.length - 1].fields.length || steps.length > 1 || steps[0].title !== undefined) steps.push({ title: field.label, fields: [] });
      else steps[0].title = field.label;
    } else steps[steps.length - 1].fields.push(field);
  }
  return steps;
}

export interface ToHtmlOptions {
  theme?: Theme | string;
  idPrefix?: string;
  /** A whole HTML page with the framework's CSS linked, instead of only the <form>. */
  standalone?: boolean;
  /** Indent the result (default true). */
  pretty?: boolean;
}

const ALIGN = { start: 'start', center: 'center', end: 'end' } as const;

/** Buttons row. */
export function buttonsHtml(schema: FormSchema, theme: Theme, live: boolean, multiStep = false): string {
  const s = schema.settings ?? {};
  const align = ALIGN[s.buttonAlign ?? 'start'] ?? 'start';
  const parts: string[] = [];
  if (multiStep) parts.push(`<button${attrs({ type: 'button', class: theme.secondary, 'data-wdsf-prev': true, hidden: true })}>${esc(s.prevText || 'Back')}</button>`);
  if (multiStep) parts.push(`<button${attrs({ type: 'button', class: theme.submit, 'data-wdsf-next': true })}>${esc(s.nextText || 'Next')}</button>`);
  parts.push(`<button${attrs({ type: 'submit', class: theme.submit, 'data-wdsf-submit': live || undefined, hidden: multiStep })}>${esc(s.submitText || 'Submit')}</button>`);
  if (s.resetText) parts.push(`<button${attrs({ type: 'reset', class: theme.secondary })}>${esc(s.resetText)}</button>`);
  return `<div class="${theme.buttons[align]}">${parts.join('')}</div>`;
}

function headerHtml(schema: FormSchema, theme: Theme): string {
  let out = '';
  if (schema.title) out += `<h2${attrs({ class: theme.title })}>${esc(schema.title)}</h2>`;
  if (schema.description) out += `<p${attrs({ class: theme.description })}>${textBlock(schema.description)}</p>`;
  return out;
}

/** Static HTML of the whole form: copy it into a page, no JavaScript needed. Conditions are not applied. */
export function toHTML(schema: FormSchema, options: ToHtmlOptions = {}): string {
  const theme = getTheme(options.theme as Theme);
  const markup: MarkupOptions = { idPrefix: options.idPrefix, live: false };
  const s = schema.settings ?? {};
  const hasFile = schema.fields.some((f) => f.type === 'file');
  const method = s.method === 'get' ? 'get' : 'post';
  const body = schema.fields.map((f) => columnHtml(f, theme, markup)).join('');
  const form =
    `<form${attrs({ class: theme.form, action: s.action || '#', method, enctype: hasFile && method === 'post' ? 'multipart/form-data' : undefined })}>` +
    headerHtml(schema, theme) +
    `<div class="${theme.row}">${body}</div>` +
    buttonsHtml(schema, theme, false) +
    `</form>`;
  const html = options.pretty === false ? form : indent(form);
  return options.standalone ? standalonePage(html, theme, schema.title) : html;
}

export function headerMarkup(schema: FormSchema, theme: Theme): string {
  return headerHtml(schema, theme);
}

function standalonePage(form: string, theme: Theme, title?: string): string {
  const assets = THEME_ASSETS[theme.name] ?? {};
  const head = [
    ...(assets.css ?? []).map((href) => `  <link rel="stylesheet" href="${esc(href)}">`),
    ...(assets.js ?? []).map((src) => `  <script src="${esc(src)}"></script>`),
    ...(theme.name === 'plain' ? ['  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/wds-forms@1/dist/wds-forms.min.css">'] : [])
  ].join('\n');
  const wrap = theme.name === 'tailwind' ? '<main class="mx-auto max-w-2xl px-4 py-10">' : theme.name === 'plain' ? '<main class="wdsf-page">' : '<main class="container py-5" style="max-width: 760px">';
  return (
    `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${esc(title || 'Form')}</title>\n${head}\n</head>\n<body>\n${wrap}\n` +
    form
      .split('\n')
      .map((line) => (line ? '  ' + line : line))
      .join('\n') +
    `\n</main>\n</body>\n</html>\n`
  );
}

const VOID = new Set(['input', 'hr', 'br', 'img', 'meta', 'link']);
const INLINE = new Set(['label', 'legend', 'option', 'button', 'textarea', 'h2', 'h3', 'h4', 'h5', 'p', 'span', 'output', 'small']);

/** Puts each block element on its own line with two-space indentation (inline elements stay on one line). */
export function indent(html: string): string {
  const tokens = html.match(/<[^>]+>|[^<]+/g) ?? [];
  const lines: string[] = [];
  let depth = 0;
  let line = '';
  let inlineDepth = 0;
  const flush = () => {
    if (line.trim()) lines.push('  '.repeat(depth) + line.trim());
    line = '';
  };
  for (const token of tokens) {
    const m = /^<(\/?)([a-zA-Z0-9]+)/.exec(token);
    if (!m) {
      line += token;
      continue;
    }
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (inlineDepth > 0 || (INLINE.has(tag) && !closing)) {
      if (line && inlineDepth === 0) flush();
      line += token;
      if (INLINE.has(tag) && !VOID.has(tag)) inlineDepth += closing ? -1 : 1;
      if (inlineDepth === 0) flush();
      continue;
    }
    flush();
    if (closing) {
      depth = Math.max(0, depth - 1);
      lines.push('  '.repeat(depth) + token);
    } else {
      lines.push('  '.repeat(depth) + token);
      if (!VOID.has(tag) && !token.endsWith('/>')) depth++;
    }
  }
  flush();
  return lines.join('\n');
}
