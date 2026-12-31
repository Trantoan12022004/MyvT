/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        doraemon: {
          blue: '#0096E6',
          'blue-dark': '#0277BD',
          'blue-soft': '#EFF8FF',
          red: '#DC2626',
          yellow: '#F59E0B',
          'yellow-soft': '#FEF3C7',
          pink: '#EC4899',
          'pink-dark': '#DB2777',
          'pink-soft': '#FDF2F8',
          dorayaki: '#B45309',
          green: '#16A34A',
          'green-soft': '#ECFDF5',
          cream: '#F7F9FC',
          ink: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
          tiktok: '#0F172A',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        comic: '0 4px 12px -2px rgba(15, 23, 42, 0.12)',
        'comic-blue': '0 6px 16px -4px rgba(0, 150, 230, 0.30)',
        'comic-pink': '0 6px 16px -4px rgba(236, 72, 153, 0.30)',
        'comic-yellow': '0 4px 12px -2px rgba(245, 158, 11, 0.25)',
        card: '0 4px 14px -4px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};
