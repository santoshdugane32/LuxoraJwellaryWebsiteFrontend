import test from "node:test";
import assert from "node:assert/strict";

import { apiUrl, getAuthHeaders, resolveApiBaseUrl } from "../src/utils/api.js";

test("resolveApiBaseUrl normalizes trailing slashes and supports env overrides", () => {
  assert.equal(
    resolveApiBaseUrl("  https://api.example.invalid///  ", "http://localhost:8080", true),
    "https://api.example.invalid"
  );
  assert.equal(
    resolveApiBaseUrl("https://override.example.invalid/", ""),
    "https://override.example.invalid"
  );
  assert.equal(
    resolveApiBaseUrl("", "http://localhost:8080///", false),
    "http://localhost:8080"
  );
  assert.equal(resolveApiBaseUrl("   ", "", false), "");
  assert.equal(resolveApiBaseUrl(undefined, "", false), "");
});

test("resolveApiBaseUrl throws in production when VITE_API_BASE_URL is missing or blank", () => {
  assert.throws(
    () => resolveApiBaseUrl("", "http://localhost:8080", true),
    /Missing required environment variable VITE_API_BASE_URL/
  );
  assert.throws(
    () => resolveApiBaseUrl("   ", "", true),
    /Missing required environment variable VITE_API_BASE_URL/
  );
  assert.throws(
    () => resolveApiBaseUrl(undefined, "http://localhost:8080", true),
    /Missing required environment variable VITE_API_BASE_URL/
  );
});

test("apiUrl builds normalized URLs and enforces production fail-safe", () => {
  assert.equal(
    apiUrl("/api/products", {
      baseUrl: "https://api.example.invalid///",
      isProd: true,
    }),
    "https://api.example.invalid/api/products"
  );
  assert.equal(
    apiUrl("///api/orders/12/SHIPPED", {
      baseUrl: "https://api.example.invalid",
      isProd: true,
    }),
    "https://api.example.invalid/api/orders/12/SHIPPED"
  );
  assert.equal(
    apiUrl("api/gold-rate", {
      baseUrl: "",
      devFallback: "http://localhost:8080",
      isProd: false,
    }),
    "http://localhost:8080/api/gold-rate"
  );
  assert.throws(
    () =>
      apiUrl("/api/products", {
        baseUrl: "",
        devFallback: "http://localhost:8080",
        isProd: true,
      }),
    /Missing required environment variable VITE_API_BASE_URL/
  );
  assert.throws(
    () => apiUrl("/api/users/login", { baseUrl: "   ", isProd: true }),
    /Missing required environment variable VITE_API_BASE_URL/
  );
});

test("getAuthHeaders attaches bearer token only when present", () => {
  assert.deepEqual(getAuthHeaders(null), {});
  assert.deepEqual(getAuthHeaders(""), {});
  assert.deepEqual(getAuthHeaders("sample-token"), {
    Authorization: "Bearer sample-token",
  });
});
