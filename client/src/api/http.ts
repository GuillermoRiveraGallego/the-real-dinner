/**
 * Cliente HTTP de la API.
 * - VITE_API_URL: origen del backend (p. ej. https://donde-cenamos-api.onrender.com). Vacío = mismo origen.
 * - Las escrituras fallan explícitamente sin conexión: nunca se simulan como completadas.
 */
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export class OfflineError extends ApiError {
  constructor(message = 'Sin conexión: no se ha guardado nada. Inténtalo cuando vuelvas a tener red.') {
    super(message, 0);
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function api<T>(path: string, options: { method?: Method; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const isWrite = method !== 'GET';
  if (isWrite && typeof navigator !== 'undefined' && navigator.onLine === false) throw new OfflineError();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? (isWrite ? 20_000 : 15_000));
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (isWrite) throw new OfflineError('No se pudo conectar con el servidor: el cambio NO se ha guardado.');
    if ((err as Error).name === 'AbortError') throw new ApiError('El servidor está tardando demasiado', 0);
    throw new OfflineError('No se pudo conectar con el servidor');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) {
    const d = data as { error?: string; fields?: Record<string, string> } | null;
    throw new ApiError(d?.error ?? `Error ${res.status}`, res.status, d?.fields);
  }
  return data as T;
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Algo ha salido mal');
