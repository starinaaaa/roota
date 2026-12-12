"use client";

export const consentKey = "roota-metrika-consent";
export const counter = 115021482;
export const metrikaPagePattern =
  /^\/(?:catalog|checkout|product\/[a-zA-Z0-9_-]+|about|contacts|delivery|reviews|cookies|offer|privacy|terms|personal-data-policy|documents)?$/;
type Ym = ((id: number, method: string, ...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};
declare global {
  interface Window {
    ym?: Ym;
  }
}
function ym(method: string, ...args: unknown[]) {
  try {
    window.ym?.(counter, method, ...args);
  } catch {
    /* Analytics never interrupts checkout. */
  }
}
let active = false;
let lastPage = "";
let generation = 0;
let eligibility: Promise<boolean> | undefined;
let checkoutMethod: string | undefined;
let checkoutOpenedSent = false;

export function analyticsAllowed() {
  try {
    return (
      location.hostname === "roota.moscow" &&
      localStorage.getItem(consentKey) === "yes"
    );
  } catch {
    return false;
  }
}
function publicLocation(path: string) {
  if (!metrikaPagePattern.test(path) || path !== location.pathname)
    return false;
  // Webvisor can read the real location: never load it on token/query URLs.
  return [...new URLSearchParams(location.search)].every(
    ([key, value]) =>
      (/^(utm_(source|medium|campaign|content|term)|_?ym_debug)$/.test(key) &&
        /^[\p{L}\p{N}_. -]{0,100}$/u.test(value)) ||
      (path === "/catalog" &&
        ((key === "category" && /^[a-z0-9_-]{1,80}$/.test(value)) ||
          (key === "sort" && /^(newest|price_asc|price_desc)$/.test(value)))),
  );
}
export function stopMetrika() {
  generation++;
  if (active) ym("destruct");
  active = false;
  lastPage = "";
  checkoutOpenedSent = false;
}
export function resetMetrikaConsent() {
  eligibility = undefined;
  if (!analyticsAllowed()) stopMetrika();
}
export async function visitMetrikaPage(path: string) {
  if (path !== "/checkout") {
    checkoutMethod = undefined;
    checkoutOpenedSent = false;
  }
  if (!analyticsAllowed() || !publicLocation(path)) {
    stopMetrika();
    return;
  }
  const current = generation;
  eligibility ??= fetch("/api/analytics/metrika", {
    cache: "no-store",
    signal: AbortSignal.timeout(1500),
  })
    .then(
      async (response) =>
        response.ok && (await response.json()).allowed === true,
    )
    .catch(() => false);
  const allowed = await eligibility;
  if (current !== generation) return;
  if (!allowed || !analyticsAllowed() || !publicLocation(path)) {
    stopMetrika();
    return;
  }
  if (!active) {
    if (!window.ym) {
      const queued: Ym = (...args) => {
        (queued.a ??= []).push(args);
      };
      queued.l = Date.now();
      window.ym = queued;
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = `https://mc.yandex.ru/metrika/tag.js?id=${counter}`;
      document.head.appendChild(script);
    }
    ym("init", {
      defer: true,
      webvisor: true,
      clickmap: true,
      accurateTrackBounce: true,
      ecommerce: "dataLayer",
      trackLinks: false,
      trackHash: false,
      url: location.origin + path,
      referrer: location.origin + "/",
    });
    active = true;
  }
  if (lastPage !== path) {
    ym("hit", location.origin + path, {
      referer: location.origin + (lastPage || "/"),
      title: path === "/checkout" ? "Оформление заказа" : document.title,
    });
    lastPage = path;
  }
  if (path === "/checkout" && checkoutMethod && !checkoutOpenedSent) {
    ym("reachGoal", "checkout_opened", { delivery_method: checkoutMethod });
    checkoutOpenedSent = true;
  }
}
const goals = new Set([
  "checkout_opened",
  "point_selected",
  "delivery_quote_seen",
  "courier_selected",
  "payment_started",
]);
export async function checkoutGoal(name: string, method: string) {
  if (name === "checkout_opened" && location.pathname === "/checkout")
    checkoutMethod = method;
  if (
    !goals.has(name) ||
    !analyticsAllowed() ||
    location.pathname !== "/checkout"
  )
    return;
  await visitMetrikaPage("/checkout");
  if (
    !active ||
    !analyticsAllowed() ||
    !publicLocation("/checkout") ||
    name === "checkout_opened"
  )
    return;
  if (name === "payment_started") {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 400);
      ym("reachGoal", name, { delivery_method: method }, () => {
        clearTimeout(timer);
        resolve();
      });
    });
  } else ym("reachGoal", name, { delivery_method: method });
}
export async function metrikaClientId(): Promise<string | undefined> {
  if (!analyticsAllowed() || !publicLocation("/checkout")) return;
  await visitMetrikaPage("/checkout");
  if (!active) return;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), 800);
    ym("getClientID", (id: string) => {
      clearTimeout(timer);
      resolve(analyticsAllowed() && /^\d{1,32}$/.test(id) ? id : undefined);
    });
  });
}
