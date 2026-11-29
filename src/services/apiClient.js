const baseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8080")
  .replace(/\/+$/, "");

export function resolverUrlImagen(ruta) {
  return /^\/api\/v1\/imagen-producto\/archivo\/[0-9a-f-]+\.bmp$/.test(ruta) ? baseUrl + ruta : ruta;
}

export const sessionTokenKey = "shoparmas.accessToken";
export const sessionRejectedEvent = "shoparmas:session-rejected";

export class ApiError extends Error {
  constructor(status) {
    super(`La API respondió con HTTP ${status}.`);
    this.status = status;
  }
}

export async function request(path, {
  method = "GET",
  accept = "application/json",
  body,
  signal,
  authenticated = false,
  token,
  leerProblema = false,
} = {}) {
  const headers = { Accept: accept };
  const accessToken = authenticated
    ? token ?? sessionStorage.getItem(sessionTokenKey)
    : null;

  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers["Content-Type"] = "application/json";

  const response = await fetch(`${baseUrl}${path}`, {
    ...(method !== "GET" && { method }),
    headers,
    signal,
    ...(body !== undefined && { body: multipart ? body : JSON.stringify(body) }),
  });

  if (!response.ok) {
    if (response.status === 401 && accessToken &&
        sessionStorage.getItem(sessionTokenKey) === accessToken) {
      window.dispatchEvent(new CustomEvent(sessionRejectedEvent, { detail: accessToken }));
    }
    const error = new ApiError(response.status);
    if (leerProblema && response.headers?.get("content-type")?.includes("application/problem+json")) {
      const problema = await response.json().catch(() => null);
      error.codigo = problema?.codigo;
      if (problema?.codigo) error.detalle = problema.detail;
    }
    throw error;
  }

  return response.status === 204 ? undefined : response.json();
}

export function getHal(path, signal) {
  return request(path, { accept: "application/hal+json", signal });
}
