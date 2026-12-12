"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { funnelPagePattern, campaignValue } from "@/lib/analytics/values";

import {
  visitMetrikaPage,
  stopMetrika,
  resetMetrikaConsent,
  metrikaPagePattern,
} from "@/lib/analytics/metrika";

export default function FunnelTracker() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    if (!metrikaPagePattern.test(pathname)) stopMetrika();
  }, [pathname]);
  useEffect(() => {
    const visit = () => {
      resetMetrikaConsent();
      void visitMetrikaPage(pathname);
    };
    visit();
    // Leave the recording document before rendering any private destination.
    const navigate = (event: MouseEvent) => {
      const anchor = (event.target as Element)?.closest?.("a[href]");
      if (
        !anchor ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const url = new URL(anchor.getAttribute("href")!, location.href);
      if (
        url.origin === location.origin &&
        !metrikaPagePattern.test(url.pathname) &&
        anchor.getAttribute("target") !== "_blank"
      ) {
        stopMetrika();
        event.preventDefault();
        event.stopPropagation();
        location.assign(url.href);
      }
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "roota-metrika-consent") visit();
    };
    const resume = () => {
      if (document.visibilityState === "visible") visit();
    };
    window.addEventListener("storage", storage);
    window.addEventListener("pageshow", visit);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("roota-consent", visit);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", visit);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("roota-consent", visit);
      document.removeEventListener("click", navigate, true);
    };
  }, [pathname]);
  const previous = useRef("");
  useEffect(() => {
    if (previous.current === pathname || !funnelPagePattern.test(pathname))
      return;
    previous.current = pathname;
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        page: pathname,
        source: campaignValue(params.get("utm_source")),
        medium: campaignValue(params.get("utm_medium")),
        campaign: campaignValue(params.get("utm_campaign")),
      }),
    }).catch(() => {});
  }, [pathname]);
  return null;
}
