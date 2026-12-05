# Changelog

## 1.0.0 – 2026-12-05

First release.

- Renders form JSON as a Bootstrap 5, Bootstrap 6, Tailwind CSS or plain HTML form.
- Embed code: `<div data-wds-form>` with the form JSON is rendered by itself when the page has loaded; `renderAll()`
  and `get()` for forms added later.
- 21 field types, including page breaks for multi-step forms.
- Validation, conditional fields, steps with a progress bar, and sending as form data or JSON with server errors shown
  at the fields.
- Static HTML with `toHTML()` and server-side validation with `validateValues()`.
- Forms are built with the free online builder at https://webdevsnippets.com/wds-forms.
