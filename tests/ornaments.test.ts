import { productBadge, unavailableLabel } from "../lib/product-badge";
import { productTitle } from "../lib/product-title";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ornamentOptions, ornamentTitle } from "../lib/ornaments";
import OrnamentPicker from "../components/product/OrnamentPicker";
import ProductSpecs from "../components/product/ProductSpecs";
import type { Product } from "../types";

const star = {
  slug: "star",
  name: "Елочная игрушка «Вифлеемская звезда»",
  category_id: "toys",
  category: { name: "Ёлочная игрушка" },
  capacity_ml: 1,
  dishwasher_safe: false,
  microwave_safe: false,
  weight: "70 г",
  material: "Глина",
  dimensions: "10 см",
  primary_image_url: null,
} as Product;
const cup = {
  ...star,
  category_id: "cups",
  category: { ...star.category!, name: "Чашки" },
  slug: "cup",
};

test("ornament prefix appears exactly once", () => {
  assert.equal(productTitle("Ослик", {name:"Елочные игрушки"}), "Елочная игрушка «Ослик»");
  assert.equal(productTitle("Ослик", {slug:"plates"}), "Тарелка «Ослик»");
  for (const name of ["вифлеемская звезда", "'Вифлеемская звезда'", star.name])
    assert.equal(ornamentTitle(name), star.name);
});

test("ornament picker links directly to the other product", () => {
  const angel = { ...star, slug: "angel", name: "Младший ангел" };
  const options = ornamentOptions(star, [star, cup, angel]);
  const html = renderToStaticMarkup(
    createElement(OrnamentPicker, { slug: star.slug, options }),
  );
  assert.match(html, /href="\/product\/angel"/);
  assert.match(html, /Младший ангел/);
  assert.doesNotMatch(html, /\/product\/(star|cup)/);
  assert.deepEqual(ornamentOptions(cup, [cup, star]), []);
});

test("ornaments omit old tableware fields without changing cups", () => {
  const specs = (product: Product) =>
    renderToStaticMarkup(createElement(ProductSpecs, { product }));
  const html = specs(star);
  assert.doesNotMatch(html, /Объём|Посудомоечная|Микроволновая/);
  assert.match(html, /Глина.*10 см.*70 г/);
  assert.match(specs(cup), /Объём.*1 мл.*Посудомоечная.*Микроволновая/);
});

test("only sold-out ornaments show Распродали", () => {
  const sold = { ...star, in_stock: false, stock_qty: 0 };
  assert.equal(productBadge(sold), "Распродали");
  assert.equal(unavailableLabel(sold), "Распродали");
  assert.equal(productBadge({ ...sold, product_kind: "unique" }), "Распродали");
  assert.equal(productBadge({ ...sold, category: cup.category }), "Скоро в наличии");
  assert.equal(productBadge({ ...sold, in_stock: true, stock_qty: 1 }), "Осталась 1 шт.");
});

test("picker marks only unavailable ornaments and keeps their links", () => {
  const available = { ...star, in_stock: true, stock_qty: 1 };
  const sold = { ...star, slug: "sold", name: "Ослик", in_stock: false, stock_qty: 0 };
  const options = ornamentOptions(available, [available, sold]);
  for (const slug of [available.slug, sold.slug]) {
    const html = renderToStaticMarkup(createElement(OrnamentPicker, { slug, options }));
    assert.equal(html.match(/Распродали/g)?.length, 1);
    assert.match(html, /Ослик<\/span><span[^>]*>Распродали/);
    if (slug === available.slug) assert.match(html, /href="\/product\/sold"/);
  }
});
