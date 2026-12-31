import type { EventClient, ServerEvent } from './events'
import type { DatabaseStatus, Health } from './systemStatus'

/** Calls back each time the data has to be asked for again: when the page
 *  connects, also for the first time, when it missed events, and when the
 *  database returns. Also when it stops, because the answer is then what says
 *  that the data can't be loaded. Returns how to stop. */
export function onServerReload(client: EventClient, reload: () => void): () => void {
  return client.onEvent((event) => {
    if (changesWhatCanBeLoaded(event)) reload()
  })
}

/** While the database is still connecting, another event is about to arrive. */
function changesWhatCanBeLoaded({ type, data }: ServerEvent): boolean {
  if (type === 'resync') return true
  if (type === 'hello') return (data as Health).database.state !== 'connecting'
  return type === 'database.changed' && (data as DatabaseStatus).state !== 'connecting'
}
