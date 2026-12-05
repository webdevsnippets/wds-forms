/** The JSON a form is stored as. The builder edits it, the renderer and toHTML() turn it into a form. */

export type FieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'password'
  | 'url'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkboxes'
  | 'checkbox'
  | 'switch'
  | 'date'
  | 'time'
  | 'file'
  | 'range'
  | 'hidden'
  | 'heading'
  | 'paragraph'
  | 'divider'
  | 'page';

export interface FieldOption {
  label: string;
  value: string;
}

export type RuleOperator = 'eq' | 'neq' | 'contains' | 'notContains' | 'empty' | 'notEmpty' | 'gt' | 'lt' | 'checked' | 'unchecked';

export interface ConditionRule {
  /** The name of the field the rule looks at. */
  field: string;
  op: RuleOperator;
  value?: string;
}

export interface Condition {
  /** "all" (default): every rule must match; "any": one is enough. */
  logic?: 'all' | 'any';
  rules: ConditionRule[];
}

export interface Field {
  /** Unique id inside the form (the builder makes one). */
  id: string;
  type: FieldType;
  /** The name the value is sent under. Input fields need one. */
  name?: string;
  label?: string;
  placeholder?: string;
  /** Help text under the field. */
  help?: string;
  /** Default value: a string, a list for checkboxes and multiple selects, true/false for checkbox and switch. */
  value?: string | string[] | boolean | number;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /** select, radio and checkboxes. */
  options?: FieldOption[];
  /** select and file. */
  multiple?: boolean;
  /** radio and checkboxes: options side by side. */
  inline?: boolean;
  /** number, range, date and time. */
  min?: number | string;
  max?: number | string;
  step?: number;
  minLength?: number;
  maxLength?: number;
  /** A regular expression the whole value must match. */
  pattern?: string;
  patternMessage?: string;
  /** file: allowed types, e.g. "image/*,.pdf". */
  accept?: string;
  /** file: largest size of each file in MB. */
  maxSize?: number;
  /** textarea rows. */
  rows?: number;
  /** Width in a 12 column grid (12 = full width, 6 = half). */
  width?: number;
  /** heading and paragraph text. */
  text?: string;
  /** heading level, 2 to 5. */
  level?: number;
  /** Show the field only when the condition matches. */
  showIf?: Condition;
  /** Extra class names on the field's column. */
  className?: string;
  autocomplete?: string;
}

export interface FormSettings {
  /** Where the form is sent. Without it (and without onSubmit) nothing is sent. */
  action?: string;
  method?: 'post' | 'get';
  /** "form" (default): multipart form data, files included; "json": a JSON body. */
  submitAs?: 'form' | 'json';
  submitText?: string;
  /** A reset button is shown when this is set. */
  resetText?: string;
  nextText?: string;
  prevText?: string;
  successMessage?: string;
  errorMessage?: string;
  /** Multi-step forms: show a progress bar (default true). */
  showProgress?: boolean;
  /** Button alignment. */
  buttonAlign?: 'start' | 'center' | 'end';
}

export interface FormSchema {
  version?: 1;
  title?: string;
  description?: string;
  fields: Field[];
  settings?: FormSettings;
}

export type ThemeName = 'bootstrap5' | 'bootstrap6' | 'tailwind' | 'plain';

export type FormValue = string | string[] | boolean | number | null | File[];
export type FormValues = Record<string, FormValue>;
