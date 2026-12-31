export const SUPPORTED_LOGIN_ROLES = Object.freeze(["USER", "ADMIN"]);

export const ORDER_STATUSES = Object.freeze([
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
]);

function getSafeServerMessage(error) {
  const message = error?.response?.data?.message;
  if (typeof message !== "string") {
    return null;
  }

  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 160) {
    return null;
  }

  return trimmed;
}

export function normalizeLoginPayload(loginData) {
  if (!loginData || typeof loginData !== "object") {
    return {
      valid: false,
      error: "Email, password, and role are required.",
    };
  }

  const email =
    typeof loginData.email === "string" ? loginData.email.trim() : "";
  const password =
    typeof loginData.password === "string" ? loginData.password : "";
  const role =
    typeof loginData.role === "string"
      ? loginData.role.trim().toUpperCase()
      : "";

  if (!email || !password || !role) {
    return {
      valid: false,
      error: "Email, password, and role are required.",
    };
  }

  if (!SUPPORTED_LOGIN_ROLES.includes(role)) {
    return {
      valid: false,
      error: "Please select a valid role (USER or ADMIN).",
    };
  }

  return {
    valid: true,
    payload: {
      email,
      password,
      role,
    },
  };
}

export const MAX_PRODUCT_STOCK = 2147483647;

export const PRODUCT_CATEGORIES = Object.freeze([
  "Gold",
  "Silver",
  "Diamond",
]);

export function isSafeImageUrl(url) {
  if (url === null || url === undefined) {
    return true;
  }

  if (typeof url !== "string") {
    return false;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return true;
  }

  // Control characters are intentionally matched here.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }

  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }

  if (!/^https:\/\//i.test(trimmed)) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function getLoginErrorMessage(error) {
  const status = error?.response?.status;

  if (status === 400) {
    return (
      getSafeServerMessage(error) ||
      "Email, password, and a valid role are required."
    );
  }

  if (status === 401) {
    return "Invalid email or password.";
  }

  if (status === 403) {
    return "Selected role does not match this account.";
  }

  return "Login failed. Please try again.";
}

export function getAdminRequestErrorMessage(
  error,
  fallback = "Request failed. Please try again."
) {
  const status = error?.response?.status;

  if (status === 401) {
    return "Authentication required. Please log in again.";
  }

  if (status === 403) {
    return "Access denied. Admin privileges are required.";
  }

  if (status === 400 || status === 404) {
    return getSafeServerMessage(error) || fallback;
  }

  return fallback;
}

export function createEmptyProductForm() {
  return {
    name: "",
    category: "",
    imageUrl: "",
    galleryImagesText: "",
    stock: "",
    weightInGrams: "",
    makingChargePercent: "",
    purity: "",
  };
}

export function toProductFormState(product) {
  if (!product || typeof product !== "object") {
    return createEmptyProductForm();
  }

  return {
    id: product.id,
    name: product.name ?? "",
    category: product.category ?? "",
    imageUrl: product.imageUrl ?? "",
    galleryImagesText: Array.isArray(product.galleryImages) ? product.galleryImages.join("\n") : "",
    stock:
      product.stock === null || product.stock === undefined
        ? ""
        : String(product.stock),
    weightInGrams:
      product.weightInGrams === null || product.weightInGrams === undefined
        ? ""
        : String(product.weightInGrams),
    makingChargePercent:
      product.makingChargePercent === null ||
      product.makingChargePercent === undefined
        ? ""
        : String(product.makingChargePercent),
    purity:
      product.purity === null || product.purity === undefined
        ? ""
        : String(product.purity),
  };
}

function parseStrictNonNegativeInt(raw) {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw < 0) {
      return null;
    }
    return raw;
  }

  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function parseFiniteNumber(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }

  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function validateAndBuildProductPayload(form) {
  if (!form || typeof form !== "object") {
    return {
      valid: false,
      error: "Product details are required.",
    };
  }

  const name = typeof form.name === "string" ? form.name.trim() : "";
  const category =
    typeof form.category === "string" ? form.category.trim() : "";
  const imageUrl =
    typeof form.imageUrl === "string" ? form.imageUrl.trim() : "";

  if (!name || !category) {
    return {
      valid: false,
      error: "Product name and category are required.",
    };
  }

  if (!isSafeImageUrl(imageUrl)) {
    return {
      valid: false,
      error:
        "Image URL must be empty, a relative path starting with '/', or an https:// URL.",
    };
  }

  const stock = parseStrictNonNegativeInt(form.stock);
  if (stock === null) {
    return {
      valid: false,
      error: "Stock must be a non-negative whole number.",
    };
  }
  if (stock > MAX_PRODUCT_STOCK) {
    return {
      valid: false,
      error: `Stock must be between 0 and ${MAX_PRODUCT_STOCK}.`,
    };
  }

  const weightInGrams = parseFiniteNumber(form.weightInGrams);
  if (weightInGrams === null || weightInGrams < 0.01) {
    return {
      valid: false,
      error: "Weight in grams must be at least 0.01.",
    };
  }

  const makingChargePercent = parseFiniteNumber(form.makingChargePercent);
  if (makingChargePercent === null || makingChargePercent < 0) {
    return {
      valid: false,
      error: "Making charge percent cannot be negative.",
    };
  }

  let purity = null;
  const hasPurity =
    form.purity !== null &&
    form.purity !== undefined &&
    String(form.purity).trim() !== "";

  if (hasPurity) {
    const parsedPurity = parseStrictNonNegativeInt(form.purity);
    if (parsedPurity === null || parsedPurity < 1 || parsedPurity > 24) {
      return {
        valid: false,
        error: "Purity must be between 1 and 24.",
      };
    }
    purity = parsedPurity;
  }

  const payload = {
    name,
    category,
    imageUrl,
    stock,
    weightInGrams,
    makingChargePercent,
  };
  if (typeof form.galleryImagesText === "string") {
    const images = [...new Set(form.galleryImagesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))]
      .filter((url) => url !== imageUrl);
    if (images.length > 5 || images.some((url) => !isSafeImageUrl(url) || url.length > 1000)) {
      return { valid: false, error: "Add up to five valid gallery image URLs, one per line." };
    }
    payload.galleryImages = images;
  }

  if (purity !== null) {
    payload.purity = purity;
  }

  return {
    valid: true,
    payload,
  };
}
