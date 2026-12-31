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
  put<T>(path: string, body?: unknown): Promise<T>
  patch<T>(path: string, body?: unknown): Promise<T>
  delete(path: string): Promise<void>
}

/** Has the key that goes with each request, while there is a session. */
export interface KeyHolder {
  readonly key: string | undefined
  readonly rejected: (key: string) => void
}

const NOBODY: KeyHolder = { key: undefined, rejected: () => {} }

const TEXTS: Record<string, string | undefined> = es.errors

/** The Spanish text for anything that a request threw. */
export function errorText(error: unknown): string {
  return TEXTS[codeOf(error)] ?? es.generalError
}

export function codeOf(error: unknown): string {
  return error instanceof ApiError ? error.code : 'unknown'
}

export function createApi(baseUrl: string, holder: KeyHolder = NOBODY): Api {
  const ask = askTo(baseUrl, holder)
  return {
    get: (path) => ask('GET', path),
    post: (path, body) => ask('POST', path, body),
    put: (path, body) => ask('PUT', path, body),
    patch: (path, body) => ask('PATCH', path, body),
    delete: (path) => ask('DELETE', path),
  }
}

/** Each request has the key of the session that is open at that moment. */
function askTo(baseUrl: string, holder: KeyHolder) {
  return <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const { key } = holder
    const answer = answerOf<T>(fetch(`${baseUrl}${path}`, requestWith(method, key, body)))
    return key ? answer.catch((error) => tellIfRejected(error, () => holder.rejected(key))) : answer
  }
}

function requestWith(method: string, key: string | undefined, body: unknown): RequestInit {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (key) headers.authorization = `Bearer ${key}`
  return { method, headers, body: JSON.stringify(body) }
}

async function answerOf<T>(request: Promise<Response>): Promise<T> {
  const response = await request.catch(() => {
    throw new ApiError('network', 0)
  })
  if (!response.ok) throw new ApiError(await codeIn(response), response.status)
  return (response.status === 204 ? undefined : await response.json()) as T
}

async function codeIn(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { code?: unknown } } | null
  return typeof body?.error?.code === 'string' ? body.error.code : 'unknown'
}

function tellIfRejected(error: unknown, tell: () => void): never {
  if (codeOf(error) === 'session_required') tell()
  throw error
}
