import type { Metadata, Viewport } from 'next';
import { Baloo_2, Rozha_One, Yatra_One } from 'next/font/google';
import './globals.css';

// Rozha One for display headings, Yatra One for the brand mark, Baloo 2 for UI text
// (rounded and warm, closer to hand-lettered Rajasthani signage than a plain sans).
// All three ship Devanagari glyphs, so Hindi lines render in the same voice.
const display = Rozha_One({
  weight: '400',
  subsets: ['latin', 'devanagari'],
  variable: '--font-display',
});
const brand = Yatra_One({
  weight: '400',
  subsets: ['latin', 'devanagari'],
  variable: '--font-brand',
});
const sans = Baloo_2({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin', 'devanagari'],
  variable: '--font-sans',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: 'AI Kathputli – Live Puppet Show',
  description:
    'Control traditional Rajasthani puppets with your hands and create a live story with an AI storyteller, powered by Agora Conversational AI.',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png' }],
    other: [
      {
        url: '/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full ${display.variable} ${brand.variable} ${sans.variable}`}
    >
      <body className="h-full min-h-screen">{children}</body>
    </html>
  );
}
