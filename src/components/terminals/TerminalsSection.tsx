import { useRef, useState } from 'react'
import { useQuestion } from '@/components/forms/useQuestion'
import { Loading } from '@/components/Loading'
import { Message } from '@/components/Message'
import { NoTerminalYet } from '@/components/NoTerminalYet'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useAppData } from '@/components/useAppData'
import { useConnection } from '@/components/useConnection'
import { useUser } from '@/components/useSession'
import { countPending, type Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
import { ApproveDialog } from './ApproveDialog'
import { BlockDialog } from './BlockDialog'
import type { Action, Ask } from './TerminalRow'
import { TerminalTable } from './TerminalTable'

interface Question {
  action: Action
  terminal: Terminal
}

export function TerminalsSection() {
  const { reloadTerminals } = useAppData()
  const title = useRef<HTMLHeadingElement>(null)
  const question = useQuestion<Question>(title)
  const [hadAlreadyChanged, setAlreadyChanged] = useState(false)

  function ask(action: Action, terminal: Terminal, button: HTMLElement) {
    setAlreadyChanged(false)
    question.ask({ action, terminal }, button)
  }

  function showCurrentList() {
    setAlreadyChanged(true)
    reloadTerminals()
    question.close()
  }

  const { about, close } = question
  const Asked = about?.action === 'block' ? BlockDialog : ApproveDialog
  return (
    <Page title={es.sections.terminals} titleRef={title}>
      {hadAlreadyChanged && <Message tone="waiting">{es.errors.terminal_status_changed}</Message>}
      <Terminals onAsk={ask} />
      <Dialog open={question.isOpen} onOpenChange={close}>
        <DialogContent onCloseAutoFocus={question.giveFocusBack}>
          {about && (
            <Asked terminal={about.terminal} onCancel={close} onSaved={close} onAlreadyChanged={showCurrentList} />
          )}
        </DialogContent>
      </Dialog>
    </Page>
  )
}

function Terminals({ onAsk }: { onAsk: Ask }) {
  const { status } = useConnection()
  const { terminals, haveTerminalsFailed, reloadTerminals } = useAppData()
  const isAdmin = useUser().role === 'admin'
  const pending = countPending(terminals)
  const isWaiting = !isAdmin && pending > 0
  const hasFailed = haveTerminalsFailed || (status === 'closed' && !terminals)
  if (!terminals && !hasFailed) {
    return <Loading>{es.terminals.loading}</Loading>
  }
  return (
    <>
      {isWaiting && (
        <Message tone="waiting" title={es.punches.waiting.title(pending)}>
          {es.terminals.waitingForAdmin(pending)}
        </Message>
      )}
      {hasFailed && <RetryMessage failure={es.terminals.loadFailed} onRetry={reloadTerminals} />}
      {!hasFailed && terminals?.length === 0 && <NoTerminalYet appearsHere />}
      {terminals && terminals.length > 0 && <TerminalTable terminals={terminals} onAsk={isAdmin ? onAsk : undefined} />}
    </>
  )
}
