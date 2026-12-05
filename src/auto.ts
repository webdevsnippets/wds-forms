/**
 * Renders the forms written into a page as
 *   <div data-wds-form data-theme="bootstrap5"><script type="application/json">{ …form JSON… }</script></div>
 * The CDN build does this by itself when the page has loaded, so a form needs no script of its own.
 */
import { WDSForm, type RenderOptions } from './form';
import type { FormSchema, ThemeName } from './types';

const rendered = new WeakMap<Element, WDSForm>();

/** Renders every [data-wds-form] element below root that has not been rendered yet. */
export function renderAll(root: ParentNode = document, options: RenderOptions = {}): WDSForm[] {
  const forms: WDSForm[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('[data-wds-form]')) {
    if (rendered.has(el)) continue;
    const script = el.querySelector<HTMLScriptElement>('script[type="application/json"]');
    if (!script) continue;
    let schema: FormSchema;
    try {
      schema = JSON.parse(script.textContent ?? '') as FormSchema;
    } catch (error) {
      console.error('[WDS Forms] The form JSON is not valid:', error);
      continue;
    }
    script.remove();
    const theme = (el.getAttribute('data-theme') as ThemeName | null) ?? options.theme;
    const form = new WDSForm(el, schema, { ...options, theme });
    rendered.set(el, form);
    forms.push(form);
  }
  return forms;
}

/** The form rendered into an element by renderAll(), for example to listen to its events. */
export function getForm(target: Element | string): WDSForm | undefined {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  return el ? rendered.get(el) : undefined;
}
