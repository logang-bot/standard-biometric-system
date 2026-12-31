import { FingerprintPattern } from 'lucide-react'
import { es } from '@/strings/es'
import { Address } from './Address'
import { EmptyState } from './EmptyState'

const { howToConnect, none } = es.terminals

/** The first time the application is used. */
export function NoTerminalYet({ appearsHere = false }: { appearsHere?: boolean }) {
  return (
    <EmptyState icon={FingerprintPattern} title={none}>
      {howToConnect.before}
      <Address>{howToConnect.port}</Address>
      {howToConnect.after}
      {appearsHere && howToConnect.thenApprove}
    </EmptyState>
  )
}
