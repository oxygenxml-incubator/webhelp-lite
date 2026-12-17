/**
 * Tailwind theme extension of the design tokens.
 *
 * Every entry maps a Tailwind name onto a design token of
 * `styles/design-tokens.css`. A component that uses these names, for example
 * `bg-surface-1`, `text-fg-muted`, `border-line`, or `shadow-e2`, follows every
 * theme with no second class and no `dark:` variant.
 *
 * This is a Tailwind preset, not a full configuration: it holds only
 * `theme.extend`. A consumer lists it under `presets` and gives its own
 * `content` globs (`plugins/webhelp/tailwind.config.cjs`).
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
          50: 'var(--wh-brand-50)',
          100: 'var(--wh-brand-100)',
          200: 'var(--wh-brand-200)',
          300: 'var(--wh-brand-300)',
          400: 'var(--wh-brand-400)',
          500: 'var(--wh-brand-500)',
          600: 'var(--wh-brand-600)',
          700: 'var(--wh-brand-700)',
          800: 'var(--wh-brand-800)',
          900: 'var(--wh-brand-900)',
        },
        surface: {
          0: 'var(--wh-surface-0)',
          1: 'var(--wh-surface-1)',
          2: 'var(--wh-surface-2)',
          inset: 'var(--wh-surface-inset)',
          chrome: 'var(--wh-surface-chrome)',
          'chrome-hover': 'var(--wh-surface-chrome-hover)',
          overlay: 'var(--wh-surface-overlay)',
        },
        fg: {
          DEFAULT: 'var(--wh-text-primary)',
          secondary: 'var(--wh-text-secondary)',
          muted: 'var(--wh-text-muted)',
          inverse: 'var(--wh-text-inverse)',
          chrome: 'var(--wh-text-on-chrome)',
          'chrome-muted': 'var(--wh-text-on-chrome-muted)',
        },
        line: {
          DEFAULT: 'var(--wh-border-default)',
          subtle: 'var(--wh-border-subtle)',
          strong: 'var(--wh-border-strong)',
          chrome: 'var(--wh-border-chrome)',
        },
        link: {
          DEFAULT: 'var(--wh-link)',
          hover: 'var(--wh-link-hover)',
        },
        // Filled controls: anything that paints a brand fill and puts text on it.
        // `bg-brand-600 text-white` fails under a dark theme because the brand
        // ramp inverts; this triple is defined per theme instead. See
        // `skills/webhelp-lite-theme/SKILL.md`.
        control: {
          DEFAULT: 'var(--wh-control-solid-bg)',
          hover: 'var(--wh-control-solid-hover)',
          fg: 'var(--wh-control-solid-text)',
        },
        // The bar a loading skeleton paints. One step off the surface under it in
        // both schemes, so it never reads as a white gap on a dark page.
        skeleton: 'var(--wh-skeleton)',
      },
      boxShadow: {
        e1: 'var(--wh-shadow-1)',
        e2: 'var(--wh-shadow-2)',
        e3: 'var(--wh-shadow-3)',
      },
      borderRadius: {
        xs: 'var(--wh-radius-xs)',
        sm: 'var(--wh-radius-sm)',
        DEFAULT: 'var(--wh-radius-sm)',
        md: 'var(--wh-radius-md)',
        lg: 'var(--wh-radius-lg)',
        pill: 'var(--wh-radius-pill)',
      },
      fontFamily: {
        sans: 'var(--wh-font-sans)',
        mono: 'var(--wh-font-mono)',
      },
      maxWidth: {
        publication: 'var(--wh-shell-max)',
        measure: 'var(--wh-measure)',
      },
      // One breakpoint above every ordinary desktop, for the layout decisions a
      // 4K or ultrawide viewport allows but a 1440p one does not. It is the same
      // 2100px where `styles/reading-scale.css` takes its first type step.
      // Change both together.
      screens: {
        wide: '2100px',
      },
      spacing: {
        header: 'var(--wh-header-height)',
        toolbar: 'var(--wh-toolbar-height)',
        sticky: 'var(--wh-sticky-offset)',
        toc: 'var(--wh-toc-width)',
        minitoc: 'var(--wh-minitoc-width)',
      },
      zIndex: {
        sticky: 'var(--wh-z-sticky)',
        header: 'var(--wh-z-header)',
        drawer: 'var(--wh-z-drawer)',
        backdrop: 'var(--wh-z-backdrop)',
        dialog: 'var(--wh-z-dialog)',
      },
    },
  },
};
