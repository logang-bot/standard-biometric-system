import { Address } from '@/components/Address'
import { Button } from '@/components/ui/button'
import { useSession } from '@/components/useSession'
import type { RecoveryCode } from '@/lib/SessionFeed'
import { es } from '@/strings/es'
import { AccessCard } from './AccessCard'

const TEXTS = es.access.code

/** The only time that this code is shown. */
export function RecoveryCodeScreen({ code, username }: RecoveryCode) {
  const { feed } = useSession()
  return (
    <AccessCard isWide title={TEXTS.title}>
      <p className="font-semibold">{TEXTS.writeItDown}</p>
      <p>{TEXTS.help}</p>
      <p className="rounded-md bg-muted p-4 text-center text-3xl leading-normal font-bold tracking-[0.12em] select-text">
        {code}
      </p>
      <p className="flex items-center justify-center gap-1">
        {TEXTS.username}
        <Address>{username}</Address>
      </p>
      <Button variant="primary" onClick={feed.wroteCodeDown}>
        {TEXTS.confirm}
      </Button>
    </AccessCard>
  )
}
