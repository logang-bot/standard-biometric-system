import { useRef, useState } from 'react'
import { Message } from '@/components/Message'
import { NoTerminalYet } from '@/components/NoTerminalYet'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useAppData } from '@/components/useAppData'
import { useConnection } from '@/components/useConnection'
import type { Terminal } from '@/lib/terminals'
import { es } from '@/strings/es'
import { ApproveDialog } from './ApproveDialog'
import { BlockDialog } from './BlockDialog'
import type { Action } from './TerminalRow'
import { TerminalTable } from './TerminalTable'

interface Question {
  action: Action
  terminal: Terminal
}

export function TerminalsSection() {
  const { reloadTerminals } = useAppData()
  const [question, setQuestion] = useState<Question>()
  const [isAsking, setAsking] = useState(false)
  const [hadAlreadyChanged, setAlreadyChanged] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLElement>(null)

  function ask(action: Action, terminal: Terminal, button: HTMLElement) {
    opener.current = button
    setQuestion({ action, terminal })
    setAlreadyChanged(false)
    setAsking(true)
  }

  const close = () => setAsking(false)

  function showCurrentList() {
    setAlreadyChanged(true)
    reloadTerminals()
    close()
  }

  function giveFocusBack(event: Event) {
    event.preventDefault()
    const target = opener.current?.isConnected ? opener.current : title.current
    target?.focus()
  }

  const Asked = question?.action === 'block' ? BlockDialog : ApproveDialog
  return (
    <Page title={es.sections.terminals} titleRef={title}>
      {hadAlreadyChanged && <Message tone="waiting">{es.errors.terminal_status_changed}</Message>}
      <Terminals onAsk={ask} />
      <Dialog open={isAsking} onOpenChange={setAsking}>
        <DialogContent onCloseAutoFocus={giveFocusBack}>
          {question && (
            <Asked
              terminal={question.terminal}
              onCancel={close}
              onSaved={close}
              onAlreadyChanged={showCurrentList}
            />
          )}
        </DialogContent>
      </Dialog>
    </Page>
  )
}

function Terminals({ onAsk }: { onAsk: (action: Action, terminal: Terminal, button: HTMLElement) => void }) {
  const { status } = useConnection()
  const { terminals, haveTerminalsFailed, reloadTerminals } = useAppData()
  const hasFailed = haveTerminalsFailed || (status === 'closed' && !terminals)
  if (!terminals && !hasFailed) {
    return (
      <p role="status" className="text-muted-foreground">
        {es.terminals.loading}
      </p>
    )
  }
  return (
    <>
      {hasFailed && <RetryMessage failure={es.terminals.loadFailed} onRetry={reloadTerminals} />}
      {!hasFailed && terminals?.length === 0 && <NoTerminalYet appearsHere />}
      {terminals && terminals.length > 0 && <TerminalTable terminals={terminals} onAsk={onAsk} />}
    </>
  )
}
