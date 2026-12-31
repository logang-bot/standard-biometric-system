import { useEffect, useState } from 'react'
import { useConnection } from '@/components/useConnection'
import { ActivityFeed, type ActivityOnScreen } from './ActivityFeed'
import { onServerReload } from './serverReload'
import { useFeed } from './useFeed'

export interface LoadedActivity extends ActivityOnScreen {
  retry: () => void
  bringEarlier: () => void
}

/** The history, from when its section opens until it closes. */
export function useActivity(): LoadedActivity {
  const { api, client, status } = useConnection()
  const [feed] = useState(() => new ActivityFeed(api))
  useEffect(() => {
    void feed.loadNewest()
    return onServerReload(client, feed.loadNewest)
  }, [client, feed])
  const shown = useFeed(feed)
  const hasFailed = shown.hasFailed || (status === 'closed' && !shown.entries)
  return { ...shown, hasFailed, retry: feed.retry, bringEarlier: feed.bringEarlier }
}
