import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, normalizeSchema, toHTML, validateValue, validateValues, evaluateCondition, visibleFields, MESSAGES, renderAll, getForm } from '../src/index';
import type { Field, FormSchema } from '../src/types';
import sample from '../examples/sample-form.json';

const schema = (fields: Partial<Field>[], extra: Partial<FormSchema> = {}): FormSchema =>
  normalizeSchema({ fields: fields.map((f, i) => ({ id: `f${i}`, type: 'text', ...f })) as Field[], ...extra });

const host = () => {
  document.body.innerHTML = '<div id="host"></div>';
  return document.getElementById('host')!;
};

describe('toHTML', () => {
  const s = schema([
    { type: 'text', name: 'name', label: 'Name <b>', required: true, width: 6 },
    { type: 'select', name: 'topic', label: 'Topic', placeholder: 'Choose…', options: [{ label: 'A', value: 'a' }], value: 'a' },
    { type: 'radio', name: 'kind', label: 'Kind', inline: true, options: [{ label: 'One', value: '1' }, { label: 'Two', value: '2' }] },
    { type: 'checkbox', name: 'terms', label: 'I agree', required: true },
    { type: 'switch', name: 'news', label: 'News', value: true },
    { type: 'range', name: 'level', label: 'Level', min: 0, max: 10 },
    { type: 'page', label: 'Second' },
    { type: 'file', name: 'cv', label: 'CV', multiple: true }
  ], { title: 'Hello', settings: { submitText: 'Go', resetText: 'Clear' } });

  it('Bootstrap 5 markup', () => {
    const html = toHTML(s, { theme: 'bootstrap5', idPrefix: '', pretty: false });
    expect(html).toContain('<form action="#" method="post" enctype="multipart/form-data">');
    expect(html).toContain('<div class="col-12 col-md-6">');
    expect(html).toContain('Name &#60;b&#62; <span class="text-danger" aria-hidden="true">*</span>');
    expect(html).toContain('<select class="form-select" id="topic" name="topic">');
    expect(html).toContain('<option value="a" selected>A</option>');
    expect(html).toContain('<div class="form-check form-check-inline"><input type="radio" class="form-check-input" id="kind-0" name="kind" value="1">');
    expect(html).toContain('<div class="form-check form-switch"><input type="checkbox" class="form-check-input" id="news" name="news" value="true" checked role="switch">');
    expect(html).toContain('name="cv[]"');
    expect(html).toContain('<h3 class="h5 mb-3">Second</h3>');
    expect(html).toContain('<button type="submit" class="btn btn-primary">Go</button>');
    expect(html).toContain('<button type="reset" class="btn btn-outline-secondary">Clear</button>');
    expect(html).not.toContain('data-wdsf');
  });

  it('Bootstrap 6 markup uses the new classes', () => {
    const html = toHTML(s, { theme: 'bootstrap6', idPrefix: '', pretty: false });
    expect(html).toContain('<div class="col-12 md:col-6">');
    expect(html).toContain('<div class="form-field">');
    expect(html).toContain('<select class="form-control"');
    expect(html).toContain('<input type="checkbox" class="check" id="terms"');
    expect(html).toContain('<div class="switch"><input type="checkbox" id="news" name="news" value="true" checked role="switch" switch></div>');
    expect(html).toContain('<div class="form-range"><input type="range" class="form-range-input"');
    expect(html).toContain('<fieldset class="form-group" id="kind">');
    expect(html).toContain('btn-solid theme-primary');
    expect(html).not.toMatch(/form-select|form-check|btn-primary/);
  });

  it('Tailwind and plain markup', () => {
    expect(toHTML(s, { theme: 'tailwind' })).toContain('grid grid-cols-12');
    expect(toHTML(s, { theme: 'tailwind' })).toContain('col-span-12 md:col-span-6');
    const plain = toHTML(s, { theme: 'plain' });
    expect(plain).toContain('class="wdsf-form"');
    expect(plain).toContain('wdsf-col wdsf-col-6');
  });

  it('standalone page links the framework', () => {
    const page = toHTML(s, { theme: 'bootstrap6', standalone: true });
    expect(page).toMatch(/^<!DOCTYPE html>/);
    expect(page).toContain('bootstrap@6.0.0-alpha.1/dist/css/bootstrap.min.css');
    expect(page).toContain('<title>Hello</title>');
    expect(toHTML(s, { theme: 'tailwind', standalone: true })).toContain('@tailwindcss/browser@4');
  });

  it('indents block elements and keeps inline ones on one line', () => {
    const html = toHTML(schema([{ name: 'a', label: 'A' }]), { theme: 'bootstrap5' });
    const lines = html.split('\n');
    expect(lines[0]).toBe('<form action="#" method="post">');
    expect(lines).toContain('      <label class="form-label" for="wdsf-a">A</label>');
    expect(lines[lines.length - 1]).toBe('</form>');
  });
});

describe('validation', () => {
  const f = (props: Partial<Field>) => ({ id: 'x', name: 'x', type: 'text', ...props }) as Field;

  it('required by type', () => {
    expect(validateValue(f({ required: true }), '')).toBe(MESSAGES.required);
    expect(validateValue(f({ type: 'checkbox', required: true }), false)).toBe(MESSAGES.requiredCheck);
    expect(validateValue(f({ type: 'checkboxes', required: true }), [])).toBe(MESSAGES.requiredChoice);
    expect(validateValue(f({ type: 'file', required: true }), [])).toBe(MESSAGES.requiredFile);
    expect(validateValue(f({}), '')).toBeNull();
  });

  it('formats', () => {
    expect(validateValue(f({ type: 'email' }), 'a@b')).toBe(MESSAGES.email);
    expect(validateValue(f({ type: 'email' }), 'a@b.co')).toBeNull();
    expect(validateValue(f({ type: 'url' }), 'javascript:alert(1)')).toBe(MESSAGES.url);
    expect(validateValue(f({ type: 'url' }), 'https://x.org')).toBeNull();
    expect(validateValue(f({ type: 'tel' }), 'abc')).toBe(MESSAGES.tel);
    expect(validateValue(f({ type: 'tel' }), '+90 (212) 555-12-12')).toBeNull();
  });

  it('numbers, dates, lengths and patterns', () => {
    expect(validateValue(f({ type: 'number', min: 2 }), 1)).toBe('Enter 2 or more.');
    expect(validateValue(f({ type: 'number', max: 5 }), 6)).toBe('Enter 5 or less.');
    expect(validateValue(f({ type: 'date', min: '2026-01-01' }), '2025-12-31')).toBe('Choose 2026-01-01 or later.');
    expect(validateValue(f({ minLength: 3 }), 'ab')).toBe('Enter at least 3 characters.');
    expect(validateValue(f({ maxLength: 2 }), 'abc')).toBe('Enter at most 2 characters.');
    expect(validateValue(f({ pattern: '[A-Z]{2}\\d{2}' }), 'AB12')).toBeNull();
    expect(validateValue(f({ pattern: '[A-Z]{2}\\d{2}', patternMessage: 'Like AB12' }), 'AB123')).toBe('Like AB12');
    expect(validateValue(f({ pattern: '(' }), 'x')).toBeNull();
  });

  it('files: size and type', () => {
    const file = new File(['x'.repeat(2048)], 'a.png', { type: 'image/png' });
    expect(validateValue(f({ type: 'file', maxSize: 0.001 }), [file])).toBe('Each file must be 0.001 MB or smaller.');
    expect(validateValue(f({ type: 'file', accept: '.pdf' }), [file])).toBe(MESSAGES.fileType);
    expect(validateValue(f({ type: 'file', accept: 'image/*,.pdf' }), [file])).toBeNull();
  });

  it('conditions', () => {
    expect(evaluateCondition({ rules: [{ field: 'a', op: 'eq', value: 'x' }] }, { a: 'x' })).toBe(true);
    expect(evaluateCondition({ rules: [{ field: 'a', op: 'eq', value: 'x' }] }, { a: ['y', 'x'] })).toBe(true);
    expect(evaluateCondition({ rules: [{ field: 'a', op: 'contains', value: 'EL' }] }, { a: 'hello' })).toBe(true);
    expect(evaluateCondition({ rules: [{ field: 'a', op: 'gt', value: '3' }] }, { a: 4 })).toBe(true);
    expect(evaluateCondition({ rules: [{ field: 'a', op: 'checked' }] }, { a: false })).toBe(false);
    expect(evaluateCondition({ logic: 'any', rules: [{ field: 'a', op: 'empty' }, { field: 'b', op: 'notEmpty' }] }, { a: 'x', b: 'y' })).toBe(true);
    expect(evaluateCondition({ rules: [] }, {})).toBe(true);
  });

  it('chains of conditions settle', () => {
    const s = schema([
      { type: 'checkbox', name: 'a' },
      { name: 'b', showIf: { rules: [{ field: 'a', op: 'checked' }] } },
      { name: 'c', showIf: { rules: [{ field: 'b', op: 'notEmpty' }] } }
    ]);
    // b has a value but is hidden, so c is hidden too
    expect([...visibleFields(s, { a: false, b: 'x', c: '' })]).toEqual(['f0']);
    expect([...visibleFields(s, { a: true, b: 'x', c: '' })]).toEqual(['f0', 'f1', 'f2']);
  });

  it('validateValues skips hidden fields (server side)', () => {
    const errors = validateValues(sample as FormSchema, { full_name: '', email: 'x', customer_type: 'private', services: [], terms: 'true' });
    expect(errors).toEqual({ full_name: MESSAGES.required, email: MESSAGES.email, services: MESSAGES.requiredChoice });
    expect(validateValues(sample as FormSchema, { customer_type: 'business' }).company).toBe(MESSAGES.required);
  });
});

describe('normalizeSchema', () => {
  it('fills missing ids and names and drops broken fields', () => {
    const s = normalizeSchema({ fields: [{ type: 'text', label: 'A' }, { type: 'email', name: 'mail' }, null, { label: 'no type' }, { type: 'heading', text: 'H' }] } as unknown as FormSchema);
    expect(s.fields.map((f) => [f.id, f.name])).toEqual([['field1', 'field1'], ['mail', 'mail'], ['field3', undefined]]);
  });
});

describe('render', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('reads and writes values of every kind', () => {
    const form = render(host(), schema([
      { name: 'name', value: 'Ann' },
      { type: 'number', name: 'qty', value: 2 },
      { type: 'select', name: 'tags', multiple: true, options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }], value: ['b'] },
      { type: 'checkboxes', name: 'days', options: [{ label: 'Mo', value: 'mo' }, { label: 'Tu', value: 'tu' }] },
      { type: 'radio', name: 'size', options: [{ label: 'S', value: 's' }, { label: 'M', value: 'm' }], value: 'm' },
      { type: 'switch', name: 'news' },
      { type: 'hidden', name: 'src', value: 'web' },
      { type: 'heading', text: 'Hi' }
    ]));
    expect(form.getValues()).toEqual({ name: 'Ann', qty: 2, tags: ['b'], days: [], size: 'm', news: false, src: 'web' });
    form.setValues({ days: ['tu'], news: true, qty: null, size: 's' });
    expect(form.getValues()).toMatchObject({ days: ['tu'], news: true, qty: null, size: 's' });
    expect(form.element.noValidate).toBe(true);
  });

  it('hides conditional fields, disables their inputs and leaves them out of the values', () => {
    const form = render(host(), schema([
      { type: 'radio', name: 'kind', options: [{ label: 'P', value: 'p' }, { label: 'B', value: 'b' }] },
      { name: 'company', required: true, showIf: { rules: [{ field: 'kind', op: 'eq', value: 'b' }] } }
    ]));
    const col = form.element.querySelector<HTMLElement>('[data-wdsf-field="f1"]')!;
    expect(col.hidden).toBe(true);
    expect(col.querySelector('input')!.disabled).toBe(true);
    expect(form.getValues()).toEqual({ kind: '' });
    expect(form.validate()).toBe(true);
    const b = form.element.querySelector<HTMLInputElement>('input[value="b"]')!;
    b.checked = true;
    b.dispatchEvent(new Event('change', { bubbles: true }));
    expect(col.hidden).toBe(false);
    expect(form.validate()).toBe(false);
    expect(form.getErrors()).toEqual({ company: MESSAGES.required });
    const input = col.querySelector('input')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.classList.contains('is-invalid')).toBe(true);
    expect(input.getAttribute('aria-describedby')).toContain('-error');
  });

  it('runs steps: validates before Next, shows progress', () => {
    const form = render(host(), schema([{ type: 'page', label: 'One' }, { name: 'a', required: true }, { type: 'page', label: 'Two' }, { name: 'b' }]));
    expect(form.stepCount).toBe(2);
    const steps = form.element.querySelectorAll<HTMLElement>('[data-wdsf-step]');
    expect([...steps].map((s) => s.hidden)).toEqual([false, true]);
    expect(form.element.querySelector('[data-wdsf-count]')!.textContent).toBe('Step 1 of 2');
    expect(form.next()).toBe(false);
    form.setValues({ a: 'x' });
    expect(form.next()).toBe(true);
    expect(form.step).toBe(1);
    expect([...steps].map((s) => s.hidden)).toEqual([true, false]);
    expect(form.element.querySelector<HTMLElement>('[data-wdsf-bar]')!.style.width).toBe('100%');
    expect(form.element.querySelector<HTMLElement>('[data-wdsf-submit]')!.hidden).toBe(false);
    form.prev();
    expect(form.step).toBe(0);
  });

  it('submit calls onSubmit with the values and shows the success message', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    const form = render(host(), schema([{ name: 'a', required: true }], { settings: { successMessage: 'Done!' } }), { onSubmit });
    expect(await form.submit()).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(form.element.querySelector('[data-wdsf-message="error"]')!.textContent).toBe(MESSAGES.fixErrors);
    form.setValues({ a: 'x' });
    const success = vi.fn();
    form.on('success', success);
    expect(await form.submit()).toBe(true);
    expect(onSubmit).toHaveBeenCalledWith({ a: 'x' }, form);
    expect(success).toHaveBeenCalled();
    const message = form.element.querySelector<HTMLElement>('[data-wdsf-message="success"]')!;
    expect(message.hidden).toBe(false);
    expect(message.textContent).toBe('Done!');
    expect(form.getValues()).toEqual({ a: '' });
    // the form clears itself, but the thank-you message stays
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(message.hidden).toBe(false);
  });

  it('sends JSON to settings.action and shows server errors at the fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ errors: { email: 'Already registered.' } }), { status: 422, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const form = render(host(), schema([{ type: 'email', name: 'email' }], { settings: { action: '/api/x', submitAs: 'json', errorMessage: 'Nope' } }), { headers: { 'X-Token': 't' } });
    form.setValues({ email: 'a@b.co' });
    expect(await form.submit()).toBe(false);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/x');
    expect(init.method).toBe('POST');
    expect(init.headers['X-Token']).toBe('t');
    expect(JSON.parse(init.body)).toEqual({ email: 'a@b.co' });
    expect(form.getErrors()).toEqual({ email: 'Already registered.' });
    expect(form.element.querySelector('[data-wdsf-message="error"]')!.textContent).toBe('Nope');
    vi.unstubAllGlobals();
  });

  it('uses custom messages and renders into an existing <form>', () => {
    document.body.innerHTML = '<form id="f"><p>old</p></form>';
    const form = render('#f', schema([{ name: 'a', required: true }]), { messages: { required: 'Zorunlu alan.' }, theme: 'plain' });
    expect(form.element.id).toBe('f');
    form.validate();
    expect(form.getErrors()).toEqual({ a: 'Zorunlu alan.' });
    form.destroy();
    expect(document.getElementById('f')!.innerHTML).toBe('<p>old</p>');
  });
});

describe('renderAll', () => {
  it('renders [data-wds-form] elements from their JSON once', () => {
    document.body.innerHTML = `<div id="a" data-wds-form data-theme="plain"><script type="application/json">${JSON.stringify({ fields: [{ id: 'f1', type: 'email', name: 'email', label: 'Email', required: true }] })}</script></div>
      <div id="b" data-wds-form><script type="application/json">{ broken</script></div>`;
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const forms = renderAll();
    expect(forms).toHaveLength(1);
    expect(errors).toHaveBeenCalledOnce();
    errors.mockRestore();
    expect(document.querySelector('#a form [name="email"]')).not.toBeNull();
    expect(document.querySelector('#a script')).toBeNull();
    expect(getForm('#a')).toBe(forms[0]);
    expect(forms[0].theme.name).toBe('plain');
    expect(renderAll()).toHaveLength(0);
  });
});
