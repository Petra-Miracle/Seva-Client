// Strip trailing slashes so "https://x.app/" + "/api/..." never becomes "//api/...".
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

export async function api<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const isForm = typeof FormData !== "undefined" && options?.body instanceof FormData;
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: isForm ? options?.headers : { "Content-Type": "application/json", ...(options?.headers || {}) },
  });
  if (!res.ok) {
    const raw = await res.text();
    let message = raw;
    try {
      message = JSON.parse(raw).error || raw;
    } catch {
      /* plain-text error */
    }
    throw new Error(friendlyError(message, res.status));
  }
  return res.json();
}

/**
 * Server errors (5xx) and anything that looks like a stack trace or ORM dump never reach the screen:
 * people get a short Indonesian sentence and the raw text goes to the console for developers.
 * Validation messages written for people (4xx, short, single line) pass through unchanged.
 */
function friendlyError(message: string, status: number) {
  const technical =
    status >= 500 ||
    !message ||
    message.length > 240 ||
    message.includes("\n") ||
    /prisma|invocation|stack|ECONN|[A-Z]:\\|\/src\//i.test(message);
  if (!technical) return message;
  if (message) console.warn(`[api ${status}]`, message);
  if (status === 404) return "Data tidak ditemukan.";
  if (status === 401 || status === 403) return "Akses ditolak. Muat ulang halaman lalu coba lagi.";
  if (status >= 500) return "Server sedang bermasalah. Coba lagi sebentar lagi.";
  return `Permintaan gagal (kode ${status}). Coba lagi.`;
}

export const isAbort = (cause: unknown) => cause instanceof Error && cause.name === "AbortError";

export const errorMessage = (cause: unknown, fallback: string) => {
  if (cause instanceof TypeError) return "Layanan API tidak dapat dihubungi. Pastikan backend berjalan.";
  return cause instanceof Error && cause.message ? cause.message : fallback;
};

export const API_URL = API;
