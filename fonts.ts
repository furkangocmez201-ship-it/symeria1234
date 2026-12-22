import { Inter, Cormorant_Garamond } from 'next/font/google';

export const fontSans = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' });
export const fontDisplay = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});
