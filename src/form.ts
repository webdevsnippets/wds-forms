/** The live form: renders a schema, validates, shows and hides conditional fields, runs steps and sends the data. */
import type { Field, FormSchema, FormValue, FormValues, ThemeName } from './types';
import { buttonsHtml, columnHtml, esc, fieldId, hasValue, headerMarkup, splitSteps } from './markup';
import { getTheme, type Theme } from './themes';
import { MESSAGES, validateValue, visibleFields, type Messages } from './validate';

export interface RenderOptions {
  theme?: ThemeName | Theme;
  /** Prefix of the element ids; each form gets a unique one by default. */
  idPrefix?: string;
  /** Your own texts for the validation and status messages. */
  messages?: Partial<Messages>;
  /**
   * Called with the values instead of sending the form to settings.action. Return (or resolve) false to show
   * the error message; throw to show the error message.
   */
  onSubmit?: (values: FormValues, form: WDSForm) => unknown;
  /** Extra request headers (for example an anti-forgery token) when the form is sent to settings.action. */
  headers?: Record<string, string>;
  /** Clear the form after it was sent (default true). */
  resetOnSuccess?: boolean;
  /** Initial values by field name. */
  values?: FormValues;
}

type EventName = 'change' | 'step' | 'submit' | 'success' | 'error' | 'invalid' | 'reset';
type Handler = (detail: Record<string, unknown>) => unknown;

interface Entry {
  field: Field;
  col: HTMLElement | null;
  inputs: (HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement)[];
  error: HTMLElement | null;
  step: number;
  touched: boolean;
}

let counter = 0;

export class WDSForm {
  readonly element: HTMLFormElement;
  readonly schema: FormSchema;
  readonly theme: Theme;
  private options: RenderOptions;
  private messages: Messages;
  private entries = new Map<string, Entry>();
  private steps: { title?: string; fields: Field[] }[];
  private stepEls: HTMLElement[] = [];
  private current = 0;
  private visible = new Set<string>();
  private submitted = false;
  private sending = false;
  private resetting = false;
  private handlers = new Map<EventName, Set<Handler>>();
  private cleanup: (() => void)[] = [];
  private createdForm: boolean;
  private originalHtml = '';

  constructor(target: HTMLElement | string, schema: FormSchema, options: RenderOptions = {}) {
    const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
    if (!el) throw new Error(`[WDS Forms] Element not found: ${String(target)}`);
    this.schema = normalizeSchema(schema);
    this.options = options;
    this.theme = getTheme(options.theme);
    this.messages = { ...MESSAGES, ...(options.messages ?? {}) };
    this.steps = splitSteps(this.schema.fields).filter((s, _i, all) => s.fields.length || all.length === 1);
    const doc = el.ownerDocument;
    this.createdForm = el.tagName !== 'FORM';
    if (this.createdForm) {
      this.element = doc.createElement('form');
      el.append(this.element);
    } else {
      this.element = el as HTMLFormElement;
      this.originalHtml = el.innerHTML;
    }
    this.render(options.idPrefix ?? `wdsf${++counter}-`);
    if (options.values) this.setValues(options.values);
    this.refresh();
    this.showStep(0, false);
  }

  /** The number of steps (1 for a form without page breaks). */
  get stepCount(): number {
    return this.steps.length;
  }

  /** The index of the step that is shown. */
  get step(): number {
    return this.current;
  }

  private render(idPrefix: string): void {
    const t = this.theme;
    const form = this.element;
    const s = this.schema.settings ?? {};
    form.noValidate = true;
    if (t.form) form.classList.add(...t.form.split(' '));
    form.classList.add('wdsf');
    form.setAttribute('data-wdsf-theme', t.name);
    if (s.action) form.action = s.action;
    form.method = s.method === 'get' ? 'get' : 'post';
    const multi = this.steps.length > 1;
    const markup = { idPrefix, live: true };
    let html = headerMarkup(this.schema, t);
    if (multi && s.showProgress !== false) {
      html += `<div class="${esc(t.stepCount)}" data-wdsf-count aria-live="polite"></div>`;
      html += `<div class="${esc(t.progress)}" role="progressbar" aria-valuemin="0" aria-valuemax="100" data-wdsf-progress><div class="${esc(t.progressBar)}" data-wdsf-bar></div></div>`;
    }
    this.steps.forEach((step, i) => {
      const title = multi && step.title ? `<h3 class="${esc(t.stepTitle)}">${esc(step.title)}</h3>` : '';
      html += `<div data-wdsf-step="${i}" tabindex="-1"${multi ? ` role="group" aria-label="${esc(step.title || this.fill(this.messages.step, { n: i + 1, total: this.steps.length }))}"` : ''}>${title}<div class="${esc(t.row)}">${step.fields.map((f) => columnHtml(f, t, markup)).join('')}</div></div>`;
    });
    html += `<div class="${esc(t.error)}" role="alert" data-wdsf-message="error" hidden></div>`;
    html += buttonsHtml(this.schema, t, true, multi);
    form.innerHTML = html;
    const success = form.ownerDocument.createElement('div');
    success.className = t.success;
    success.setAttribute('role', 'status');
    success.setAttribute('data-wdsf-message', 'success');
    success.hidden = true;
    form.prepend(success);

    this.stepEls = [...form.querySelectorAll<HTMLElement>('[data-wdsf-step]')];
    this.steps.forEach((step, i) => {
      for (const field of step.fields) {
        if (!hasValue(field) && field.type !== 'heading' && field.type !== 'paragraph' && field.type !== 'divider') continue;
        const id = fieldId(field, markup);
        const col = this.stepEls[i].querySelector<HTMLElement>(`[data-wdsf-field="${cssEscape(field.id)}"]`);
        const scope = col ?? this.stepEls[i];
        const inputs =
          field.type === 'hidden'
            ? ([scope.querySelector<HTMLInputElement>(`#${cssEscape(id)}`)].filter(Boolean) as HTMLInputElement[])
            : [...scope.querySelectorAll<HTMLInputElement>('[data-wdsf-input]')];
        for (const input of inputs) if (field.disabled) input.setAttribute('data-wdsf-disabled', '');
        this.entries.set(field.id, { field, col, inputs, error: col?.querySelector<HTMLElement>('[data-wdsf-error]') ?? null, step: i, touched: false });
      }
    });

    const on = <K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      target.addEventListener(type, fn as EventListener);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener));
    };
    on(form, 'input', (e) => this.onInput(e));
    on(form, 'change', (e) => this.onInput(e));
    on(form, 'focusout', (e) => this.onBlur(e));
    on(form, 'submit', (e) => {
      e.preventDefault();
      void this.submit();
    });
    // a reset button (or form.reset() from outside); resets done by the form itself clean up right away
    on(form, 'reset', () => {
      if (!this.resetting) setTimeout(() => this.afterReset(), 0);
    });
    on(form, 'click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-wdsf-next],[data-wdsf-prev]');
      if (!btn) return;
      e.preventDefault();
      if (btn.hasAttribute('data-wdsf-next')) this.next();
      else this.prev();
    });
  }

  private fill(text: string, values: Record<string, unknown>): string {
    return text.replace(/\{(\w+)\}/g, (_m, key: string) => String(values[key] ?? ''));
  }

  private entryFor(target: EventTarget | null): Entry | undefined {
    const col = (target as HTMLElement | null)?.closest?.('[data-wdsf-field]');
    const id = col?.getAttribute('data-wdsf-field');
    return id ? this.entries.get(id) : undefined;
  }

  private onInput(e: Event): void {
    const entry = this.entryFor(e.target);
    if (!entry) return;
    entry.touched = true;
    if (entry.field.type === 'range') this.updateOutput(entry);
    this.refresh();
    if (this.submitted || entry.error?.hidden === false) this.validateEntry(entry);
    if (entry.field.name) this.emit('change', { name: entry.field.name, value: this.readValue(entry), values: this.getValues() });
  }

  private onBlur(e: FocusEvent): void {
    const entry = this.entryFor(e.target);
    if (!entry || !entry.touched) return;
    // a group: wait until focus leaves the whole group
    if (entry.col && e.relatedTarget instanceof Node && entry.col.contains(e.relatedTarget)) return;
    this.validateEntry(entry);
  }

  private updateOutput(entry: Entry): void {
    const output = entry.col?.querySelector('[data-wdsf-output]');
    if (output) output.textContent = (entry.inputs[0] as HTMLInputElement).value;
  }

  private readValue(entry: Entry): FormValue {
    const { field, inputs } = entry;
    const first = inputs[0];
    if (!first) return null;
    switch (field.type) {
      case 'checkbox':
      case 'switch':
        return (first as HTMLInputElement).checked;
      case 'checkboxes':
        return inputs.filter((i) => (i as HTMLInputElement).checked).map((i) => i.value);
      case 'radio':
        return inputs.find((i) => (i as HTMLInputElement).checked)?.value ?? '';
      case 'select':
        return field.multiple ? [...(first as HTMLSelectElement).selectedOptions].map((o) => o.value) : first.value;
      case 'number':
      case 'range':
        return first.value === '' ? null : Number(first.value);
      case 'file':
        return [...((first as HTMLInputElement).files ?? [])];
      default:
        return first.value;
    }
  }

  private writeValue(entry: Entry, value: FormValue | undefined): void {
    const { field, inputs } = entry;
    const list = Array.isArray(value) ? (value as unknown[]).map(String) : value === undefined || value === null ? [] : [String(value)];
    switch (field.type) {
      case 'checkbox':
      case 'switch':
        (inputs[0] as HTMLInputElement).checked = value === true || list[0] === 'true' || list[0] === '1' || list[0] === 'on';
        break;
      case 'checkboxes':
      case 'radio':
        for (const i of inputs) (i as HTMLInputElement).checked = list.includes(i.value);
        break;
      case 'select':
        for (const o of (inputs[0] as HTMLSelectElement).options) o.selected = list.includes(o.value);
        if (!field.multiple && !list.length && field.placeholder) (inputs[0] as HTMLSelectElement).selectedIndex = 0;
        break;
      case 'file':
        if (!list.length) (inputs[0] as HTMLInputElement).value = '';
        break;
      default:
        if (inputs[0]) inputs[0].value = list[0] ?? '';
        if (field.type === 'range') this.updateOutput(entry);
    }
  }

  /** All values by field name. Fields hidden by a condition are left out. */
  getValues(): FormValues {
    const values: FormValues = {};
    for (const entry of this.entries.values()) {
      const name = entry.field.name;
      if (!name || !hasValue(entry.field) || !this.visible.has(entry.field.id)) continue;
      values[name] = this.readValue(entry);
    }
    return values;
  }

  /** Sets values by field name (fields that are not given keep their value). */
  setValues(values: FormValues): void {
    for (const entry of this.entries.values()) {
      const name = entry.field.name;
      if (name && Object.prototype.hasOwnProperty.call(values, name)) this.writeValue(entry, values[name]);
    }
    this.refresh();
  }

  /** Applies the conditions: hides fields whose condition does not match and disables their inputs. */
  private refresh(): void {
    const all: FormValues = {};
    for (const entry of this.entries.values()) if (entry.field.name && hasValue(entry.field)) all[entry.field.name] = this.readValue(entry);
    this.visible = visibleFields(this.schema, all);
    for (const entry of this.entries.values()) {
      const show = this.visible.has(entry.field.id);
      if (entry.col) entry.col.hidden = !show;
      for (const input of entry.inputs) input.disabled = !show || input.hasAttribute('data-wdsf-disabled');
      if (!show) this.showError(entry, null);
    }
  }

  private showError(entry: Entry, message: string | null): void {
    const invalid = this.theme.invalid ? this.theme.invalid.split(' ') : [];
    for (const input of entry.inputs) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        if (invalid.length) input.classList.add(...invalid);
      } else {
        input.removeAttribute('aria-invalid');
        if (invalid.length) input.classList.remove(...invalid);
      }
    }
    const group = entry.col?.querySelector('fieldset');
    if (group) {
      if (message) group.setAttribute('aria-invalid', 'true');
      else group.removeAttribute('aria-invalid');
    }
    if (entry.error) {
      entry.error.textContent = message ?? '';
      entry.error.hidden = !message;
      const target = group ?? (entry.field.type === 'checkbox' || entry.field.type === 'switch' ? entry.inputs[0] : entry.inputs[0]);
      if (target) {
        const ids = (target.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== entry.error!.id);
        if (message) ids.push(entry.error.id);
        if (ids.length) target.setAttribute('aria-describedby', ids.join(' '));
        else target.removeAttribute('aria-describedby');
      }
    }
  }

  private validateEntry(entry: Entry): string | null {
    if (!this.visible.has(entry.field.id) || !entry.field.name) return null;
    const message = validateValue(entry.field, this.readValue(entry), this.messages);
    this.showError(entry, message);
    return message;
  }

  /** Validates the fields that are shown (of one step, or of the whole form) and shows the messages. */
  validate(step?: number): boolean {
    let firstInvalid: Entry | null = null;
    const errors: Record<string, string> = {};
    for (const entry of this.entries.values()) {
      if (step !== undefined && entry.step !== step) continue;
      const message = this.validateEntry(entry);
      if (message && entry.field.name) {
        errors[entry.field.name] = message;
        firstInvalid ??= entry;
      }
    }
    if (firstInvalid) {
      if (firstInvalid.step !== this.current) this.showStep(firstInvalid.step, false);
      firstInvalid.inputs[0]?.focus();
      this.emit('invalid', { errors });
      return false;
    }
    return true;
  }

  /** The current messages by field name. */
  getErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const entry of this.entries.values()) if (entry.field.name && entry.error && !entry.error.hidden) errors[entry.field.name] = entry.error.textContent ?? '';
    return errors;
  }

  /** Shows messages from your server, by field name. */
  setErrors(errors: Record<string, string>): void {
    let first: Entry | null = null;
    for (const entry of this.entries.values()) {
      const message = entry.field.name ? errors[entry.field.name] : undefined;
      if (message) {
        this.showError(entry, message);
        first ??= entry;
      }
    }
    if (first) {
      if (first.step !== this.current) this.showStep(first.step, false);
      first.inputs[0]?.focus();
    }
  }

  /** Steps that have at least one field shown. */
  private stepHasFields(index: number): boolean {
    return this.steps[index].fields.some((f) => this.visible.has(f.id));
  }

  private showStep(index: number, focus = true): void {
    const total = this.steps.length;
    this.current = Math.max(0, Math.min(total - 1, index));
    this.stepEls.forEach((el, i) => (el.hidden = i !== this.current));
    const form = this.element;
    const last = this.isLastStep();
    const prev = form.querySelector<HTMLElement>('[data-wdsf-prev]');
    const next = form.querySelector<HTMLElement>('[data-wdsf-next]');
    const submit = form.querySelector<HTMLElement>('[data-wdsf-submit]');
    if (prev) prev.hidden = this.current === 0;
    if (next) next.hidden = last;
    if (submit) submit.hidden = !last;
    const count = form.querySelector<HTMLElement>('[data-wdsf-count]');
    if (count) count.textContent = this.fill(this.messages.step, { n: this.current + 1, total });
    const progress = form.querySelector<HTMLElement>('[data-wdsf-progress]');
    const bar = form.querySelector<HTMLElement>('[data-wdsf-bar]');
    if (progress && bar) {
      const percent = Math.round(((this.current + 1) / total) * 100);
      bar.style.width = `${percent}%`;
      progress.setAttribute('aria-valuenow', String(percent));
    }
    if (focus && total > 1) {
      const el = this.stepEls[this.current];
      el.focus({ preventScroll: true });
      const top = form.getBoundingClientRect().top;
      if (top < 0) form.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  private isLastStep(): boolean {
    for (let i = this.current + 1; i < this.steps.length; i++) if (this.stepHasFields(i)) return false;
    return true;
  }

  /** Validates the step and goes to the next one. */
  next(): boolean {
    if (!this.validate(this.current)) return false;
    let i = this.current + 1;
    while (i < this.steps.length - 1 && !this.stepHasFields(i)) i++;
    if (i >= this.steps.length) return false;
    this.showStep(i);
    this.emit('step', { index: this.current });
    return true;
  }

  prev(): void {
    let i = this.current - 1;
    while (i > 0 && !this.stepHasFields(i)) i--;
    if (i < 0) return;
    this.showStep(i);
    this.emit('step', { index: this.current });
  }

  /** Shows a step without validating. */
  goTo(index: number): void {
    this.showStep(index);
    this.emit('step', { index: this.current });
  }

  private message(kind: 'success' | 'error', text: string | null): void {
    const el = this.element.querySelector<HTMLElement>(`[data-wdsf-message="${kind}"]`);
    if (!el) return;
    el.innerHTML = text ? this.theme.alert(esc(text)) : '';
    el.hidden = !text;
  }

  /** Validates and sends the form (to onSubmit or settings.action). Resolves true when it was sent. */
  async submit(): Promise<boolean> {
    if (this.sending) return false;
    if (!this.isLastStep()) {
      this.next();
      return false;
    }
    this.submitted = true;
    this.message('error', null);
    this.message('success', null);
    if (!this.validate()) {
      this.message('error', this.messages.fixErrors);
      return false;
    }
    const values = this.getValues();
    if (this.emit('submit', { values }) === false) return false;
    const settings = this.schema.settings ?? {};
    const button = this.element.querySelector<HTMLButtonElement>('[data-wdsf-submit]');
    const label = button?.innerHTML ?? '';
    this.sending = true;
    this.element.setAttribute('aria-busy', 'true');
    if (button) {
      button.disabled = true;
      button.textContent = this.messages.sending;
    }
    try {
      let response: unknown = null;
      if (this.options.onSubmit) {
        response = await this.options.onSubmit(values, this);
        if (response === false) throw new Error('onSubmit returned false');
      } else if (settings.action) {
        response = await this.send(settings.action, settings.method === 'get' ? 'get' : 'post', settings.submitAs === 'json', values);
      }
      this.message('success', settings.successMessage || this.messages.success);
      this.emit('success', { values, response });
      if (this.options.resetOnSuccess !== false) {
        this.clearInputs();
        this.afterReset(true); // keeps the thank-you message
      }
      return true;
    } catch (error) {
      this.message('error', settings.errorMessage || this.messages.error);
      this.emit('error', { values, error });
      return false;
    } finally {
      this.sending = false;
      this.element.removeAttribute('aria-busy');
      if (button) {
        button.disabled = false;
        button.innerHTML = label;
      }
    }
  }

  private async send(action: string, method: 'get' | 'post', json: boolean, values: FormValues): Promise<unknown> {
    const headers: Record<string, string> = { Accept: 'application/json', ...(this.options.headers ?? {}) };
    let url = action;
    let body: BodyInit | undefined;
    if (method === 'get') {
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(this.element)) if (typeof value === 'string') params.append(key, value);
      url += (url.includes('?') ? '&' : '?') + params.toString();
    } else if (json) {
      headers['Content-Type'] = 'application/json';
      const data: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(values)) data[key] = Array.isArray(value) && value.some((v) => typeof v === 'object') ? (value as File[]).map((f) => f.name) : value;
      body = JSON.stringify(data);
    } else {
      body = new FormData(this.element);
    }
    const res = await fetch(url, { method: method.toUpperCase(), headers, body, credentials: 'same-origin' });
    const type = res.headers.get('content-type') ?? '';
    const data = type.includes('json') ? await res.json().catch(() => null) : await res.text().catch(() => null);
    if (!res.ok) {
      // { errors: { name: "message" } } from the server is shown at the fields
      const errors = data && typeof data === 'object' ? (data as { errors?: unknown }).errors : null;
      if (errors && typeof errors === 'object' && !Array.isArray(errors)) this.setErrors(errors as Record<string, string>);
      throw new Error(`HTTP ${res.status}`);
    }
    return data;
  }

  /** Clears the form back to its default values. */
  reset(): void {
    this.clearInputs();
    this.afterReset();
  }

  private clearInputs(): void {
    this.resetting = true;
    try {
      this.element.reset();
    } finally {
      this.resetting = false;
    }
  }

  private afterReset(keepMessage = false): void {
    this.submitted = false;
    for (const entry of this.entries.values()) {
      entry.touched = false;
      this.showError(entry, null);
      if (entry.field.type === 'range') this.updateOutput(entry);
    }
    if (!keepMessage) {
      this.message('success', null);
      this.message('error', null);
    }
    this.refresh();
    this.showStep(0, false);
    this.emit('reset', {});
  }

  /** Listens to change, step, submit, success, error, invalid or reset. Returns a function that stops listening. */
  on(event: EventName, handler: Handler): () => void {
    let set = this.handlers.get(event);
    if (!set) this.handlers.set(event, (set = new Set()));
    set.add(handler);
    return () => set!.delete(handler);
  }

  private emit(event: EventName, detail: Record<string, unknown>): unknown {
    let result: unknown;
    for (const handler of this.handlers.get(event) ?? []) {
      const r = handler(detail);
      if (r === false) result = false;
    }
    this.element.dispatchEvent(new CustomEvent(`wdsf:${event}`, { detail, bubbles: true }));
    return result;
  }

  /** Removes the form (or restores the <form> element it was rendered into). */
  destroy(): void {
    for (const fn of this.cleanup.splice(0)) fn();
    this.handlers.clear();
    if (this.createdForm) this.element.remove();
    else this.element.innerHTML = this.originalHtml;
  }
}

export function cssEscape(value: string): string {
  return typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/[^\w-]/g, (c) => `\\${c}`);
}

/** Fills in ids and names that are missing, so hand-written JSON works too. */
export function normalizeSchema(schema: FormSchema): FormSchema {
  const copy: FormSchema = JSON.parse(JSON.stringify(schema ?? { fields: [] }));
  copy.fields = Array.isArray(copy.fields) ? copy.fields.filter((f) => f && typeof f === 'object' && f.type) : [];
  const ids = new Set<string>();
  copy.fields.forEach((f, i) => {
    if (!f.id || ids.has(f.id)) f.id = f.name && !ids.has(f.name) ? f.name : `field${i + 1}`;
    ids.add(f.id);
    if (hasValue(f) && !f.name) f.name = f.id;
  });
  return copy;
}

/** Renders a form from a schema into an element (a container, or a <form>). */
export function render(target: HTMLElement | string, schema: FormSchema, options?: RenderOptions): WDSForm {
  return new WDSForm(target, schema, options);
}
