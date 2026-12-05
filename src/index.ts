import './styles/wds-forms.css';

export { WDSForm, render, normalizeSchema } from './form';
export type { RenderOptions } from './form';
export { renderAll, getForm } from './auto';
export { toHTML, fieldHtml, indent } from './markup';
export type { ToHtmlOptions, MarkupOptions } from './markup';
export { THEMES, THEME_ASSETS, getTheme } from './themes';
export type { Theme } from './themes';
export { MESSAGES, validateValue, validateValues, evaluateCondition, visibleFields } from './validate';
export type { Messages } from './validate';
export type * from './types';

export const version: string = __WDS_FORMS_VERSION__;
