const BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
let token: string | null = sessionStorage.getItem("nail.session");
export function setToken(value: string | null) {
  token = value;
  value
    ? sessionStorage.setItem("nail.session", value)
    : sessionStorage.removeItem("nail.session");
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(BASE + path, { ...options, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiError(
      0,
      "Cannot reach SAM-XR. Check that the backend is running and try again.",
    );
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event("nail:session-expired"));
    }
    throw new ApiError(
      response.status,
      typeof data.detail === "string"
        ? data.detail
        : response.status === 422
          ? "Check your input and try again."
          : `Request failed (${response.status}).`,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
export const remove = (path: string) => api<void>(path, { method: "DELETE" });
