BEGIN;
ALTER TABLE public.review_rewards DROP CONSTRAINT review_rewards_percent_check,
  ADD CONSTRAINT review_rewards_percent_check CHECK (percent BETWEEN 1 AND 99);

-- Additional reduction relative to the actual catalog price, in rubles.
CREATE OR REPLACE FUNCTION public.review_line_discount(slug text, price numeric, qty integer, percent integer)
RETURNS numeric LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
  SELECT greatest(0, price*qty - round(qty * (CASE WHEN price=5000 AND slug IN
    ('nevidimka','potseluy','kolybelny','solnyshko') THEN 6000 ELSE price END) * (100-percent)/100.0,2))
$$;
REVOKE EXECUTE ON FUNCTION public.review_line_discount(text,numeric,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_line_discount(text,numeric,integer,integer) TO roota_app;

CREATE OR REPLACE FUNCTION public.checkout_reward_order(p_session text, p_key uuid, p_form jsonb, p_expected_total numeric, p_quote uuid, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE reward public.review_rewards; o public.orders; test_order public.payment_test_orders;
 payload jsonb; result jsonb; goods numeric; discount numeric; order_uuid uuid; pay public.payments; discounted_items jsonb;
BEGIN
 IF p_session IS NULL OR p_session !~ '^[0-9a-fA-F-]{36}$' OR p_key IS NULL OR p_mode IS NULL OR p_mode NOT IN('none','test','live')
   OR p_expected_total IS NULL OR p_expected_total<1 OR round(p_expected_total,2)<>p_expected_total THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 payload:=jsonb_build_object('form',p_form,'expectedTotal',p_expected_total,'quoteId',p_quote,'mode',p_mode);
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_session,0));
 IF p_mode='test' THEN
   SELECT * INTO test_order FROM public.payment_test_orders WHERE cart_session=p_session AND request_key=p_key;
   IF FOUND THEN
     IF test_order.promo_checkout_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'KEY_REUSED'; END IF;
     SELECT * INTO pay FROM public.payments WHERE test_order_id=test_order.id;
     RETURN to_jsonb(pay);
   END IF;
 ELSE
   SELECT * INTO o FROM public.orders WHERE cart_session=p_session AND request_key=p_key;
   IF FOUND THEN
     IF o.promo_checkout_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'KEY_REUSED'; END IF;
     IF o.status::text='cancelled' OR o.reservation_state='released' THEN RAISE EXCEPTION 'ORDER_UNAVAILABLE'; END IF;
     IF p_mode='live' THEN
       SELECT * INTO pay FROM public.payments WHERE order_id=o.id;
       RETURN to_jsonb(pay);
     END IF;
     RETURN jsonb_build_object('id',o.id,'number',o.order_number);
   END IF;
 END IF;
 SELECT * INTO reward FROM public.review_rewards WHERE code=upper(trim(p_form->>'promoCode')) FOR UPDATE;
 IF NOT FOUND OR public.reward_phone(p_form->>'phone') IS DISTINCT FROM reward.phone THEN RAISE EXCEPTION 'PROMO_INVALID'; END IF;
 IF reward.revoked_at IS NOT NULL OR reward.expires_at<=now() THEN RAISE EXCEPTION 'PROMO_EXPIRED'; END IF;
 IF reward.redeemed_at IS NOT NULL THEN RAISE EXCEPTION 'PROMO_USED'; END IF;
 IF reward.reserved_order_id IS NOT NULL THEN RAISE EXCEPTION 'PROMO_RESERVED'; END IF;
 -- Lock the prices used by both this quote and the underlying checkout.
 PERFORM 1 FROM public.cart_items ci JOIN public.carts c ON c.id=ci.cart_id
 WHERE c.session_id=p_session ORDER BY ci.product_id,ci.id FOR SHARE OF ci;
 PERFORM 1 FROM public.products p WHERE p.id IN (
   SELECT ci.product_id FROM public.cart_items ci JOIN public.carts c ON c.id=ci.cart_id WHERE c.session_id=p_session
 ) ORDER BY p.id FOR SHARE;
 SELECT sum(line.price*ci.quantity), sum(line.extra),
   jsonb_agg(jsonb_build_object('name',public.garden_item_name(p,ci.configuration),'quantity',ci.quantity,
     'sum',line.price*ci.quantity-line.extra,'kind','goods') ORDER BY p.id,ci.id)
 INTO goods,discount,discounted_items
 FROM public.cart_items ci JOIN public.carts c ON c.id=ci.cart_id JOIN public.products p ON p.id=ci.product_id
 CROSS JOIN LATERAL (SELECT public.cart_item_price(p,ci.configuration) price) unit
 CROSS JOIN LATERAL (SELECT unit.price,public.review_line_discount(p.slug,unit.price,ci.quantity,reward.percent) extra) line
 WHERE c.session_id=p_session;
 IF goods IS NULL OR goods<=0 THEN RAISE EXCEPTION 'EMPTY_CART'; END IF;
 IF discount=0 THEN RAISE EXCEPTION 'PROMO_NO_SAVINGS'; END IF;
 IF p_mode='none' THEN
   result:=public.checkout_delivery_order(p_session,p_key,p_form,p_expected_total+discount,p_quote);
   order_uuid:=(result->>'id')::uuid;
 ELSE
   result:=public.checkout_robokassa(p_session,p_key,p_form,p_expected_total+discount,p_quote,p_mode);
   order_uuid:=(result->>'order_id')::uuid;
 END IF;
 IF p_mode='test' THEN
   UPDATE public.payment_test_orders SET amount=p_expected_total,promo_checkout_payload=payload,
    items=discounted_items WHERE id=(result->>'test_order_id')::uuid;
 ELSE
   UPDATE public.order_items SET discount_amount=public.review_line_discount(product_slug,price,quantity,reward.percent)
   WHERE order_id=order_uuid;
   SELECT jsonb_agg(jsonb_build_object('name',product_name,'quantity',quantity,'sum',price*quantity-discount_amount,'kind','goods') ORDER BY id)
   INTO discounted_items FROM public.order_items WHERE order_id=order_uuid;
   UPDATE public.orders SET total_amount=p_expected_total,discount_amount=discount,promo_code=reward.code,promo_checkout_payload=payload WHERE id=order_uuid;
   UPDATE public.review_rewards SET reserved_order_id=order_uuid WHERE id=reward.id;
 END IF;
 IF p_mode<>'none' THEN
   UPDATE public.payments SET amount=p_expected_total,
    items=discounted_items || coalesce((SELECT jsonb_agg(i ORDER BY n) FROM jsonb_array_elements(items)
      WITH ORDINALITY AS x(i,n) WHERE i->>'kind'<>'goods'),'[]'::jsonb)
    WHERE id=(result->>'id')::uuid RETURNING * INTO pay;
   IF (SELECT sum((i->>'sum')::numeric) FROM jsonb_array_elements(pay.items) i)<>pay.amount THEN RAISE EXCEPTION 'PROMO_AMOUNT_MISMATCH'; END IF;
   RETURN to_jsonb(pay);
 END IF;
 RETURN result;
END $function$;
COMMIT;
