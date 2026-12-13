import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Spline_Sans_Mono,
  Noto_Naskh_Arabic,
} from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const splineMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-spline-mono",
  display: "swap",
});

const notoArabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jama'ah Sync — Prayer & Masjid Coordinator",
  description:
    "Zero-lag congregation prayer polls, crowdsourced local masjid timetables, offline Namaz guide, and daily Hadith.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Jama'ah Sync",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#091512",
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var saved = localStorage.getItem('jamaah_sync_theme');
    if (saved === 'emerald' || saved === 'parchment' || saved === 'madinah' || saved === 'kiswah') {
      document.documentElement.dataset.theme = saved;
    } else {
      document.documentElement.dataset.theme = 'emerald';
    }
  } catch (e) {
    document.documentElement.dataset.theme = 'emerald';
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="emerald"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${splineMono.variable} ${notoArabic.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-surface text-on-surface font-body antialiased selection:bg-primary selection:text-on-primary">
        {children}
      </body>
    </html>
  );
}
