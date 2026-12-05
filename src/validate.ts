/** Field validation and conditional visibility, without the DOM (so they also work on a server in Node). */
import type { Condition, ConditionRule, Field, FormSchema, FormValue, FormValues } from './types';
import { hasValue } from './markup';

export const MESSAGES = {
  required: 'This field is required.',
  requiredCheck: 'Please check this box.',
  requiredChoice: 'Please choose an option.',
  requiredFile: 'Please choose a file.',
  email: 'Enter a valid email address.',
  url: 'Enter a valid web address, starting with http:// or https://.',
  tel: 'Enter a valid phone number.',
  number: 'Enter a number.',
  min: 'Enter {min} or more.',
  max: 'Enter {max} or less.',
  minDate: 'Choose {min} or later.',
  maxDate: 'Choose {max} or earlier.',
  minLength: 'Enter at least {min} characters.',
  maxLength: 'Enter at most {max} characters.',
  pattern: 'The value is not in the expected format.',
  fileSize: 'Each file must be {max} MB or smaller.',
  fileType: 'This file type is not allowed.',
  step: 'Step {n} of {total}',
  sending: 'Sending…',
  success: 'Thank you! Your form has been sent.',
  error: 'The form could not be sent. Please try again.',
  fixErrors: 'Please correct the highlighted fields.'
};

export type Messages = typeof MESSAGES;

const fill = (text: string, values: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_m, key: string) => String(values[key] ?? ''));

export function isEmpty(value: FormValue | undefined): boolean {
  return value === undefined || value === null || value === '' || value === false || (Array.isArray(value) && value.length === 0);
}

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const TEL = /^\+?[\d\s().-]{5,20}$/;

function validUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function matchesAccept(file: File, accept: string): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return accept
    .split(',')
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => (rule.startsWith('.') ? name.endsWith(rule) : rule.endsWith('/*') ? type.startsWith(rule.slice(0, -1)) : type === rule));
}

/** The error message for a value, or null when it is valid. */
export function validateValue(field: Field, value: FormValue | undefined, messages: Messages = MESSAGES): string | null {
  if (!hasValue(field) || field.type === 'hidden') return null;
  if (isEmpty(value)) {
    if (!field.required) return null;
    if (field.type === 'checkbox' || field.type === 'switch') return messages.requiredCheck;
    if (field.type === 'radio' || field.type === 'checkboxes' || field.type === 'select') return messages.requiredChoice;
    if (field.type === 'file') return messages.requiredFile;
    return messages.required;
  }
  if (field.type === 'file') {
    const files = (Array.isArray(value) ? value : []) as unknown[];
    for (const file of files) {
      if (!(file && typeof file === 'object' && 'name' in file)) continue;
      const f = file as File;
      if (field.maxSize && f.size > field.maxSize * 1024 * 1024) return fill(messages.fileSize, { max: field.maxSize });
      if (field.accept && !matchesAccept(f, field.accept)) return messages.fileType;
    }
    return null;
  }
  if (typeof value === 'boolean' || Array.isArray(value)) return null;
  const text = String(value);
  switch (field.type) {
    case 'email':
      if (!EMAIL.test(text)) return messages.email;
      break;
    case 'url':
      if (!validUrl(text)) return messages.url;
      break;
    case 'tel':
      if (!TEL.test(text)) return messages.tel;
      break;
    case 'number':
    case 'range': {
      const n = Number(text);
      if (text.trim() === '' || Number.isNaN(n)) return messages.number;
      if (field.min !== undefined && field.min !== '' && n < Number(field.min)) return fill(messages.min, { min: field.min });
      if (field.max !== undefined && field.max !== '' && n > Number(field.max)) return fill(messages.max, { max: field.max });
      break;
    }
    case 'date':
    case 'time':
      // ISO dates (YYYY-MM-DD) and times (HH:MM) sort as text
      if (field.min && text < String(field.min)) return fill(messages.minDate, { min: field.min });
      if (field.max && text > String(field.max)) return fill(messages.maxDate, { max: field.max });
      break;
  }
  const length = [...text].length;
  if (field.minLength && length < field.minLength) return fill(messages.minLength, { min: field.minLength });
  if (field.maxLength && length > field.maxLength) return fill(messages.maxLength, { max: field.maxLength });
  if (field.pattern) {
    let re: RegExp | null = null;
    try {
      re = new RegExp(`^(?:${field.pattern})$`, 'u');
    } catch {
      re = null; // a broken pattern is ignored
    }
    if (re && !re.test(text)) return field.patternMessage || messages.pattern;
  }
  return null;
}

function ruleMatches(rule: ConditionRule, value: FormValue | undefined): boolean {
  const expected = rule.value ?? '';
  const list = Array.isArray(value) ? (value as unknown[]).map((v) => (v && typeof v === 'object' && 'name' in v ? (v as File).name : String(v))) : null;
  const text = value === undefined || value === null ? '' : list ? list.join(',') : String(value);
  switch (rule.op) {
    case 'eq':
      return list ? list.includes(expected) : text === expected;
    case 'neq':
      return list ? !list.includes(expected) : text !== expected;
    case 'contains':
      return list ? list.includes(expected) : text.toLowerCase().includes(expected.toLowerCase());
    case 'notContains':
      return list ? !list.includes(expected) : !text.toLowerCase().includes(expected.toLowerCase());
    case 'empty':
      return isEmpty(value);
    case 'notEmpty':
      return !isEmpty(value);
    case 'gt':
      return text !== '' && Number(text) > Number(expected);
    case 'lt':
      return text !== '' && Number(text) < Number(expected);
    case 'checked':
      return value === true || (list !== null && list.length > 0);
    case 'unchecked':
      return !(value === true || (list !== null && list.length > 0));
    default:
      return true;
  }
}

/** True when the condition matches the values (an empty condition always matches). */
export function evaluateCondition(condition: Condition | undefined, values: FormValues): boolean {
  const rules = condition?.rules?.filter((r) => r && r.field) ?? [];
  if (!rules.length) return true;
  const results = rules.map((rule) => ruleMatches(rule, values[rule.field]));
  return condition?.logic === 'any' ? results.some(Boolean) : results.every(Boolean);
}

/**
 * Which fields are shown for these values. A field whose condition looks at a hidden field sees an empty value, so
 * chains of conditions settle in a few passes.
 */
export function visibleFields(schema: FormSchema, values: FormValues): Set<string> {
  let visible = new Set(schema.fields.map((f) => f.id));
  for (let pass = 0; pass < 5; pass++) {
    const seen: FormValues = {};
    for (const f of schema.fields) if (f.name && visible.has(f.id) && hasValue(f)) seen[f.name] = values[f.name] ?? null;
    const next = new Set(schema.fields.filter((f) => evaluateCondition(f.showIf, seen)).map((f) => f.id));
    if (next.size === visible.size && [...next].every((id) => visible.has(id))) return next;
    visible = next;
  }
  return visible;
}

/**
 * Validates submitted values against the schema (for example on the server, in Node). Fields hidden by their
 * conditions are skipped. Returns the errors by field name; an empty object means the values are valid.
 */
export function validateValues(schema: FormSchema, values: FormValues, messages: Partial<Messages> = {}): Record<string, string> {
  const m = { ...MESSAGES, ...messages };
  const visible = visibleFields(schema, values);
  const errors: Record<string, string> = {};
  for (const field of schema.fields) {
    if (!field.name || !visible.has(field.id)) continue;
    const error = validateValue(field, values[field.name], m);
    if (error) errors[field.name] = error;
  }
  return errors;
}
