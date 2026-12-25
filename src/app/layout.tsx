import type { Metadata } from 'next';
import {
  Plus_Jakarta_Sans,
  Playfair_Display,
  Montserrat,
  Poppins,
  Oswald,
  Dancing_Script,
  Pacifico,
  Caveat,
} from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  variable: '--font-montserrat',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

const oswald = Oswald({
  subsets: ['latin'],
  variable: '--font-oswald',
  display: 'swap',
});

const dancingScript = Dancing_Script({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-dancing',
  display: 'swap',
});

const pacifico = Pacifico({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-pacifico',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-caveat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Worshell — Lirik Rohani & Presentasi Ibadah',
  description:
    'Web presentasi lirik rohani modern untuk tim multimedia gereja dengan background animasi, pencarian lirik, editor live, dan layar proyektor terpisah.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${playfair.variable} ${montserrat.variable} ${poppins.variable} ${oswald.variable} ${dancingScript.variable} ${pacifico.variable} ${caveat.variable} dark`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-slate-50 text-slate-900 dark:bg-[#070a10] dark:text-slate-100 selection:bg-amber-500/30 selection:text-amber-950 dark:selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
