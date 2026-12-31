import { RotateCw } from 'lucide-react'
import { es } from '@/strings/es'
import { Message } from './Message'
import { Button } from './ui/button'

interface RetryMessageProps {
  failure: { title: string; help: string }
  onRetry: () => void
}

/** Something couldn't be loaded, and trying again can help. */
export function RetryMessage({ failure, onRetry }: RetryMessageProps) {
  const retry = (
    <Button onClick={onRetry}>
      <RotateCw aria-hidden />
      {es.retry}
    </Button>
  )
  return (
    <Message tone="failed" title={failure.title} action={retry}>
      {failure.help}
    </Message>
  )
}
