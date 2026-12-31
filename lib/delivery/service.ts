import "server-only";
import { plannedCutoffAt, splitDispatchPacking } from "./split-dispatch";
import { coordinates } from "./geo";
import { cookies } from "next/headers";
import { getCart } from "@/lib/actions/cart";
import { createServerClient } from "@/lib/db";
import { phone, uuid } from "@/lib/validation";
import {
  cartSnapshot,
  packagingFeeFor,
  PACKAGING_FEE_PER_PARCEL,
  pointInCity,
  packingForParcels,
  type DeliveryContext,
  type DeliveryPoint,
  type DeliveryQuote,
  type PackingRule,
} from "./model";
import { ozon, ozonConfigured, shipmentMethodId, pointInfo } from "./ozon";

// Charged for every physical parcel in new quotes; old paid snapshots keep their fee.
export async function deliverySession() {
  const session = (await cookies()).get("cart_session")?.value;
  if (!uuid.safeParse(session).success)
    throw new Error("Обновите страницу, чтобы восстановить корзину.");
  return session!;
}
export async function deliveryContext(
  rawPhone: unknown,
  splitShipments = false,
): Promise<DeliveryContext> {
  const parsed = phone.safeParse(rawPhone);
  if (!parsed.success)
    throw new Error("Укажите российский телефон: +7 и 10 цифр.");
  if (!ozonConfigured())
    throw new Error("Доставка временно недоступна. Свяжитесь со студией.");
  const { items: cart } = await getCart();
  if (!cart.length) throw new Error("Корзина пуста.");
  const { data: rules, error } = await createServerClient()
    .from("delivery_packing_rules")
    .select("*")
    .eq("active", true);
  if (error)
    throw new Error("Не удалось проверить упаковку заказа. Повторите позже.");
  const items = cartSnapshot(
    cart.map((i) => ({
      product_id: i.product_id,
      category_id: i.product.category_id,
      quantity: i.quantity,
      price: i.product.price,
      purchase_mode: i.purchase_mode ?? "stock",
      ...(i.configuration ? { configuration: i.configuration, line_id: i.id } : {}),
    })),
  );
  const { data: categories, error: categoryError } =
    await createServerClient()
      .from("categories")
      .select("id,slug")
      .in("slug", ["plates", "elochnye-igrushki"]);
  const plateCategory = categories?.find((c: { slug: string }) => c.slug === "plates");
  const ornaments = categories?.find((c: { slug: string }) => c.slug === "elochnye-igrushki");
  if (categoryError || !plateCategory)
    throw new Error("Не удалось проверить категорию упаковки.");
  const packing = (splitShipments ? splitDispatchPacking : packingForParcels)(
    items,
    rules as PackingRule[],
    plateCategory.id,
    ornaments?.id,
  );
  const days = Number(process.env.OZON_HANDLING_DAYS);
  const productionDays = Math.max(
    0,
    ...cart.map((i) =>
      i.purchase_mode === "preorder" ? (i.product.lead_time_days ?? 0) : 0,
    ),
  );
  // A timestamp equal to Date.now() is already in the past when Ozon receives it.
  // Omit it for immediate dispatch so the carrier chooses the next available slot.
  const handling = Number.isInteger(days) && days >= 0 ? days : 0;
  const now = Date.now();
  const cutoffAt =
    !packing.split_dispatch && process.env.OZON_HANDLING_DAYS &&
    Number.isInteger(days) && days >= 0
      ? plannedCutoffAt(handling + productionDays, now)
      : undefined;
  if (packing.split_dispatch) {
    packing.parcels = packing.parcels?.map((parcel) => ({
      ...parcel,
      cutoff_at: plannedCutoffAt(
        handling + (parcel.dispatch_group === "preorder" ? productionDays : 0),
        now,
      ),
    }));
  }
  const context = {
    phone: parsed.data,
    items,
    packing,
    shipmentMethodId: await shipmentMethodId(),
    cutoffAt,
  };
  return context;
}
export function publicPoint(
  info: Awaited<ReturnType<typeof pointInfo>>[number],
): DeliveryPoint {
  return {
    id: info.delivery_point_id,
    name: info.name,
    address: info.full_address,
    coordinates: coordinates(info.coordinates),
  };
}
export async function quoteDelivery(
  rawPhone: unknown,
  city: string,
  pointId: number,
  existingId?: string,
  splitShipments = false,
): Promise<DeliveryQuote> {
  const session = await deliverySession(),
    context = await deliveryContext(rawPhone, splitShipments);
  if (existingId) {
    const { data: old, error } = await createServerClient()
      .from("delivery_quotes")
      .select("cart_snapshot,packing_rule_id,packing_updated_at,packing")
      .eq("id", existingId)
      .eq("cart_session", session)
      .single();
    if (error || !old)
      throw new Error("Расчёт доставки устарел. Рассчитайте доставку ещё раз.");
    if (Boolean(old.packing?.split_dispatch) !== splitShipments)
      throw new Error("Способ отправки изменился. Рассчитайте доставку заново.");
    if (
      JSON.stringify(cartSnapshot(old.cart_snapshot)) !==
      JSON.stringify(context.items)
    )
      throw new Error(
        "Корзина изменилась. Обновите страницу и пересчитайте доставку.",
      );
    if (
      JSON.stringify(
        old.packing.parcels?.map(
          (p: { packing: PackingRule; items: DeliveryContext["items"] }) => [
            p.packing.id,
            Date.parse(p.packing.updated_at),
            cartSnapshot(p.items),
          ],
        ),
      ) !==
        JSON.stringify(
          context.packing.parcels?.map((p) => [
            p.packing.id,
            Date.parse(p.packing.updated_at),
            cartSnapshot(p.items),
          ]),
        ) ||
      old.packing_rule_id !== context.packing.id ||
      Date.parse(old.packing_updated_at) !==
        Date.parse(context.packing.updated_at)
    )
      throw new Error("Упаковка изменилась. Рассчитайте доставку ещё раз.");
  }
  await ozon.checkRecipient(context.phone);
  const info = (await pointInfo([pointId])).find(
    (p) => p.delivery_point_id === pointId,
  );
  if (
    !info?.is_active ||
    info.type !== "pvz" ||
    !pointInCity(info.full_address, city)
  )
    throw new Error("Выберите доступный пункт в указанном городе.");
  const cost = await ozon.quote(pointId, context);
  const packagingFee = packagingFeeFor(context.packing);
  const deliveryCost =
    Math.round((cost.deliveryCost + packagingFee) * 100) / 100;
  const point = publicPoint(info),
    id = existingId ?? crypto.randomUUID(),
    expiresAt = new Date(Date.now() + 10 * 60000).toISOString();
  const totalCost = Math.round((deliveryCost + cost.insuranceCost) * 100) / 100;
  const row = {
    id,
    cart_session: session,
    phone: context.phone,
    city: city.trim(),
    point,
    packing_rule_id: context.packing.id,
    packing_updated_at: context.packing.updated_at,
    packing: {
      ...context.packing,
      // Frozen with the order; legacy orders have no fee and retain their price.
      delivery_packaging_fee: packagingFee,
      delivery_packaging_fee_per_parcel: PACKAGING_FEE_PER_PARCEL,
      ...(cost.parcelCosts ? { dispatch_costs: cost.parcelCosts } : {}),
    },
    cart_snapshot: context.items,
    shipment_method_id: context.shipmentMethodId,
    cutoff_at: context.cutoffAt ?? null,
    goods_amount: context.items.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0,
    ),
    delivery_amount: deliveryCost,
    insurance_amount: cost.insuranceCost,
    estimated_days: cost.estimatedDays,
    expires_at: expiresAt,
    checked_at: new Date().toISOString(),
  };
  const db = createServerClient();
  const result = existingId
    ? await db
        .from("delivery_quotes")
        .update(row)
        .eq("id", id)
        .eq("cart_session", session)
        .select("id")
        .single()
    : await db.from("delivery_quotes").insert(row).select("id").single();
  if (result.error)
    throw new Error("Не удалось сохранить расчёт доставки. Повторите попытку.");
  return { id, ...cost, deliveryCost, totalCost, expiresAt, point, packagingFee, parcelCount: context.packing.parcels?.length ?? 1 };
}
