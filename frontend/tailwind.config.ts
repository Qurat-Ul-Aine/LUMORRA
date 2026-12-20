import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: 'var(--token-forest)',
          hover: 'var(--token-forest-hover)',
          active: 'var(--token-forest-active)',
          soft: 'var(--token-forest-soft)',
        },
        sage: {
          DEFAULT: 'var(--token-sage)',
          soft: 'var(--token-sage-soft)',
        },
        blush: {
          DEFAULT: 'var(--token-blush)',
          hover: 'var(--token-blush-hover)',
          soft: 'var(--token-blush-soft)',
        },
        cream: 'var(--token-cream)',
        surface: 'var(--token-white)',
        'surface-subtle': 'var(--token-surface-subtle)',
        'surface-tint': 'var(--token-surface-tint)',
        ink: 'var(--token-ink)',
        muted: 'var(--token-muted)',
        line: 'var(--token-line)',
        success: {
          DEFAULT: 'var(--token-success)',
          soft: 'var(--token-success-soft)',
          border: 'var(--token-success-border)',
        },
        warning: {
          DEFAULT: 'var(--token-warning)',
          soft: 'var(--token-warning-soft)',
          border: 'var(--token-warning-border)',
        },
        error: {
          DEFAULT: 'var(--token-error)',
          soft: 'var(--token-error-soft)',
          border: 'var(--token-error-border)',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--radius-card)',
        input: 'var(--radius-input)',
        chip: 'var(--radius-chip)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        floating: 'var(--shadow-floating)',
      },
      maxWidth: {
        container: '1280px',
        measure: '65ch',
      },
      transitionTimingFunction: {
        lumora: 'var(--ease-lumora)',
      },
    },
  },
};

export default config;
