import { beforeEach, describe, expect, it, vi } from 'vitest'
import { es } from '@/strings/es'
import { createApi, errorText } from './api'

const api = createApi('http://127.0.0.1:8080')

function serverAnswers(status: number, body: string) {
  const answer = vi.fn(() => Promise.resolve(new Response(body, { status })))
  vi.stubGlobal('fetch', answer)
  return answer
}

const textAfterFailing = () => api.get('/api/health').then(() => 'it worked', errorText)

it('returns the data', async () => {
  const fetch = serverAnswers(200, '{"version":"1"}')
  await expect(api.get('/api/health')).resolves.toEqual({ version: '1' })
  expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:8080/api/health', { method: 'GET', headers: {}, body: undefined })
})

it('gives the Spanish text of a known code, and never the message of the server', async () => {
  serverAnswers(503, '{"error":{"code":"database_unavailable","message":"the database is not connected"}}')
  await expect(textAfterFailing()).resolves.toBe(es.errors.database_unavailable)
})

it.each(['{"error":{"code":"something_new"}}', '{}', 'null', '<html>'])('gives the general text for %s', async (body) => {
  serverAnswers(500, body)
  await expect(textAfterFailing()).resolves.toBe(es.generalError)
})

it('has its own text when the server cannot be reached', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(textAfterFailing()).resolves.toBe(es.errors.network)
})

it('sends what is going to change as JSON, and returns the answer', async () => {
  const fetch = serverAnswers(200, '{"id":1}')
  await expect(api.post('/api/terminals/1/approve', { name: 'Entrada' })).resolves.toEqual({ id: 1 })
  expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:8080/api/terminals/1/approve', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"name":"Entrada"}',
  })
})

it('a change that fails has the code of the server', async () => {
  serverAnswers(409, '{"error":{"code":"name_taken","message":"taken"}}')
  await expect(api.post('/api/terminals/1/block')).rejects.toMatchObject({ code: 'name_taken', status: 409 })
})

describe('with a session', () => {
  const rejected = vi.fn()
  const withKey = createApi('http://127.0.0.1:8080', { key: 'the key', rejected })

  beforeEach(() => rejected.mockClear())

  it.each(['get', 'post', 'put', 'patch', 'delete'] as const)('a %s has its key', async (method) => {
    const fetch = serverAnswers(200, '{}')
    await withKey[method]('/api/users')
    const [, request] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(request).toMatchObject({ method: method.toUpperCase(), headers: { authorization: 'Bearer the key' } })
  })

  it('says when the server no longer accepts it, and only then', async () => {
    serverAnswers(503, '{"error":{"code":"database_unavailable"}}')
    await expect(withKey.get('/api/users')).rejects.toMatchObject({ status: 503 })
    expect(rejected).not.toHaveBeenCalled()
    serverAnswers(401, '{"error":{"code":"session_required"}}')
    await expect(withKey.get('/api/users')).rejects.toMatchObject({ code: 'session_required' })
    expect(rejected).toHaveBeenCalledWith('the key')
  })
})

it('accepts an answer without a body', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 204 })))
  await expect(api.delete('/api/session')).resolves.toBeUndefined()
})
