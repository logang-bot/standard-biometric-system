import { useSyncExternalStore } from 'react'
import type { Feed } from './Feed'

export function useFeed<T>(feed: Feed<T>): T {
  return useSyncExternalStore(feed.onChange, () => feed.current)
}
