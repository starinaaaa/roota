ALTER TABLE public.products ADD COLUMN truffle_purchase_url text
  CHECK (truffle_purchase_url IS NULL OR (
    truffle_purchase_url LIKE 'https://truffle-centre.ru/%'
    AND stock_qty = 0 AND NOT preorder_enabled
  ));
