// src/components/Logo.jsx
import Image from "next/image";

// SWISSNOR · Total Enterprise Risk Manager.
// The logo has navy and dark text, so on dark backgrounds (inverted) it sits on a white plate.
export function Logo({ inverted = false }) {
  return (
    <span className={`inline-flex items-center ${inverted ? "rounded-lg bg-white px-2.5 py-1.5 shadow-sm" : ""}`}>
      <Image
        src="/swissnor-logo.png"
        alt="SWISSNOR – Total Enterprise Risk Manager"
        width={540}
        height={131}
        priority
        className="h-8 w-auto sm:h-9"
      />
    </span>
  );
}
