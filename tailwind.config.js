/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: {
          50: '#f7f8fc',
          100: '#eef1f8',
          200: '#d9e0f0',
          300: '#b4c0dc',
          400: '#8998c4',
          500: '#6a7ab0',
          600: '#556394',
          700: '#464f78',
          800: '#3c435f',
          900: '#353a4d',
        },
        accent: {
          DEFAULT: '#4f6ef7',
          hover: '#3d5ae6',
          muted: '#e8ecff',
        },
      },
      boxShadow: {
        soft: '0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.06)',
        panel: '0 0 0 1px rgba(15, 23, 42, 0.06), 0 12px 40px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
