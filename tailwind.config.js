/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        doraemon: {
          blue: '#0096E6',
          'blue-dark': '#0077B8',
          'blue-soft': '#E6F5FE',
          red: '#E53935',
          yellow: '#FFD54F',
          'yellow-soft': '#FFF8E1',
          pink: '#FF6B9D',
          'pink-dark': '#D84B7D',
          'pink-soft': '#FFF0F5',
          dorayaki: '#B45309',
          green: '#16A34A',
          'green-soft': '#ECFDF3',
          cream: '#FFFDF7',
          ink: '#1D3557',
          muted: '#64748B',
          border: '#E2E8F0',
          tiktok: '#161823',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        comic: '0 4px 0 0 rgba(29, 53, 87, 0.14)',
        'comic-blue': '0 4px 0 0 #0077B8',
        'comic-pink': '0 4px 0 0 #D84B7D',
        'comic-yellow': '0 4px 0 0 #D4A017',
        card: '0 6px 20px -4px rgba(29, 53, 87, 0.08)',
      },
    },
  },
  plugins: [],
};
