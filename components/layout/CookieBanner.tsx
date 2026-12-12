"use client";

import { bindPrepositions } from "@/lib/typography";
import { useState, useEffect } from "react";
import Link from "next/link";

import { consentKey } from "@/lib/analytics/metrika";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try {
      const choice = localStorage.getItem(consentKey);
      dismissed = choice === "yes" || choice === "no";
      if (dismissed) document.cookie = `${consentKey}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
    } catch {
      /* Storage may be disabled. */
    }
    const reopen = () => setVisible(true);
    window.addEventListener("roota-cookie-settings", reopen);
    if (!dismissed) {
      const timer = setTimeout(() => setVisible(true), 0);
      return () => { clearTimeout(timer); window.removeEventListener("roota-cookie-settings", reopen); };
    }
    return () => window.removeEventListener("roota-cookie-settings", reopen);
  }, []);

  function dismiss(choice: "yes" | "no") {
    try {
      localStorage.setItem(consentKey, choice);
      document.cookie = `${consentKey}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
    } catch {
      /* Dismiss for this visit even without storage. */
    }
    if (choice === "no") void fetch("/api/analytics/metrika", { method: "DELETE", keepalive: true }).catch(() => {});
    window.dispatchEvent(new Event("roota-consent"));
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 bg-stone-50/96 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-8">
        <p className="font-body text-caption text-stone-600 leading-relaxed flex-1">
          Корзина использует cookie. Разрешить Яндекс Метрике собирать статистику покупок и записывать действия на витрине и при оформлении?{bindPrepositions(" ")}
          <Link
            href="/cookies"
            className="text-stone-700 border-b border-stone-300 pb-px hover:border-stone-600 transition-colors duration-200"
          >
            Подробнее
          </Link>
        </p>
        <button
          onClick={() => dismiss("yes")}
          className="shrink-0 font-body text-ui tracking-[0.08em] uppercase text-stone-600 border border-stone-300 px-5 py-2 hover:border-stone-500 hover:text-stone-800 transition-all duration-200"
        >
          Разрешить аналитику
        </button>
        <button onClick={() => dismiss("no")} className="font-body text-ui text-stone-600">Только необходимые</button>
      </div>
    </div>
  );
}
