/** A failed request, with a plain message and one for each field at fault. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

/** True when the record asked for doesn't exist, or no longer does. */
export const isMissing = (error: Error | null) => error instanceof ApiError && error.status === 404

const NO_ANSWER = "Accountable isn't responding. Check that it's still running."

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    })
  } catch {
    throw new ApiError(0, NO_ANSWER)
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (response.ok && data !== null) return data as T
  // When the backend is down, the answer comes from the development server and isn't JSON
  throw new ApiError(response.status, data?.message ?? NO_ANSWER, data?.fields)
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

/** Turns values into "?a=1&b=2", leaving out the empty ones. */
export function toQuery(values: Record<string, string | number | null | undefined>): string {
  const entries = Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  return entries.length ? `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)]))}` : ''
}
