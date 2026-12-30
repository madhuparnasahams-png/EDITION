import RegisterServiceWorker from "@/components/RegisterServiceWorker";
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider } from "@/components/ThemeProvider";
import SiteFooter from "@/components/SiteFooter";
import { siteUrl, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Edition: a newsstand for independent creators", template: "%s | Edition" },
  description: "A newsstand that knows you, and learns you, because it trusts your taste. Read and publish articles, audio and video.",
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  icons: {
    // favicon.ico is for browser tabs; the 192px one is what search results pick up.
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: { siteName: SITE_NAME, type: "website", description: SITE_TAGLINE },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f7ed" },
    { media: "(prefers-color-scheme: dark)", color: "#2c2c27" },
  ],
};

// Runs before the page is drawn, so dark-mode readers never see a light flash.
const themeScript = `try{var t=localStorage.getItem('edition-theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`
// Ask for the right paper picture straight away, before the styles have loaded.
+ `try{var d=document.documentElement.classList.contains('dark'),w=matchMedia('(orientation: landscape)').matches,l=document.createElement('link');l.rel='preload';l.as='image';l.fetchPriority='high';l.href='/bg/paper-'+(d?'dark':'light')+'-'+(w?'wide':'tall')+'-v2.webp';document.head.appendChild(l)}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeScript }} />
          <link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Playfair+Display:wght@400;500&family=Lora:wght@400;500&family=Cormorant+Garamond:wght@400;500&family=Special+Elite&family=Caveat:wght@400;500&display=swap" rel="stylesheet" />
        </head>
        <body className="bg-white text-black dark:bg-black dark:text-white transition-colors">
          <ThemeProvider>
            {children}
            <SiteFooter />
            <RegisterServiceWorker />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
