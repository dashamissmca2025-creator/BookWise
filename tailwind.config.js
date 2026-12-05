/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          forest: 'var(--color-brand-forest)',
          'forest-deep': 'var(--color-brand-forest-deep)',
          sage: 'var(--color-brand-sage)',
          olive: 'var(--color-brand-olive)',
        },
        surface: {
          ivory: 'var(--color-surface-ivory)',
          warm: 'var(--color-surface-warm)',
          white: 'var(--color-surface-white)',
          sand: 'var(--color-surface-sand)',
        },
        ink: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
        },
        border: {
          soft: 'var(--color-border-soft)',
        },
        accent: {
          gold: 'var(--color-accent-gold)',
        },
        status: {
          success: 'var(--color-status-success)',
          error: 'var(--color-status-error)',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 10px -2px rgba(24, 41, 31, 0.06)',
        card: '0 1px 4px rgba(24, 41, 31, 0.05)',
        drawer: '0 12px 32px rgba(24, 41, 31, 0.14)',
      },
      borderRadius: {
        editorial: '6px',
      },
    },
  },
  plugins: [],
};
