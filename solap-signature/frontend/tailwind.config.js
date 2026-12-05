/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0E1B2C', 900: '#0A1421', 800: '#13243A', 700: '#1B3150', 600: '#2A4468' },
        gold: { DEFAULT: '#C8A45D', light: '#E3CD97', dark: '#9E7E3C' },
        cream: { DEFAULT: '#F7F3EA', dark: '#EDE6D6' },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(14,27,44,.06), 0 8px 24px rgba(14,27,44,.08)',
      },
      maxWidth: { site: '1240px' },
    },
  },
  plugins: [],
};
