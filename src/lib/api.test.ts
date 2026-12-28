import { expect, it, vi } from 'vitest'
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
  expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:8080/api/health')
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
