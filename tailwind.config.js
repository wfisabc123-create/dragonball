/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        manga: ['"Black Han Sans"', '"Noto Sans KR"', 'sans-serif'],
        sans: ['"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        comic: '4px 4px 0px 0px #000000',
        'comic-sm': '2px 2px 0px 0px #000000',
        'comic-lg': '6px 6px 0px 0px #000000',
        'glow-gold': '0 0 24px rgba(255, 184, 0, 0.75)',
        'glow-cyan': '0 0 24px rgba(0, 229, 255, 0.75)',
        'glow-spirit': '0 0 36px rgba(56, 189, 248, 0.95)',
      },
      keyframes: {
        'shake-sm': {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '20%': { transform: 'translate(-4px, 2px)' },
          '40%': { transform: 'translate(4px, -2px)' },
          '60%': { transform: 'translate(-3px, -2px)' },
          '80%': { transform: 'translate(3px, 2px)' },
        },
        'shake-lg': {
          '0%, 100%': { transform: 'translate(0, 0) rotate(0deg)' },
          '15%': { transform: 'translate(-10px, 6px) rotate(-1deg)' },
          '30%': { transform: 'translate(10px, -6px) rotate(1deg)' },
          '45%': { transform: 'translate(-8px, -5px) rotate(-0.8deg)' },
          '60%': { transform: 'translate(8px, 5px) rotate(0.8deg)' },
          '75%': { transform: 'translate(-5px, 3px) rotate(-0.4deg)' },
          '90%': { transform: 'translate(5px, -3px) rotate(0.4deg)' },
        },
        'beat-pop': {
          '0%': { transform: 'scale(0.75)', opacity: '0.5' },
          '40%': { transform: 'scale(1.16)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'impact-pop': {
          '0%': { transform: 'scale(0.3) rotate(-8deg)', opacity: '0' },
          '50%': { transform: 'scale(1.18) rotate(3deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(-2deg)', opacity: '1' },
        },
        'aura-pulse': {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.75' },
          '50%': { transform: 'scale(1.12)', opacity: '1' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'beam-shoot-right': {
          '0%': { transform: 'scaleX(0)', transformOrigin: 'left center', opacity: '0.8' },
          '25%': { transform: 'scaleX(1)', transformOrigin: 'left center', opacity: '1' },
          '100%': { transform: 'scaleX(1)', transformOrigin: 'left center', opacity: '1' },
        },
        'beam-shoot-left': {
          '0%': { transform: 'scaleX(0)', transformOrigin: 'right center', opacity: '0.8' },
          '25%': { transform: 'scaleX(1)', transformOrigin: 'right center', opacity: '1' },
          '100%': { transform: 'scaleX(1)', transformOrigin: 'right center', opacity: '1' },
        },
      },
      animation: {
        'shake-sm': 'shake-sm 0.35s ease-in-out',
        'shake-lg': 'shake-lg 0.55s ease-in-out',
        'beat-pop': 'beat-pop 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
        'impact-pop': 'impact-pop 0.38s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
        'aura-pulse': 'aura-pulse 0.8s ease-in-out infinite',
        'float-slow': 'float-slow 2.2s ease-in-out infinite',
        'beam-right': 'beam-shoot-right 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'beam-left': 'beam-shoot-left 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
