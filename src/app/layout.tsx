import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito, IBM_Plex_Mono, Shantell_Sans } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { site } from "@/lib/site";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const gabarito = Gabarito({
  variable: "--font-gabarito",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

/** For notes written on a picture (AnnotatedOutput), so only the pages that have one fetch it. */
const shantell = Shantell_Sans({
  variable: "--font-shantell",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: `${site.name}: ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#ffffff" },
  ],
};

/**
 * Runs before first paint so the page never flashes the wrong theme.
 * The course is designed in daylight; the dark theme is there for people who ask for it.
 */
const themeScript = `(function(){var t="light";try{if(localStorage.getItem("setpoint:theme")==="dark")t="dark"}catch(e){}document.documentElement.dataset.theme=t})()`;

/** Whether scrollbars take up room here, as they do with a mouse. globals.css gives those a look of their own. */
const scrollbarScript = `(function(){var d=document.createElement("div");d.style.cssText="position:absolute;visibility:hidden;overflow:scroll;width:60px;height:60px";document.body.appendChild(d);if(d.offsetWidth>d.clientWidth)document.documentElement.dataset.scrollbars="classic";d.remove()})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} ${gabarito.variable} ${plexMono.variable} ${shantell.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: scrollbarScript }} />
        {children}
      </body>
    </html>
  );
}
