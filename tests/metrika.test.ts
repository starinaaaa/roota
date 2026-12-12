import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { paidMetrikaPayload } from "../lib/analytics/metrika-payload";
import {
  associateMetrikaPaymentSql,
  claimMetrikaPaymentsSql,
} from "../lib/analytics/metrika-queries";
import type { PaymentRow } from "../lib/payments/model";

const payment: PaymentRow = {
  id: "00000000-0000-4000-8000-000000000001",
  inv_id: "1000000000456",
  mode: "live",
  status: "paid",
  order_id: "00000000-0000-4000-8000-000000000002",
  test_order_id: null,
  cart_session: "private-session",
  email: "private@example.org",
  amount: "4500.00",
  paid_at: new Date().toISOString(),
  expires_at: null,
  receipt: null,
  items: [
    { name: "Невидимка", quantity: 2, sum: 4000, kind: "goods" },
    { name: "Доставка", quantity: 1, sum: 500, kind: "delivery" },
  ],
};
test("confirmed purchase: RUB, goods, total including delivery; no private data or private URL", () => {
  const result = paidMetrikaPayload(
    payment,
    "1234567890123456789",
    "ozon_point",
  )!;
  assert.equal(result.goal.get("ea"), "purchase_paid");
  assert.equal(result.purchase.get("pa"), "purchase");
  assert.equal(result.purchase.get("ti"), payment.inv_id);
  assert.equal(result.purchase.get("tr"), "4500.00");
  assert.equal(result.purchase.get("pr1pr"), "2000.00");
  assert.equal(result.purchase.get("pr1qt"), "2");
  assert.equal(result.purchase.get("cu"), "RUB");
  assert.equal(result.purchase.get("pr2nm"), null);
  assert.equal(result.purchase.get("ea"), null);
  for (const payload of Object.values(result)) {
    assert.equal(payload.get("dl"), "https://roota.moscow/checkout");
    for (const privateValue of [
      payment.id,
      payment.order_id!,
      payment.cart_session,
      payment.email,
    ])
      assert.ok(!payload.toString().includes(encodeURIComponent(privateValue)));
  }
  for (const override of [
    { mode: "test" },
    { status: "pending" },
    { requires_review: true },
    { order_id: null },
  ])
    assert.equal(
      paidMetrikaPayload(
        { ...payment, ...override } as PaymentRow,
        "123",
        "ozon_point",
      ),
      null,
    );
  assert.equal(paidMetrikaPayload(payment, "bad", "ozon_point"), null);
});
test("server queue survives no return visit, retries and duplicate callbacks; excludes test/cancelled/admin and revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role roota_app;
      create table orders(id uuid primary key,status text,delivery_details jsonb);
      create table payments(id uuid primary key,order_id uuid,cart_session text,mode text,status text);
      create table analytics_excluded_sessions(id text primary key);`);
    await db.exec(
      await readFile("database/migrations/20261212_yandex_metrika.sql", "utf8"),
    );
    for (let n = 1; n <= 5; n++) {
      const id = `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
      await db.query("insert into orders values($1,$2,$3)", [
        id,
        n === 4 ? "cancelled" : "new",
        { provider: n === 2 ? "yandex" : "ozon" },
      ]);
      await db.query("insert into payments values($1,$1,$2,$3,$4)", [
        id,
        `session-${n}`,
        n === 3 ? "test" : "live",
        n === 1 ? "pending" : "paid",
      ]);
      await db.query(associateMetrikaPaymentSql, [
        id,
        "123456",
        `session-${n}`,
      ]);
      await db.query(associateMetrikaPaymentSql, [
        id,
        "123456",
        `session-${n}`,
      ]);
    }
    assert.equal(
      (await db.query("select * from metrika_payments")).rows.length,
      4,
    );
    await db.query(
      "insert into analytics_excluded_sessions values(md5('session-5'))",
    );
    const claimed = await db.query<{ payment_id: string; method: string }>(
      claimMetrikaPaymentsSql,
    );
    assert.equal(claimed.rows.length, 1);
    assert.equal(claimed.rows[0].method, "yandex_courier");
    assert.equal((await db.query(claimMetrikaPaymentsSql)).rows.length, 0);
    await db.exec(
      "update metrika_payments set next_attempt_at=now()-interval '1 minute',goal_sent_at=now() where method='yandex_courier'",
    );
    assert.equal((await db.query(claimMetrikaPaymentsSql)).rows.length, 1);
    await db.exec(
      "update metrika_payments set next_attempt_at=now()-interval '1 minute',purchase_sent_at=now() where method='yandex_courier'",
    );
    assert.equal((await db.query(claimMetrikaPaymentsSql)).rows.length, 0);
    // Only the provider's committed status enables the previously pending purchase.
    await db.exec(
      "update payments set status='paid' where cart_session='session-1'",
    );
    assert.equal((await db.query(claimMetrikaPaymentsSql)).rows.length, 1);
    await db.exec("delete from metrika_payments where goal_sent_at is null");
    assert.equal((await db.query(claimMetrikaPaymentsSql)).rows.length, 0);
  } finally {
    await db.close();
  }
});

test("browser consent, server exclusion, safe URLs, five checkout goals and cancellation before private navigation", async () => {
  const {
    visitMetrikaPage,
    checkoutGoal,
    resetMetrikaConsent,
    stopMetrika,
    consentKey,
  } = await import("../lib/analytics/metrika");
  const calls: unknown[][] = [];
  const storage = new Map<string, string>();
  let eligible = true,
    lookups = 0;
  const saved = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, value] of Object.entries({
    location: {
      hostname: "roota.moscow",
      origin: "https://roota.moscow",
      pathname: "/checkout",
      search: "",
    },
    localStorage: { getItem: (key: string) => storage.get(key) ?? null },
    document: {
      title: "Оформление",
      referrer: "https://roota.moscow/order/private-link",
      head: { appendChild: () => assert.fail("fake ym should avoid network") },
    },
    window: {
      ym: (...args: unknown[]) => {
        calls.push(args);
        if (args[1] === "reachGoal" && typeof args[4] === "function")
          (args[4] as () => void)();
      },
    },
    fetch: async () => {
      lookups++;
      return { ok: true, json: async () => ({ allowed: eligible }) };
    },
  })) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  }
  try {
    await checkoutGoal("checkout_opened", "ozon_point");
    await visitMetrikaPage("/checkout");
    assert.equal(calls.length, 0);
    assert.equal(lookups, 0);
    storage.set(consentKey, "yes");
    eligible = false;
    await visitMetrikaPage("/checkout");
    assert.equal(calls.length, 0);
    eligible = true;
    resetMetrikaConsent();
    location.search = "?token=private-access";
    await visitMetrikaPage("/checkout");
    assert.equal(calls.length, 0);
    location.search = "";
    await visitMetrikaPage("/checkout");
    await visitMetrikaPage("/checkout");
    assert.equal(calls.filter((c) => c[1] === "init").length, 1);
    assert.equal(
      (calls.find((c) => c[1] === "init")![2] as { referrer: string }).referrer,
      "https://roota.moscow/",
    );
    assert.equal(
      (calls.find((c) => c[1] === "hit")![3] as { referer: string }).referer,
      "https://roota.moscow/",
    );
    assert.ok(!JSON.stringify(calls).includes("private-link"));
    assert.equal(calls.filter((c) => c[1] === "hit").length, 1);
    assert.equal(calls.filter((c) => c[2] === "checkout_opened").length, 1);
    for (const [name, method] of [
      ["point_selected", "ozon_point"],
      ["delivery_quote_seen", "ozon_point"],
      ["courier_selected", "yandex_courier"],
      ["payment_started", "ozon_point"],
    ])
      await checkoutGoal(name, method);
    assert.equal(calls.filter((c) => c[1] === "reachGoal").length, 5);
    await checkoutGoal("purchase_paid", "ozon_point");
    assert.equal(calls.filter((c) => c[1] === "reachGoal").length, 5);
    location.pathname = "/catalog";
    location.search = "?category=plates&sort=price_asc";
    await visitMetrikaPage("/catalog");
    assert.equal(calls.filter((c) => c[1] === "hit").length, 2);
    location.pathname = "/checkout";
    location.search = "";
    await visitMetrikaPage("/checkout");
    assert.equal(
      calls.filter((c) => c[2] === "checkout_opened").length,
      1,
      "empty checkout is not an opened form",
    );
    stopMetrika();
    location.pathname = "/payment/private";
    const count = calls.length;
    await visitMetrikaPage(location.pathname);
    await checkoutGoal("payment_started", "ozon_point");
    assert.equal(calls.length, count);
    location.pathname = "/checkout";
    storage.set(consentKey, "no");
    resetMetrikaConsent();
    await visitMetrikaPage("/checkout");
    assert.equal(calls.length, count);
  } finally {
    stopMetrika();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
