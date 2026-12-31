import { useEffect, useState } from 'react'
import { useConnection } from '@/components/useConnection'
import type { EventClient } from './events'
import { onServerReload } from './serverReload'
import type { Terminal } from './terminals'
import { TerminalsFeed, type TerminalsOnScreen } from './TerminalsFeed'
import { useFeed } from './useFeed'

export interface LoadedTerminals extends TerminalsOnScreen {
  reloadTerminals: () => void
  changeTerminal: (changed: Terminal) => void
}

export function useTerminals(): LoadedTerminals {
  const { api, client } = useConnection()
  const [feed] = useState(() => new TerminalsFeed(api))
  useEffect(() => follow(client, feed), [client, feed])
  return { ...useFeed(feed), reloadTerminals: feed.reload, changeTerminal: feed.changed }
}

/** The session can have started in the channel before the application was on
 *  screen, for example while the recovery code was. */
function follow(client: EventClient, feed: TerminalsFeed): () => void {
  void feed.reload()
  const stopReloads = onServerReload(client, feed.reload)
  const stopChanges = client.onEvent(({ type, data }) => {
    if (type === 'terminal.changed') feed.changed(data as Terminal)
  })
  return () => [stopReloads, stopChanges].forEach((stop) => stop())
}
