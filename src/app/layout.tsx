import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Playfair_Display, Montserrat, Inter } from 'next/font/google';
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

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Worshell — Lirik Rohani & Presentasi Ibadah',
  description:
    'Web presentasi lirik rohani modern untuk tim multimedia gereja dengan background animasi, pencarian lirik, editor live, dan layar proyektor terpisah.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${playfair.variable} ${montserrat.variable} ${inter.variable} dark`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-slate-50 text-slate-900 dark:bg-[#070a10] dark:text-slate-100 selection:bg-amber-500/30 selection:text-amber-950 dark:selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
