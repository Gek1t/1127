import type { Metadata } from "next";
import "./globals.css";
import "./club.css";
import "./engineering-ui.css";
import "./editorial-theme.css";

export const metadata: Metadata = {
  title: "IOT COMPETE CLUB · 物联网社",
  description: "连接想法，一起造出真实作品。西交利物浦大学物联网社项目、活动与美赛组队平台。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=window.location.hash;if(window.location.pathname==="/"&&(!h||h==="#home")&&window.scrollY<=48&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.edIntroBoot="pending";window.setTimeout(function(){delete document.documentElement.dataset.edIntroBoot;},1600);}}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
