import type { Metadata, Viewport } from "next";
import {
  Hind_Siliguri,
  Newsreader,
  Noto_Serif_Bengali,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { ShopProvider } from "@/components/providers/ShopProvider";
import { AppShell } from "@/components/shell/AppShell";
import "@/styles/globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-newsreader",
  display: "swap",
});

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-bn",
  display: "swap",
});

const BASE_PATH =
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "true"
    ? process.env.NEXT_PUBLIC_BASE_PATH || ""
    : "";

export const metadata: Metadata = {
  title: "আমার দোকান — Voice Inventory & Spatial Shop Map",
  description:
    "Zero-learning-curve voice-first spatial inventory, baki khata, and private shop ledger built for Bangladesh.",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  icons: {
    icon: `${BASE_PATH}/icon.svg`,
    apple: `${BASE_PATH}/icon.svg`,
  },
};

export const viewport: Viewport = {
  themeColor: "#1169A8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="bn"
      className={`${hindSiliguri.variable} ${plusJakarta.variable} ${newsreader.variable} ${notoSerifBengali.variable}`}
    >
      <body>
        <ShopProvider>
          <AppShell>{children}</AppShell>
        </ShopProvider>
      </body>
    </html>
  );
}
