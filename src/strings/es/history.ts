type Sentence = (subject: string) => string

const actions = {
  setup_done: () => 'Hizo la configuración inicial',
  user_created: (user) => `Creó a ${user}`,
  user_edited: (user) => `Editó a ${user}`,
  user_deactivated: (user) => `Desactivó a ${user}`,
  user_reactivated: (user) => `Reactivó a ${user}`,
  temporary_password_given: (user) => `Dio una contraseña temporal a ${user}`,
  password_changed: () => 'Cambió su contraseña',
  password_recovered: () => 'Recuperó su contraseña con el código',
  recovery_code_created: () => 'Creó otro código de recuperación',
  terminal_approved: (terminal) => `Aprobó el terminal «${terminal}»`,
  terminal_blocked: (terminal) => `Bloqueó el terminal «${terminal}»`,
  company_renamed: () => 'Cambió el nombre de la empresa',
} satisfies Record<string, Sentence>

/** The section Historial. */
export const history = {
  columns: { when: 'Cuándo', who: 'Quién', what: 'Qué', values: 'Antes → después' },
  actions: actions as Record<string, Sentence | undefined>,
  /** Of a newer server, or a mistake. */
  unknownAction: 'Hizo un cambio que esta versión no conoce',
  fields: { name: 'Nombre', username: 'Usuario', role: 'Rol', active: 'Estado', status: 'Estado' },
  value: (field: string, before: string, after: string) => `${field}: ${before} → ${after}`,
  earlier: 'Ver cambios anteriores',
  bringingEarlier: 'Cargando…',
  noEarlier: 'No hay cambios anteriores.',
  loading: 'Cargando historial…',
  loadFailed: {
    title: 'No se pudo cargar el historial',
    help: 'Intenta de nuevo en unos segundos.',
  },
}
