import { useEffect, useRef, useState } from 'react'
import { useConnection } from '@/components/useConnection'
import type { EventClient } from './events'
import { PunchesFeed, type PunchesOnScreen } from './PunchesFeed'
import { onServerReload } from './serverReload'
import { useFeed } from './useFeed'
import { useToday } from './useNow'

export interface LoadedPunches extends PunchesOnScreen {
  reload: () => void
  bringEarlier: () => void
}

/** The punches of the section, from when it opens until it closes. */
export function usePunches(): LoadedPunches {
  const { api, client } = useConnection()
  const [feed] = useState(() => new PunchesFeed(api))
  useEffect(() => follow(client, feed), [client, feed])
  useTellNewDay(feed)
  return { ...useFeed(feed), reload: feed.reload, bringEarlier: feed.bringEarlier }
}

/** The section can open when the page has been connected for a while. */
function follow(client: EventClient, feed: PunchesFeed): () => void {
  feed.start()
  if (client.status === 'open') feed.reload()
  const stopReloads = onServerReload(client, feed.reload)
  const stopAdded = client.onEvent(({ type, data }) => {
    if (type === 'punches.added') feed.added((data as { days: string[] }).days)
  })
  return () => [stopReloads, stopAdded, () => feed.stop()].forEach((stop) => stop())
}

function useTellNewDay(feed: PunchesFeed): void {
  const today = useToday()
  const known = useRef(today)
  useEffect(() => {
    if (known.current !== today) feed.dayChanged()
    known.current = today
  }, [today, feed])
}
