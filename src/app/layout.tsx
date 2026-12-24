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
  title: 'WorshipFlow — Lirik Rohani & Presentasi Ibadah ala EasyWorship',
  description:
    'Web presentasi lirik rohani modern ala EasyWorship dengan background animasi, pencarian lirik online & lokal, editor lirik live, dan layar proyektor terpisah tanpa tampilan operator.',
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
    >
      <body className="antialiased bg-[#070a10] text-slate-100 selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
