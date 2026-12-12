export const associateMetrikaPaymentSql = `insert into public.metrika_payments(payment_id,client_id,method)
    select p.id,$2,case when o.delivery_details->>'provider'='yandex' then 'yandex_courier' else 'ozon_point' end from public.payments p join public.orders o on o.id=p.order_id
    where p.id=$1 and p.cart_session=$3 and p.mode='live'
    on conflict(payment_id) do nothing`;

export const claimMetrikaPaymentsSql = `with candidates as (
    select m.payment_id from public.metrika_payments m join public.payments p on p.id=m.payment_id join public.orders o on o.id=p.order_id
    where (m.goal_sent_at is null or m.purchase_sent_at is null) and m.next_attempt_at<=now()
      and m.consent_at>now()-interval '90 days' and p.mode='live' and p.status='paid'
      and o.status<>'cancelled'
      and not exists(select 1 from public.analytics_excluded_sessions x where x.id=md5(p.cart_session::text))
    order by m.next_attempt_at limit 10 for update of m skip locked
  ) update public.metrika_payments m set next_attempt_at=now()+interval '5 minutes',attempts=attempts+1
    from candidates c where m.payment_id=c.payment_id returning m.*`;
