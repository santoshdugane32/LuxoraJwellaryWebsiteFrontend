import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { fetchProductPrices } from "../src/utils/catalog.js";

test("prices are batched in groups of at most 100 and deduplicated", async () => {
  const original = axios.defaults.adapter;
  const sizes = [];
  axios.defaults.adapter = async (config) => {
    const ids = config.params.ids.split(",");
    sizes.push(ids.length);
    return { data: Object.fromEntries(ids.map((id) => [id, 100])), status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    const ids = Array.from({ length: 205 }, (_, i) => i + 1);
    const prices = await fetchProductPrices([...ids, 1]);
    assert.deepEqual(sizes, [100, 100, 5]);
    assert.equal(Object.keys(prices).length, 205);
    assert.equal(prices[205], 100);
  } finally {
    axios.defaults.adapter = original;
  }
});

test("a failed batch leaves other prices available", async () => {
  const original = axios.defaults.adapter;
  axios.defaults.adapter = async (config) => {
    if (config.params.ids === "101") throw new Error("Unavailable");
    return { data: { 1: 50 }, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    const ids = Array.from({ length: 101 }, (_, i) => i + 1);
    const prices = await fetchProductPrices(ids);
    assert.equal(prices[1], 50);
    assert.equal(prices[101], null);
  } finally {
    axios.defaults.adapter = original;
  }
});
