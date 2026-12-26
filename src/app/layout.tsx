import type { Metadata } from 'next';
import './globals.css';

const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Caveat:wght@400;500;600&family=Cormorant+Garamond:ital,wght@1,500;1,600&family=Dancing+Script:wght@400;500;600&family=Outfit:wght@400;500;600&family=Playfair+Display:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Quicksand:wght@400;500;600&display=swap';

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
    <html lang="id" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body className="antialiased bg-slate-50 text-slate-900 dark:bg-black dark:text-neutral-100 selection:bg-sky-500/30 selection:text-sky-950 dark:selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
