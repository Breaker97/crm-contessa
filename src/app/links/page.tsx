import type { Metadata } from "next";
import { ExternalLink, Globe, MessageCircle } from "lucide-react";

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
    title: "WhatsApp Concierge",
    subtitle: "Chat with our Dubai Atelier · +971 56 728 7218",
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
              Dubai · Luxury Abayas &amp; Dresses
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
                  {item.badge === "WhatsApp" ? (
                    <MessageCircle className="size-4" />
                  ) : (
                    <Globe className="size-4" />
                  )}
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
