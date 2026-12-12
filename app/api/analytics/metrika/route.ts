import { cookies } from "next/headers";
import { getPool } from "@/lib/db/pool";
import { metrikaEligible } from "@/lib/analytics/metrika-server";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  try { return Response.json({ allowed: await metrikaEligible() }, { headers }); }
  catch { return Response.json({ allowed: false }, { headers }); }
}
export async function DELETE(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  try {
    const jar = await cookies();
    await getPool().query(`delete from public.metrika_payments m using public.payments p
      where m.payment_id=p.id and p.cart_session=$1`, [jar.get("cart_session")?.value ?? ""]);
    return new Response(null, { status: 204, headers });
  } catch { return new Response(null, { status: 503, headers }); }
}
