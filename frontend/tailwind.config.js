/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#111827',
        canvas: '#e4e7ec',
        panel: '#e9ecf1',
        soft: '#cfd4dc',
        chip: '#d3d8e1',
        brand: { DEFAULT: '#1e3a9f', dark: '#0f1f66' },
      },
    },
  },
  plugins: [],
};
