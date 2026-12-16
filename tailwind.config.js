/** @type {import('tailwindcss').Config} */
const appFontStack = [
  '"Poppins"',
  'ui-sans-serif',
  'system-ui',
  '-apple-system',
  '"Segoe UI"',
  'sans-serif',
];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Tones are picked at runtime from an object, so keep them always emitted
  safelist: ['bg-pastel-blue', 'bg-pastel-sand', 'bg-pastel-sage', 'bg-pastel-rose'],
  theme: {
    extend: {
      fontFamily: {
        sans: appFontStack,
        mono: appFontStack,
        serif: appFontStack,
      },
      /*
       * Type scale (root = 16px unless the user has a larger browser default).
       * Bumped once globally so dense clinical screens stay legible in a
       * monospaced face: sm = 15px, base = 17px, xs = 13px.
       */
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.45' }],
        sm: ['0.9375rem', { lineHeight: '1.5' }],
        base: ['1.0625rem', { lineHeight: '1.65' }],
        lg: ['1.1875rem', { lineHeight: '1.55' }],
        xl: ['1.375rem', { lineHeight: '1.4' }],
        '2xl': ['1.625rem', { lineHeight: '1.3' }],
        '3xl': ['2rem', { lineHeight: '1.2' }],
        '4xl': ['2.375rem', { lineHeight: '1.15' }],
      },
      colors: {
        /*
         * Brand primitives, verbatim from the pack's `tailwind-colors.json`
         * (`07-design-tokens`). Use these for anything that must match the
         * logo exactly: hints, charts, print headers, brand blocks.
         */
        mp: {
          petrol: {
            DEFAULT: 'var(--mp-petrol-base)',
            dark: 'var(--mp-petrol-dark)',
            active: 'var(--mp-petrol-active)',
            soft: 'var(--mp-petrol-soft)',
          },
          teal: {
            DEFAULT: 'var(--mp-teal-base)',
            aaa: 'var(--mp-teal-aaa)',
            bright: 'var(--mp-teal-bright)',
            soft: 'var(--mp-teal-soft)',
          },
          slate: {
            meta: 'var(--mp-slate-meta)',
            border: 'var(--mp-border)',
            surface: 'var(--mp-surface)',
            paper: 'var(--mp-paper)',
          },
        },
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        muted: 'var(--bg-muted)',
        ink: {
          DEFAULT: 'var(--text-primary)',
          soft: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        pastel: {
          blue: 'var(--pastel-blue)',
          sand: 'var(--pastel-sand)',
          sage: 'var(--pastel-sage)',
          rose: 'var(--pastel-rose)',
        },
        plan: {
          clinic: { rail: 'var(--plan-clinic-rail)', ink: 'var(--plan-clinic-ink)' },
          uni: { rail: 'var(--plan-uni-rail)', ink: 'var(--plan-uni-ink)' },
        },
        hairline: 'var(--border-hairline)',
        line: 'var(--border-subtle)',
        accent: {
          DEFAULT: 'var(--accent-primary)',
          strong: 'var(--accent-strong)',
          soft: 'var(--accent-subtle)',
          /* text-safe variant of the brand green (AA on light surfaces) */
          ink: 'var(--accent-ink)',
        },
        danger: {
          DEFAULT: 'var(--accent-danger)',
          soft: 'var(--accent-danger-bg)',
          line: 'var(--accent-danger-border)',
        },
        warn: {
          soft: 'var(--status-warn-bg)',
          line: 'var(--status-warn-border)',
          ink: 'var(--status-warn-ink)',
        },
        ok: {
          DEFAULT: 'var(--status-ok-ink)',
          soft: 'var(--status-ok-bg)',
        },
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
      },
      maxWidth: {
        reading: '68ch',
        shell: '1140px',
      },
      boxShadow: {
        overlay: '0 8px 24px rgba(15, 45, 58, 0.08), 0 1px 3px rgba(15, 45, 58, 0.06)',
      },
    },
  },
  plugins: [],
};
