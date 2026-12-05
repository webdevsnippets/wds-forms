# WDS Forms

[![npm](https://img.shields.io/npm/v/wds-forms)](https://www.npmjs.com/package/wds-forms)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A free, open source (MIT) **form renderer**. It turns a form saved as JSON into a Bootstrap 5, Bootstrap 6,
Tailwind CSS or plain HTML form with validation, conditional fields, steps and sending. About 11 KB gzipped, no
dependencies.

**Build your forms visually with the free [WDS Forms builder](https://webdevsnippets.com/wds-forms)**: drag fields,
try the form, then copy the embed code and a ready form handler for PHP, Node.js, ASP.NET Core or Python.

## Quick start: embed code

The builder's **Get code, Embed** gives code like this. The script renders every `data-wds-form` element when the
page has loaded, so you write no script of your own (and it works with a strict Content Security Policy):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css">

<div data-wds-form data-theme="bootstrap5">
  <script type="application/json">
    { "title": "Contact us", "fields": [ … ], "settings": { "action": "/contact" } }
  </script>
</div>

<script src="https://cdn.jsdelivr.net/npm/wds-forms@1/dist/wds-forms.min.js" defer></script>
```

## Render a form from JSON

```html
<div id="contact"></div>
<script src="https://cdn.jsdelivr.net/npm/wds-forms@1/dist/wds-forms.min.js"></script>
<script>
  fetch('/forms/contact.json')
    .then((res) => res.json())
    .then((schema) => WDSForms.render('#contact', schema, { theme: 'bootstrap5' }));
</script>
```

With npm:

```bash
npm install wds-forms
```

```js
import { render } from 'wds-forms';
import 'wds-forms/style.css'; // only for the plain theme

const form = render('#contact', schema, {
  theme: 'tailwind',
  onSubmit: async (values) => {
    const res = await fetch('/api/contact', { method: 'POST', body: JSON.stringify(values) });
    return res.ok; // false shows the error message
  }
});
```

## Features

- **21 field types**: text, email, phone, number, password, website, text area, dropdown (single or multiple),
  radio buttons, checkboxes, checkbox, switch, date, time, file upload, slider, hidden, heading, paragraph, divider
  and page break.
- **Four themes** from the same JSON: Bootstrap 5, Bootstrap 6, Tailwind CSS and plain HTML (styled by
  `wds-forms.css`).
- **Validation**: required, email, URL, phone, min/max, length, pattern, file size and type, with messages you can
  translate. Accessible: `aria-invalid`, messages linked with `aria-describedby`, focus moves to the first error.
- **Conditional fields**: "show this field only when …" with all/any rules (is, is not, contains, is empty, greater
  than, is checked …). Hidden fields are not validated and not sent.
- **Multi-step forms**: page breaks become steps with a progress bar; each step is validated before Next.
- **Sending**: POST or GET to a URL as form data (files included) or JSON, or your own `onSubmit`. The server
  replies `{ "ok": true }`, or status 422 with `{ "errors": { "email": "…" } }` to show messages at the fields.
- **Static HTML**: `toHTML()` gives the form as HTML with browser validation and no JavaScript.
- **Server-side validation** in Node with the same rules: `validateValues(schema, values)`.

## Themes

| Theme | Value | Needs on the page |
| --- | --- | --- |
| Bootstrap 5 | `bootstrap5` | Bootstrap 5 CSS |
| Bootstrap 6 | `bootstrap6` | Bootstrap 6 CSS |
| Tailwind CSS | `tailwind` | Tailwind CSS v4 (with a build, add `@source "../node_modules/wds-forms/dist";`) |
| Plain | `plain` | `wds-forms.min.css` |

## The JSON format

```json
{
  "title": "Contact us",
  "fields": [
    { "id": "f1", "type": "text", "name": "name", "label": "Name", "required": true, "width": 6 },
    { "id": "f2", "type": "email", "name": "email", "label": "Email", "required": true, "width": 6 },
    {
      "id": "f3", "type": "select", "name": "topic", "label": "Topic", "placeholder": "Choose…",
      "options": [{ "label": "Sales", "value": "sales" }, { "label": "Support", "value": "support" }]
    },
    {
      "id": "f4", "type": "text", "name": "order", "label": "Order number",
      "showIf": { "rules": [{ "field": "topic", "op": "eq", "value": "support" }] }
    },
    { "id": "f5", "type": "textarea", "name": "message", "label": "Message", "rows": 5, "maxLength": 2000 }
  ],
  "settings": { "action": "/api/contact", "submitText": "Send", "successMessage": "Thanks, we will reply soon." }
}
```

Field settings: `id`, `type`, `name`, `label`, `placeholder`, `help`, `value` (default), `required`, `disabled`,
`readonly`, `options`, `multiple`, `inline`, `min`, `max`, `step`, `minLength`, `maxLength`, `pattern`,
`patternMessage`, `accept`, `maxSize` (MB), `rows`, `width` (3, 4, 6, 8, 9 or 12 of 12), `text`, `level`, `showIf`,
`className`, `autocomplete`.

Form settings: `action`, `method` (`post`/`get`), `submitAs` (`form`/`json`), `submitText`, `resetText`, `nextText`,
`prevText`, `successMessage`, `errorMessage`, `showProgress`, `buttonAlign` (`start`/`center`/`end`).

## API

```js
WDSForms.renderAll();        // renders [data-wds-form] elements (runs by itself in the CDN build)
WDSForms.get(element);       // the form object of an embedded form

const form = WDSForms.render(target, schema, options);
form.getValues();            // { name: 'Ann', topic: 'sales', … } (hidden conditional fields are left out)
form.setValues({ name: 'Ann' });
form.validate();             // true / false, shows the messages
form.setErrors({ email: 'Already registered.' });
form.next(); form.prev(); form.goTo(0);
await form.submit();
form.reset();
form.on('change' | 'step' | 'submit' | 'success' | 'error' | 'invalid' | 'reset', (detail) => {});
form.destroy();
// the same events bubble up the page as DOM events: wdsf:success, wdsf:error, …

WDSForms.toHTML(schema, { theme: 'tailwind', standalone: true });
WDSForms.validate(schema, values); // { email: 'Enter a valid email address.' } (works in Node)
```

Render options: `theme`, `messages` (your texts), `onSubmit`, `headers` (for example an anti-forgery token),
`resetOnSuccess` (default `true`), `values` (initial values), `idPrefix`.

## Browser support

Current Chrome, Edge, Firefox and Safari. Bootstrap 6 itself needs Chrome/Edge 130+, Firefox 132+ or Safari 18+.

## Development

```bash
npm install
npm run dev        # a rendered example form at http://localhost:5173
npm test           # unit tests (Vitest)
npm run e2e        # browser tests (Playwright, installed Microsoft Edge)
npm run build
```

## License

MIT © [WebDevSnippets](https://webdevsnippets.com). The visual form builder at
[webdevsnippets.com/wds-forms](https://webdevsnippets.com/wds-forms) is a free online tool and not part of this
package.
