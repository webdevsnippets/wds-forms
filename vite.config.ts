import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
const define = { __WDS_FORMS_VERSION__: JSON.stringify(pkg.version) };

// Two builds:
//  - default: ES module + UMD for bundlers and Node (npm "import"/"require")
//  - "iife":  single minified file for <script> tags / CDN, exposes window.WDSForms
export default defineConfig(({ mode }) => {
  if (mode === 'iife') {
    return {
      define,
      build: {
        emptyOutDir: false,
        sourcemap: true,
        lib: {
          entry: 'src/global.ts',
          name: 'WDSForms',
          formats: ['iife'],
          fileName: () => 'wds-forms.min.js',
          cssFileName: 'wds-forms.min'
        },
        rollupOptions: { output: { exports: 'default' } }
      }
    };
  }
  return {
    define,
    build: {
      sourcemap: true,
      lib: {
        entry: 'src/index.ts',
        name: 'WDSForms',
        formats: ['es', 'umd'],
        fileName: (format) => (format === 'es' ? 'wds-forms.js' : 'wds-forms.umd.cjs'),
        cssFileName: 'wds-forms.min'
      }
    }
  };
});
