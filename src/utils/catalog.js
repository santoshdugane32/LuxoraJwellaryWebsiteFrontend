import axios from "axios";
import { apiUrl } from "./api.js";
import { extractProductPrice } from "./residualContracts.js";

export async function fetchProductPrices(ids) {
  const unique = [...new Set(ids.map(String))];
  const chunks = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  const results = await Promise.all(chunks.map(async (chunk) => {
    try {
      const response = await axios.get(apiUrl("/api/products/prices"), {
        params: { ids: chunk.join(",") },
      });
      return chunk.map((id) => [id, extractProductPrice(response.data?.[id])]);
    } catch {
      return chunk.map((id) => [id, null]);
    }
  }));
  return Object.fromEntries(results.flat());
}
