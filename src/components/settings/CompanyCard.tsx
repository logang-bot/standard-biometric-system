import { Field } from '@/components/forms/Field'
import { Form } from '@/components/forms/Form'
import { FormProblem } from '@/components/forms/FormProblem'
import { SubmitButton } from '@/components/forms/SubmitButton'
import { useForm } from '@/components/forms/useForm'
import { StateText } from '@/components/StateText'
import { Card } from '@/components/ui/card'
import { useConnection } from '@/components/useConnection'
import { missing } from '@/lib/checks'
import { useForAWhile } from '@/lib/useForAWhile'
import { es } from '@/strings/es'

const TEXTS = es.settings.company
const { fields, problems } = es.access
const SAVED_FOR_MS = 4000

export interface Company {
  name: string
}

export function CompanyCard({ name }: Company) {
  const { api } = useConnection()
  const saved = useForAWhile(SAVED_FOR_MS)
  const company = useForm({
    first: { name },
    check: (values) => ({ name: missing(values.name, problems.companyMissing) }),
    send: (values) => api.put<Company>('/api/company', { name: values.name }),
    onSaved: saved.start,
  })
  const { onWrite, ...field } = company.field('name')

  function write(text: string) {
    onWrite(text)
    saved.stop()
  }

  return (
    <Card className="gap-4 p-6">
      <h3 className="text-lg font-bold">{TEXTS.title}</h3>
      <Form form={company}>
        <div className="max-w-120">
          <Field label={fields.company} maxLength={100} {...field} onWrite={write} />
        </div>
        <FormProblem problem={company.problem} failed={TEXTS.failed} />
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton texts={TEXTS} isSaving={company.isSaving} />
          <span role="status">{saved.isTrue && <StateText tone="working">{TEXTS.saved}</StateText>}</span>
        </div>
      </Form>
    </Card>
  )
}
