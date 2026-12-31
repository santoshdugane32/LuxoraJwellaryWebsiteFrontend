export const AUTH_TOKEN_KEY = "user";
export const CART_STORAGE_KEY = "cart";

export function resolveApiBaseUrl(
  configuredUrl,
  devFallback = "",
  isProd = false
) {
  const trimmed =
    typeof configuredUrl === "string"
      ? configuredUrl.trim().replace(/\/+$/, "")
      : "";

  if (trimmed) {
    return trimmed;
  }

  if (isProd) {
    throw new Error(
      "Missing required environment variable VITE_API_BASE_URL in production mode."
    );
  }

  return typeof devFallback === "string"
    ? devFallback.trim().replace(/\/+$/, "")
    : "";
}

const isProdEnv =
  typeof import.meta.env !== "undefined" && Boolean(import.meta.env.PROD);

const isDevEnv =
  typeof import.meta.env !== "undefined" && Boolean(import.meta.env.DEV);

const rawApiBaseUrl =
  typeof import.meta.env !== "undefined"
    ? (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "")
    : "";

export const API_BASE_URL = resolveApiBaseUrl(
  rawApiBaseUrl,
  isDevEnv ? "http://localhost:8080" : ""
);

export function apiUrl(
  path,
  { baseUrl = API_BASE_URL, devFallback = "", isProd = isProdEnv } = {}
) {
  const resolvedBase = resolveApiBaseUrl(baseUrl, devFallback, isProd);
  const normalizedPath = `/${String(path || "").replace(/^\/+/, "")}`;
  return `${resolvedBase}${normalizedPath}`;
}

export function getAuthToken() {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }

  const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
  if (!token || typeof token !== "string") {
    return null;
  }

  const trimmed = token.trim();
  return trimmed ? trimmed : null;
}

export function getAuthHeaders(token = getAuthToken()) {
  if (!token) {
    return {};
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}
