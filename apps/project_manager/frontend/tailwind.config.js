/** Colours, shape and depth come from the design tokens (src/styles/tokens.css): a re-brand or a theme is one file. */
const token = (name) => `var(--pm-${name})`;

export default {
  content: ["./src/**/*.{vue,js}", "../../*/frontend/src/**/*.{vue,js}", "../../*/frontend/pm-module.js"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: token("primary"), hover: token("primary-hover"), soft: token("primary-soft") },
        "on-primary": token("on-primary"),
        accent: { DEFAULT: token("accent"), soft: token("accent-soft") },
        ink: { DEFAULT: token("ink"), soft: token("ink-soft"), muted: token("muted"), subtle: token("subtle") },
        line: { DEFAULT: token("border"), strong: token("border-strong") },
        surface: { DEFAULT: token("surface"), muted: token("surface-muted") },
        canvas: token("background"),
        success: { DEFAULT: token("success"), soft: token("success-soft") },
        warning: { DEFAULT: token("warning"), soft: token("warning-soft") },
        danger: { DEFAULT: token("danger"), soft: token("danger-soft") },
        "on-danger": token("on-danger"),
        info: { DEFAULT: token("info"), soft: token("info-soft") },
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Segoe UI"', "system-ui", "-apple-system", "Roboto", '"Helvetica Neue"', "Arial",
          "sans-serif"],
      },
      borderRadius: { md: token("radius-sm"), lg: token("radius-md"), xl: token("radius-lg") },
      boxShadow: { card: token("shadow-sm"), pop: token("shadow-lg") },
    },
  },
};
