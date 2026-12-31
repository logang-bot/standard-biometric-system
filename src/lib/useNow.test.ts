import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useNow, useToday } from './useNow'

beforeEach(() => {
  vi.useFakeTimers()
})

it('gives the time again every second', () => {
  vi.setSystemTime('2026-12-28T18:36:00Z')
  const { result } = renderHook(useNow)
  act(() => vi.advanceTimersByTime(12_000))
  expect(result.current.toISOString()).toBe('2026-12-28T18:36:12.000Z')
})

it('changes the day at midnight in Bolivia, and only then', () => {
  vi.setSystemTime('2026-12-29T03:59:00Z')
  const renders = vi.fn()
  const { result } = renderHook(() => {
    renders()
    return useToday()
  })
  act(() => vi.advanceTimersByTime(58_000))
  expect(result.current).toBe('2026-12-28')
  expect(renders).toHaveBeenCalledTimes(1)
  act(() => vi.advanceTimersByTime(3_000))
  expect(result.current).toBe('2026-12-29')
})

it('stops when nobody uses it', () => {
  const { unmount } = renderHook(useNow)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
