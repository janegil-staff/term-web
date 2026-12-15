// src/app/layout.jsx
import "./globals.css";

export const metadata = {
  title: { default: "TERM — Total Enterprise Risk Manager", template: "%s · TERM" },
  description: "Total Enterprise Risk Manager",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
