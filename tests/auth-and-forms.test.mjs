import test from "node:test";
import assert from "node:assert/strict";

import { getAuthHeaders } from "../src/utils/api.js";
import {
  ORDER_STATUSES,
  SUPPORTED_LOGIN_ROLES,
  createEmptyProductForm,
  getAdminRequestErrorMessage,
  getLoginErrorMessage,
  normalizeLoginPayload,
  toProductFormState,
  validateAndBuildProductPayload,
} from "../src/utils/formContracts.js";

test("SUPPORTED_LOGIN_ROLES matches backend UserController roles", () => {
  assert.deepEqual([...SUPPORTED_LOGIN_ROLES], ["USER", "ADMIN"]);
});

test("ORDER_STATUSES matches backend OrderStatus enum exactly", () => {
  assert.deepEqual(
    [...ORDER_STATUSES],
    [
      "PENDING",
      "CONFIRMED",
      "QUALITY_CHECK",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
      "RETURN_REQUESTED",
      "RETURNED",
      "REFUNDED",
    ]
  );
  assert.equal(ORDER_STATUSES.includes("PLACED"), false);
});

test("normalizeLoginPayload accepts valid USER and ADMIN roles and trims email/role", () => {
  const userResult = normalizeLoginPayload({
    email: "  alice@example.com  ",
    password: "secret",
    role: " user ",
  });
  assert.deepEqual(userResult, {
    valid: true,
    payload: {
      email: "alice@example.com",
      password: "secret",
      role: "USER",
    },
  });

  const adminResult = normalizeLoginPayload({
    email: "admin@example.com",
    password: "pw ",
    role: "ADMIN",
  });
  assert.deepEqual(adminResult, {
    valid: true,
    payload: {
      email: "admin@example.com",
      password: "pw ",
      role: "ADMIN",
    },
  });
});

test("normalizeLoginPayload rejects missing fields or unsupported roles", () => {
  assert.equal(normalizeLoginPayload(null).valid, false);
  assert.equal(
    normalizeLoginPayload({ email: "", password: "pw", role: "USER" }).valid,
    false
  );
  assert.equal(
    normalizeLoginPayload({ email: "a@b.com", password: "", role: "USER" })
      .valid,
    false
  );
  assert.equal(
    normalizeLoginPayload({ email: "a@b.com", password: "pw", role: " " })
      .valid,
    false
  );
  assert.equal(
    normalizeLoginPayload({
      email: "a@b.com",
      password: "pw",
      role: "SUPERADMIN",
    }).valid,
    false
  );
});

test("getLoginErrorMessage maps 400, 401, 403, and unknown errors safely", () => {
  assert.equal(
    getLoginErrorMessage({ response: { status: 401, data: { message: "bad" } } }),
    "Invalid email or password."
  );
  assert.equal(
    getLoginErrorMessage({ response: { status: 403 } }),
    "Selected role does not match this account."
  );
  assert.equal(
    getLoginErrorMessage({
      response: { status: 400, data: { message: "Invalid role selected" } },
    }),
    "Invalid role selected"
  );
  assert.equal(
    getLoginErrorMessage({
      response: { status: 500, data: { message: "internal stack trace" } },
    }),
    "Login failed. Please try again."
  );
});

test("getAdminRequestErrorMessage handles 401, 403, 400, and generic failures", () => {
  assert.equal(
    getAdminRequestErrorMessage({ response: { status: 401 } }),
    "Authentication required. Please log in again."
  );
  assert.equal(
    getAdminRequestErrorMessage({ response: { status: 403 } }),
    "Access denied. Admin privileges are required."
  );
  assert.equal(
    getAdminRequestErrorMessage(
      { response: { status: 400, data: { message: "Invalid stock" } } },
      "Fallback"
    ),
    "Invalid stock"
  );
  assert.equal(
    getAdminRequestErrorMessage(
      { response: { status: 500, data: { message: "secret" } } },
      "Failed to update product."
    ),
    "Failed to update product."
  );
});

test("getAuthHeaders attaches Bearer header only when token exists", () => {
  assert.deepEqual(getAuthHeaders(null), {});
  assert.deepEqual(getAuthHeaders(""), {});
  assert.deepEqual(getAuthHeaders("jwt-token"), {
    Authorization: "Bearer jwt-token",
  });
});

test("createEmptyProductForm initializes stock and numeric fields as empty strings", () => {
  assert.deepEqual(createEmptyProductForm(), {
    name: "",
    category: "",
    imageUrl: "",
    galleryImagesText: "",
    stock: "",
    weightInGrams: "",
    makingChargePercent: "",
    purity: "",
  });
});

test("toProductFormState converts nullable numeric fields to controlled strings", () => {
  assert.deepEqual(
    toProductFormState({
      id: 7,
      name: "Gold Ring",
      category: "Gold",
      imageUrl: "https://example.invalid/ring.jpg",
      stock: 0,
      weightInGrams: 5.25,
      makingChargePercent: 12,
      purity: null,
    }),
    {
      id: 7,
      name: "Gold Ring",
      category: "Gold",
      imageUrl: "https://example.invalid/ring.jpg",
      galleryImagesText: "",
      stock: "0",
      weightInGrams: "5.25",
      makingChargePercent: "12",
      purity: "",
    }
  );
});

test("validateAndBuildProductPayload builds valid backend Product payload", () => {
  const result = validateAndBuildProductPayload({
    name: "  Gold Chain  ",
    category: "  Gold ",
    imageUrl: "  https://example.invalid/chain.jpg  ",
    stock: "0",
    weightInGrams: "10.5",
    makingChargePercent: "8",
    purity: "",
  });

  assert.deepEqual(result, {
    valid: true,
    payload: {
      name: "Gold Chain",
      category: "Gold",
      imageUrl: "https://example.invalid/chain.jpg",
      stock: 0,
      weightInGrams: 10.5,
      makingChargePercent: 8,
    },
  });

  const withPurity = validateAndBuildProductPayload({
    name: "Bangle",
    category: "Gold",
    imageUrl: "",
    stock: "4",
    weightInGrams: "12",
    makingChargePercent: "0",
    purity: "22",
  });

  assert.deepEqual(withPurity, {
    valid: true,
    payload: {
      name: "Bangle",
      category: "Gold",
      imageUrl: "",
      stock: 4,
      weightInGrams: 12,
      makingChargePercent: 0,
      purity: 22,
    },
  });
});

test("gallery URLs are ordered, deduplicated and limited", () => {
  const form = {
    name: "Ring", category: "Ring", imageUrl: "/images/main.jpg",
    stock: "3", weightInGrams: "2", makingChargePercent: "10", purity: "22",
    galleryImagesText: "/images/main.jpg\n/images/side.jpg\n/images/detail.jpg\n/images/side.jpg",
  };
  const result = validateAndBuildProductPayload(form);
  assert.equal(result.valid, true);
  assert.deepEqual(result.payload.galleryImages, ["/images/side.jpg", "/images/detail.jpg"]);
  assert.equal(validateAndBuildProductPayload({ ...form,
    galleryImagesText: Array.from({ length: 6 }, (_, i) => `/images/${i}.jpg`).join("\n"),
  }).valid, false);
});

test("validateAndBuildProductPayload rejects missing, negative, or fractional stock and invalid numbers", () => {
  const base = {
    name: "Ring",
    category: "Gold",
    imageUrl: "",
    stock: "5",
    weightInGrams: "4",
    makingChargePercent: "10",
    purity: "",
  };

  assert.equal(validateAndBuildProductPayload({ ...base, name: " " }).valid, false);
  assert.equal(
    validateAndBuildProductPayload({ ...base, category: "" }).valid,
    false
  );
  assert.equal(validateAndBuildProductPayload({ ...base, stock: "" }).valid, false);
  assert.equal(validateAndBuildProductPayload({ ...base, stock: "-1" }).valid, false);
  assert.equal(
    validateAndBuildProductPayload({ ...base, stock: "2.5" }).valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, weightInGrams: "" }).valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, weightInGrams: "0" }).valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, makingChargePercent: "" }).valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, makingChargePercent: "-0.1" })
      .valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, purity: "0" }).valid,
    false
  );
  assert.equal(
    validateAndBuildProductPayload({ ...base, purity: "22.5" }).valid,
    false
  );
});
