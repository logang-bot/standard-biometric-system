import { useEffect, useState } from 'react'
import { useConnection } from '@/components/useConnection'
import { onServerReload } from './serverReload'
import { useFeed } from './useFeed'
import { WholeFeed, type Whole } from './WholeFeed'

export interface LoadedWhole<T> extends Whole<T> {
  reload: () => Promise<void>
}

/** Keeps it up to date while its section is open. `changedBy` is the event
 *  that says that it is no longer the same. */
export function useWhole<T>(path: string, changedBy?: string): LoadedWhole<T> {
  const { api, client, status } = useConnection()
  const [feed] = useState(() => new WholeFeed<T>(api, path))
  useEffect(() => {
    void feed.reload()
    const stopReloads = onServerReload(client, feed.reload)
    const stopChanges = client.onEvent(({ type }) => type === changedBy && feed.reload())
    return () => [stopReloads, stopChanges].forEach((stop) => stop())
  }, [client, feed, changedBy])
  const { loaded, hasFailed } = useFeed(feed)
  return { loaded, hasFailed: hasFailed || (status === 'closed' && !loaded), reload: feed.reload }
}
