// src/app/layout.jsx
import "./globals.css";

export const metadata = {
  title: { default: "TERM — Total Enterprise Risk Manager", template: "%s · TERM" },
  description: "Total Enterprise Risk Manager",
  robots: { index: false, follow: false },
  appleWebApp: { title: "TERM", statusBarStyle: "black-translucent" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f2440",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
