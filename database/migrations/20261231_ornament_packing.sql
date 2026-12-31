-- Gross weight includes the box and protection. Leave paid snapshots intact.
UPDATE public.delivery_packing_rules r
SET weight_g = box.grams, length_mm = 165, width_mm = 155, height_mm = 55
FROM public.categories c CROSS JOIN (VALUES (1, 140), (2, 210)) box(qty, grams)
WHERE c.slug = 'elochnye-igrushki' AND r.active
  AND r.composition = jsonb_build_array(jsonb_build_object('category_id', c.id, 'quantity', box.qty))
  AND (r.weight_g, r.length_mm, r.width_mm, r.height_mm) IS DISTINCT FROM (box.grams, 165, 155, 55);
