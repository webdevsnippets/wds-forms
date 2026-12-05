/**
 * Class names per CSS framework. Every class is written out in full (no string building), so Tailwind's scanner
 * finds them in the built files too.
 */
import type { ThemeName } from './types';

export type CheckKind = 'checkbox' | 'radio' | 'switch';
export type Align = 'start' | 'center' | 'end';

export interface Theme {
  name: ThemeName;
  label: string;
  form: string;
  title: string;
  description: string;
  row: string;
  /** Column classes for the widths 3, 4, 6, 8, 9 and 12 (of 12). */
  col: Record<number, string>;
  /** Wrapper around label + control + help of a normal field. */
  field: string;
  labelClass: string;
  required: string;
  input: string;
  select: string;
  textarea: string;
  file: string;
  range: string;
  /** Bootstrap 6 puts range inputs in a wrapper. */
  rangeWrap: string;
  rangeValue: string;
  group: string;
  legend: string;
  options: string;
  optionsInline: string;
  /** One checkbox, radio or switch with its label (and, for a single checkbox, help and feedback in `extra`). */
  check(kind: CheckKind, input: string, label: string, extra?: string, inline?: boolean): string;
  checkInput: Record<CheckKind, string>;
  help: string;
  feedback: string;
  invalid: string;
  heading: string;
  paragraph: string;
  divider: string;
  buttons: Record<Align, string>;
  submit: string;
  secondary: string;
  progress: string;
  progressBar: string;
  stepTitle: string;
  stepCount: string;
  success: string;
  error: string;
  /** Wraps the text of a success or error message. */
  alert(text: string): string;
}

const bootstrap5: Theme = {
  name: 'bootstrap5',
  label: 'Bootstrap 5',
  form: '',
  title: 'h3 mb-2',
  description: 'text-body-secondary mb-4',
  row: 'row g-3',
  col: { 3: 'col-12 col-md-3', 4: 'col-12 col-md-4', 6: 'col-12 col-md-6', 8: 'col-12 col-md-8', 9: 'col-12 col-md-9', 12: 'col-12' },
  field: '',
  labelClass: 'form-label',
  required: 'text-danger',
  input: 'form-control',
  select: 'form-select',
  textarea: 'form-control',
  file: 'form-control',
  range: 'form-range',
  rangeWrap: '',
  rangeValue: 'badge text-bg-secondary ms-2',
  group: '',
  legend: 'form-label fs-6',
  options: '',
  optionsInline: '',
  check(kind, input, label, extra = '', inline = false) {
    const cls = kind === 'switch' ? 'form-check form-switch' : inline ? 'form-check form-check-inline' : 'form-check';
    return `<div class="${cls}">${input}${label}${extra}</div>`;
  },
  checkInput: { checkbox: 'form-check-input', radio: 'form-check-input', switch: 'form-check-input' },
  help: 'form-text',
  feedback: 'invalid-feedback d-block',
  invalid: 'is-invalid',
  heading: 'h5 mb-0 mt-2',
  paragraph: 'text-body-secondary mb-0',
  divider: 'my-2',
  buttons: { start: 'd-flex flex-wrap gap-2 mt-4', center: 'd-flex flex-wrap gap-2 mt-4 justify-content-center', end: 'd-flex flex-wrap gap-2 mt-4 justify-content-end' },
  submit: 'btn btn-primary',
  secondary: 'btn btn-outline-secondary',
  progress: 'progress mb-4',
  progressBar: 'progress-bar',
  stepTitle: 'h5 mb-3',
  stepCount: 'small text-body-secondary mb-1',
  success: 'alert alert-success',
  error: 'alert alert-danger mt-3',
  alert: (text) => text
};

const bootstrap6: Theme = {
  name: 'bootstrap6',
  label: 'Bootstrap 6',
  form: '',
  title: 'h3 mb-2',
  description: 'fg-secondary mb-5',
  row: 'row g-5',
  col: { 3: 'col-12 md:col-3', 4: 'col-12 md:col-4', 6: 'col-12 md:col-6', 8: 'col-12 md:col-8', 9: 'col-12 md:col-9', 12: 'col-12' },
  field: 'form-field',
  labelClass: 'form-label',
  required: 'fg-danger',
  input: 'form-control',
  select: 'form-control',
  textarea: 'form-control',
  file: 'form-control',
  range: 'form-range-input',
  rangeWrap: 'form-range',
  rangeValue: 'badge theme-secondary ms-2',
  group: 'form-group',
  legend: 'form-label fs-md',
  options: 'vstack gap-3',
  optionsInline: 'd-flex flex-wrap gap-5',
  check(kind, input, label, extra = '') {
    if (kind === 'switch') return `<div class="form-field"><div class="switch">${input}</div>${label}${extra}</div>`;
    return `<div class="form-field">${input}${label}${extra}</div>`;
  },
  checkInput: { checkbox: 'check', radio: 'radio', switch: '' },
  help: 'form-text',
  feedback: 'invalid-feedback d-block',
  invalid: 'is-invalid',
  heading: 'h5 mb-0 mt-3',
  paragraph: 'fg-secondary mb-0',
  divider: 'my-3',
  buttons: { start: 'd-flex flex-wrap gap-3 mt-6', center: 'd-flex flex-wrap gap-3 mt-6 justify-content-center', end: 'd-flex flex-wrap gap-3 mt-6 justify-content-end' },
  submit: 'btn-solid theme-primary',
  secondary: 'btn-outline theme-secondary',
  progress: 'progress mb-6',
  progressBar: 'progress-bar',
  stepTitle: 'h5 mb-4',
  stepCount: 'fs-sm fg-secondary mb-2',
  success: 'alert theme-success',
  error: 'alert theme-danger mt-5',
  alert: (text) => `<p class="mb-0">${text}</p>`
};

const TW_INPUT =
  'block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/30';

const tailwind: Theme = {
  name: 'tailwind',
  label: 'Tailwind CSS',
  form: '',
  title: 'text-2xl font-semibold tracking-tight text-gray-900 mb-1',
  description: 'text-sm text-gray-600 mb-6',
  row: 'grid grid-cols-12 gap-x-4 gap-y-5',
  col: { 3: 'col-span-12 md:col-span-3', 4: 'col-span-12 md:col-span-4', 6: 'col-span-12 md:col-span-6', 8: 'col-span-12 md:col-span-8', 9: 'col-span-12 md:col-span-9', 12: 'col-span-12' },
  field: '',
  labelClass: 'mb-1.5 block text-sm font-medium text-gray-900',
  required: 'text-red-600',
  input: TW_INPUT,
  select: TW_INPUT,
  textarea: TW_INPUT,
  file: 'block w-full text-sm text-gray-700 file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100',
  range: 'w-full accent-indigo-600',
  rangeWrap: '',
  rangeValue: 'ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-700',
  group: '',
  legend: 'mb-1.5 block text-sm font-medium text-gray-900',
  options: 'space-y-2',
  optionsInline: 'flex flex-wrap gap-x-6 gap-y-2',
  check(kind, input, label, extra = '') {
    return `<div class="flex items-start gap-2.5">${kind === 'switch' ? input : `<div class="flex h-5 items-center">${input}</div>`}<div class="text-sm">${label}${extra}</div></div>`;
  },
  checkInput: {
    checkbox: 'size-4 rounded border-gray-300 accent-indigo-600',
    radio: 'size-4 border-gray-300 accent-indigo-600',
    switch:
      'relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-gray-300 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-4 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-indigo-600 checked:before:translate-x-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
  },
  help: 'mt-1.5 text-sm text-gray-500',
  feedback: 'mt-1.5 text-sm text-red-600',
  invalid: '',
  heading: 'mt-2 text-base font-semibold text-gray-900',
  paragraph: 'text-sm text-gray-600',
  divider: 'my-1 border-gray-200',
  buttons: { start: 'mt-6 flex flex-wrap gap-3', center: 'mt-6 flex flex-wrap justify-center gap-3', end: 'mt-6 flex flex-wrap justify-end gap-3' },
  submit:
    'inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60',
  secondary: 'inline-flex items-center justify-center rounded-md bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-gray-300 ring-inset hover:bg-gray-50',
  progress: 'mb-6 h-2 w-full overflow-hidden rounded-full bg-gray-200',
  progressBar: 'h-full rounded-full bg-indigo-600 transition-all',
  stepTitle: 'mb-4 text-lg font-semibold text-gray-900',
  stepCount: 'mb-1.5 text-sm text-gray-500',
  success: 'rounded-md bg-green-50 p-4 text-sm text-green-800 ring-1 ring-green-600/20 ring-inset',
  error: 'mt-4 rounded-md bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-600/20 ring-inset',
  alert: (text) => text
};

/** No framework: the wdsf-* classes are styled by wds-forms.css. */
const plain: Theme = {
  name: 'plain',
  label: 'Plain HTML',
  form: 'wdsf-form',
  title: 'wdsf-title',
  description: 'wdsf-description',
  row: 'wdsf-row',
  col: { 3: 'wdsf-col wdsf-col-3', 4: 'wdsf-col wdsf-col-4', 6: 'wdsf-col wdsf-col-6', 8: 'wdsf-col wdsf-col-8', 9: 'wdsf-col wdsf-col-9', 12: 'wdsf-col' },
  field: 'wdsf-field',
  labelClass: 'wdsf-label',
  required: 'wdsf-req',
  input: 'wdsf-input',
  select: 'wdsf-input wdsf-select',
  textarea: 'wdsf-input',
  file: 'wdsf-file',
  range: 'wdsf-range',
  rangeWrap: '',
  rangeValue: 'wdsf-range-value',
  group: 'wdsf-group',
  legend: 'wdsf-label',
  options: 'wdsf-options',
  optionsInline: 'wdsf-options wdsf-inline',
  check(kind, input, label, extra = '') {
    return `<div class="wdsf-check${kind === 'switch' ? ' wdsf-switch' : ''}">${input}<div>${label}${extra}</div></div>`;
  },
  checkInput: { checkbox: 'wdsf-check-input', radio: 'wdsf-check-input', switch: 'wdsf-switch-input' },
  help: 'wdsf-help',
  feedback: 'wdsf-feedback',
  invalid: 'wdsf-invalid',
  heading: 'wdsf-heading',
  paragraph: 'wdsf-paragraph',
  divider: 'wdsf-divider',
  buttons: { start: 'wdsf-buttons', center: 'wdsf-buttons wdsf-center', end: 'wdsf-buttons wdsf-end' },
  submit: 'wdsf-btn wdsf-btn-primary',
  secondary: 'wdsf-btn',
  progress: 'wdsf-progress',
  progressBar: 'wdsf-progress-bar',
  stepTitle: 'wdsf-step-title',
  stepCount: 'wdsf-step-count',
  success: 'wdsf-alert wdsf-success',
  error: 'wdsf-alert wdsf-error',
  alert: (text) => text
};

export const THEMES: Record<ThemeName, Theme> = { bootstrap5, bootstrap6, tailwind, plain };

export function getTheme(name: ThemeName | Theme | undefined): Theme {
  if (name && typeof name === 'object') return name;
  return THEMES[name ?? 'bootstrap5'] ?? bootstrap5;
}

/** Nearest supported column width. */
export function colWidth(width: number | undefined): number {
  const w = Number(width) || 12;
  return [3, 4, 6, 8, 9, 12].reduce((best, n) => (Math.abs(n - w) < Math.abs(best - w) ? n : best), 12);
}

/** Links that make a theme work on a page (used by the builder preview and the standalone HTML). */
export const THEME_ASSETS: Record<ThemeName, { css?: string[]; js?: string[] }> = {
  bootstrap5: { css: ['https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css'] },
  bootstrap6: { css: ['https://cdn.jsdelivr.net/npm/bootstrap@6.0.0-alpha.1/dist/css/bootstrap.min.css'] },
  tailwind: { js: ['https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4'] },
  plain: {}
};
