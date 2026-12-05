// Entry for the <script> / CDN build: window.WDSForms.render(...), WDSForms.toHTML(...).
// Forms written as <div data-wds-form> are rendered by themselves when the page has loaded.
import './styles/wds-forms.css';
import { WDSForm, render, normalizeSchema } from './form';
import { renderAll, getForm } from './auto';
import { toHTML } from './markup';
import { THEMES } from './themes';
import { MESSAGES, validateValues } from './validate';

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => renderAll(), { once: true });
  else renderAll();
}

export default {
  version: __WDS_FORMS_VERSION__,
  render,
  renderAll,
  get: getForm,
  toHTML,
  validate: validateValues,
  normalizeSchema,
  WDSForm,
  themes: THEMES,
  messages: MESSAGES
};
