import { Loading } from '@/components/Loading'
import { Page } from '@/components/Page'
import { RetryMessage } from '@/components/RetryMessage'
import { useWhole } from '@/lib/useWhole'
import { es } from '@/strings/es'
import { CompanyCard, type Company } from './CompanyCard'
import { RecoveryCodeCard } from './RecoveryCodeCard'

/** What is decided once for the whole company. */
export function SettingsSection() {
  const { loaded: company, hasFailed, reload } = useWhole<Company>('/api/company')
  return (
    <Page title={es.sections.settings}>
      {hasFailed && <RetryMessage failure={es.settings.loadFailed} onRetry={reload} />}
      {!hasFailed && !company && <Loading>{es.settings.loading}</Loading>}
      {company && (
        <>
          <CompanyCard name={company.name} />
          <RecoveryCodeCard />
        </>
      )}
    </Page>
  )
}
