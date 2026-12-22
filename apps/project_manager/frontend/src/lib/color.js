// Colour arithmetic for the design tokens: WCAG relative luminance and contrast ratio of "#rrggbb" colours.

/** [r, g, b] in 0–255 from "#rgb" or "#rrggbb"; null when the text is not a hex colour. */
export function parseHex(value) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value || "").trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** WCAG 2.1 relative luminance, 0 (black) to 1 (white). */
export function luminance(value) {
  const rgb = parseHex(value);
  if (!rgb) throw new Error(`not a colour: ${value}`);
  const [r, g, b] = rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two colours, 1 to 21. Body text needs 4.5, large text and graphics 3. */
export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
