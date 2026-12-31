import { es } from '@/strings/es'

/** A failed request, identified by the server's stable code. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, status: number) {
    super(`API error ${status}: ${code}`)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export interface Api {
  get<T>(path: string): Promise<T>
  post<T>(path: string, body?: unknown): Promise<T>
}

const TEXTS: Record<string, string | undefined> = es.errors

/** The Spanish text for anything that a request threw. */
export function errorText(error: unknown): string {
  const text = error instanceof ApiError ? TEXTS[error.code] : undefined
  return text ?? es.generalError
}

export function createApi(baseUrl: string): Api {
  return {
    get: (path) => answerOf(fetch(`${baseUrl}${path}`)),
    post: (path, body) => answerOf(fetch(`${baseUrl}${path}`, asJson(body))),
  }
}

function asJson(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

async function answerOf<T>(request: Promise<Response>): Promise<T> {
  const response = await request.catch(() => {
    throw new ApiError('network', 0)
  })
  if (!response.ok) throw new ApiError(await codeOf(response), response.status)
  return (await response.json()) as T
}

async function codeOf(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { code?: unknown } } | null
  return typeof body?.error?.code === 'string' ? body.error.code : 'unknown'
}
