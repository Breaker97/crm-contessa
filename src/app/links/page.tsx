import type { Metadata } from "next";
import { ExternalLink, Globe } from "lucide-react";

function SocialIcon({ badge }: { badge: string }) {
  if (badge === "Instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5"
        aria-hidden="true"
      >
        <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (badge === "TikTok") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="size-5"
        aria-hidden="true"
      >
        <path d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
      </svg>
    );
  }
  if (badge === "WhatsApp") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="size-5"
        aria-hidden="true"
      >
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.76 14.08c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.24.59.82 2.01.89 2.16.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.8 1.32 1.72 2.14 1.18 1.05 2.18 1.38 2.48 1.53.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.27.1 1.75.83 2.05.98.3.15.5.22.57.35.07.12.07.72-.17 1.4Z" />
      </svg>
    );
  }
  return <Globe className="size-5" />;
}

export const metadata: Metadata = {
  title: "Contessa Collection · Official Links",
  description: "Connect with Contessa Collection UAE.",
};

const LINKS = [
  {
    title: "Contessa Collection",
    subtitle: "Instagram · @contessa_collection",
    href: "https://www.instagram.com/contessa_collection/",
    badge: "Instagram",
  },
  {
    title: "Phoenix Contessa",
    subtitle: "Instagram · @phoenix_contessa",
    href: "https://www.instagram.com/phoenix_contessa/",
    badge: "Instagram",
  },
  {
    title: "Contessa TikTok",
    subtitle: "TikTok · @contessa.collection",
    href: "https://www.tiktok.com/@contessa.collection",
    badge: "TikTok",
  },
  {
    title: "Official Online Store",
    subtitle: "Shop Abayas & Dresses · contessacollection.com",
    href: "https://contessacollection.com",
    badge: "Website",
  },
  {
    title: "WhatsApp Support",
    subtitle: "Chat with our Ajman Atelier · +971 56 728 7218",
    href: "https://wa.me/971567287218",
    badge: "WhatsApp",
    highlight: true,
  },
];

export default function PublicLinksPage() {
  return (
    <div className="min-h-dvh bg-[#faf8f5] text-stone-900 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-7">
        <div className="text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/logo.png"
            alt="Contessa Collection"
            className="mx-auto h-16 w-auto"
          />
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-wide text-stone-900">
              CONTESSA COLLECTION
            </h1>
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500 mt-1">
              Ajman · Luxury Abayas &amp; Dresses
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className={`group flex items-center justify-between gap-4 rounded-2xl border p-4 transition-all active:scale-[0.99] ${
                item.highlight
                  ? "border-[#c6972c]/50 bg-[#c6972c]/10 hover:bg-[#c6972c]/15"
                  : "border-[#e7e1d8] bg-white hover:border-[#c6972c]/50 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                    item.highlight
                      ? "bg-[#c6972c] text-white"
                      : "bg-[#faf8f5] text-[#9e7419] border border-[#ece7df]"
                  }`}
                >
                  <SocialIcon badge={item.badge} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-stone-500 truncate">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <ExternalLink className="size-4 text-stone-400 group-hover:text-[#9e7419] shrink-0 transition-colors" />
            </a>
          ))}
        </div>

        <p className="text-center text-[11px] text-stone-400">
          Contessa Collection LLC · United Arab Emirates
        </p>
      </div>
    </div>
  );
}
