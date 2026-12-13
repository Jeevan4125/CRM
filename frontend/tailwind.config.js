/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 
          50: '#f4f7fb',
          100: '#eaf0f8',
          200: '#d3dfee',
          300: '#afc3dc',
          400: '#7da3c7',
          500: '#4d7db0',
          600: '#315d8d',
          700: '#294d76',
          800: '#243f62',
          900: '#213a51'
        }
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06)'
      }
    }
  },
  plugins: []
};
