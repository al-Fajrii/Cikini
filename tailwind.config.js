/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // 50:25:15:10 Command Ivory-Cyan-Steel-Navy Palette (F0EFE0 - 83D7EA - 4688BD - 304B8E)
        'cmd-ivory': '#F0EFE0',      // 50% Dominant daylight canvas & shell
        'cmd-well': '#F8F7EE',       // Clean recessed input surface
        'cmd-cyan': '#83D7EA',       // 25% Secondary floating HUD card & highlight tint
        'cmd-steel': '#4688BD',      // 15% Tertiary borders, dividers, secondary accents
        'cmd-navy': '#304B8E',       // 10% Primary CTA, active indicators, focus rings
        'ink-primary': '#162238',    // High-contrast primary ink (>= 10.8:1 WCAG AAA)
        'ink-muted': '#334A6E',      // High-contrast secondary ink (>= 8.1:1 WCAG AAA)
        // Semantic map layers
        'hazard-red': '#EF4444',
        'hazard-yellow': '#EAB308',
        'safe-emerald': '#10B981',
      },
      fontFamily: {
        sans: ['"Fira Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Fira Code"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        tactical: '0 10px 28px rgba(22, 34, 56, 0.16)',
        'navy-glow': '0 6px 20px rgba(48, 75, 142, 0.32)',
      },
    },
  },
  plugins: [],
};
