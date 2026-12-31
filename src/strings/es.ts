import { access } from './es/access'
import { history } from './es/history'
import { settings } from './es/settings'
import { users } from './es/users'

/** Every text shown to users, in Bolivian Spanish. The parts are only for this
 *  file: everything else takes its texts from here. */
export const es = {
  appName: 'Asistencia',
  version: (version: string) => `Versión ${version}`,

  sections: {
    label: 'Secciones',
    punches: 'Marcaciones',
    terminals: 'Terminales',
    users: 'Usuarios',
    history: 'Historial',
    settings: 'Ajustes',
    system: 'Estado del sistema',
    withPending: (section: string, count: number) =>
      count === 1 ? `${section}, 1 pendiente` : `${section}, ${count} pendientes`,
  },

  retry: 'Reintentar',
  cancel: 'Cancelar',

  access,
  users,
  history,
  settings,

  punches: {
    today: 'Hoy',
    tableOfToday: 'Marcaciones de hoy',
    tableOf: (date: string) => `Marcaciones del ${date}`,
    unit: (count: number) => (count === 1 ? 'marcación' : 'marcaciones'),
    count: (count: number) => (count === 1 ? '1 marcación' : `${count} marcaciones`),
    columns: {
      time: 'Hora',
      employee: 'N.º de empleado',
      kind: 'Tipo',
      method: 'Método',
      terminal: 'Terminal',
    },
    isNew: 'Nueva',
    kinds: {
      entry: 'Entrada',
      exit: 'Salida',
      break_out: 'Salida a descanso',
      break_in: 'Regreso de descanso',
      overtime_in: 'Entrada extra',
      overtime_out: 'Salida extra',
      other: 'Otro',
    },
    methods: {
      password: 'Contraseña',
      fingerprint: 'Huella',
      card: 'Tarjeta',
      face: 'Rostro',
      other: 'Otro',
    },
    earlier: 'Ver marcaciones anteriores',
    bringingEarlier: 'Cargando…',
    noEarlier: 'No hay marcaciones anteriores.',
    loading: 'Cargando marcaciones…',
    noneToday: 'Todavía no hay marcaciones hoy',
    noneTodayHelp: 'Aparecen aquí apenas alguien marca en el terminal.',
    loadFailed: {
      title: 'No se pudieron cargar las marcaciones',
      help: 'No se perdió ninguna. Intenta de nuevo en unos segundos.',
    },
    outOfDate: {
      title: 'Puede que falten las marcaciones más recientes',
      help: 'No hay conexión con el servidor. La lista se actualiza sola cuando vuelva.',
    },
    waiting: {
      title: (count: number) => (count === 1 ? 'Hay un terminal pendiente' : `Hay ${count} terminales pendientes`),
      help: (count: number) =>
        count === 1
          ? 'Sus marcaciones no se guardan hasta que lo apruebes.'
          : 'Sus marcaciones no se guardan hasta que los apruebes.',
      helpWithoutAdmin: (count: number) =>
        count === 1
          ? 'Sus marcaciones no se guardan hasta que alguien de Administración lo apruebe.'
          : 'Sus marcaciones no se guardan hasta que alguien de Administración los apruebe.',
      action: 'Ver terminales',
    },
  },

  terminals: {
    columns: {
      name: 'Nombre',
      serialNumber: 'Número de serie',
      status: 'Estado',
      lastContact: 'Último contacto',
      actions: 'Acciones',
    },
    unnamed: 'Sin nombre',
    statuses: { pending: 'Pendiente', approved: 'Aprobado', blocked: 'Bloqueado' },
    waitingForAdmin: (count: number) =>
      count === 1
        ? 'Alguien de Administración tiene que aprobarlo para que sus marcaciones se guarden.'
        : 'Alguien de Administración tiene que aprobarlos para que sus marcaciones se guarden.',
    connected: 'Conectado',
    unknown: 'Desconocido',
    disconnectedSince: (moment: string) => `Sin conexión desde ${moment}`,
    missingPunches: 'Sus marcaciones faltarán hasta que se conecte.',
    lastContact: (when: string) => `Último contacto ${when}`,
    loading: 'Cargando terminales…',
    none: 'Todavía no hay ningún terminal',
    howToConnect: {
      before: 'En el terminal, abre la configuración del servidor (ADMS) y escribe la dirección de esta PC y el puerto ',
      port: '8081',
      after: '.',
      thenApprove: ' Aparecerá aquí para que lo apruebes.',
    },
    loadFailed: {
      title: 'No se pudieron cargar los terminales',
      help: 'Intenta de nuevo en unos segundos.',
    },
    approve: {
      action: 'Aprobar',
      actionOn: (terminal: string) => `Aprobar ${terminal}`,
      title: 'Aprobar terminal',
      help: 'Compara este número de serie con la etiqueta del equipo. Apruébalo solo si son iguales.',
      name: 'Nombre del terminal',
      example: 'Entrada principal',
      saving: 'Aprobando…',
      failed: 'No se pudo aprobar el terminal. Intenta de nuevo en unos segundos.',
    },
    block: {
      action: 'Bloquear',
      actionOn: (terminal: string) => `Bloquear ${terminal}`,
      title: (terminal: string) => `¿Bloquear «${terminal}»?`,
      help: 'Se rechazará todo lo que envíe desde ahora. Las marcaciones que ya envió se conservan, y puedes aprobarlo de nuevo más adelante.',
      confirm: 'Bloquear terminal',
      saving: 'Bloqueando…',
      failed: 'No se pudo bloquear el terminal. Intenta de nuevo en unos segundos.',
    },
  },

  status: {
    server: 'Servidor',
    database: 'Base de datos',
    of: (part: string, state: string) => `${part}: ${state}`,
  },

  serverStates: {
    connecting: {
      text: 'Conectando…',
      help: 'Esperando la respuesta del servicio de asistencia. Suele tardar unos segundos.',
    },
    open: { text: 'Conectado' },
    closed: {
      text: 'Sin conexión, reintentando…',
      help: 'El servicio de asistencia no responde. Revisa que esté iniciado en esta PC. La conexión se recupera sola.',
    },
  },

  databaseStates: {
    unknown: {
      text: 'Desconocido',
      help: 'Se sabrá cuando el servidor responda. Primero resuelve la conexión con el servidor.',
    },
    connecting: {
      text: 'Conectando…',
      help: 'El servidor está preparando la base de datos. Suele tardar unos segundos.',
    },
    connected: { text: 'Conectada' },
    unavailable: {
      text: 'Sin conexión, reintentando…',
      help: 'La conexión se recupera sola. Si sigue así en unos minutos, avisa a quien cuida esta PC, para que revise que PostgreSQL esté iniciado y que la configuración del servidor sea correcta.',
    },
    too_new: {
      text: 'Creada por una versión más nueva',
      help: 'Avisa a quien cuida esta PC, para que actualice el servidor a la versión más reciente. No se cambió ningún dato.',
    },
    migration_failed: {
      text: 'No se pudo actualizar',
      help: 'La actualización de la base de datos falló y se deshizo. Avisa a soporte: el detalle está en el registro del servidor.',
    },
  },

  dates: {
    date: (weekday: string, day: string, month: string) => `${weekday} ${day} de ${month}`,
    withYear: (date: string, year: string) => `${date} de ${year}`,
    time: (time: string) => `las ${time}`,
    atTime: (time: string) => `a las ${time}`,
    dateAndTime: (date: string, time: string) => `el ${date} a las ${time}`,
    secondsAgo: (seconds: number) => `hace ${seconds} s`,
    minutesAgo: (minutes: number) => `hace ${minutes} min`,
    hoursAgo: (hours: number) => `hace ${hours} h`,
    daysAgo: (days: number) => (days === 1 ? 'hace 1 día' : `hace ${days} días`),
  },

  settingsError: {
    title: 'No se pudo leer la configuración',
    file: 'Archivo',
    problems: {
      damaged: 'El archivo de configuración está dañado o no se puede leer.',
      invalid_address: 'La dirección del servidor no es válida. Debe ser como http://127.0.0.1:8080.',
      other_pc: 'La dirección del servidor es de otra PC. Esta versión solo se conecta a un servidor en la misma PC.',
    },
    solution: 'Corrige el archivo, o bórralo para usar la dirección normal, y vuelve a abrir la aplicación.',
  },

  errors: {
    network: 'No se pudo conectar con el servidor.',
    forbidden_origin: 'Esta página no tiene permiso para usar el servidor.',
    not_found: 'No se encontró lo que se pidió.',
    bad_request: 'El servidor no entendió la solicitud.',
    invalid_name: 'Escribe un nombre para reconocerlo.',
    invalid_username: 'Usa de 3 a 30 caracteres: letras sin tilde ni ñ, números, puntos o guiones.',
    invalid_password: 'Usa al menos 8 caracteres.',
    same_password: 'Elige una distinta de la actual.',
    session_required: 'Tu sesión terminó. Inicia sesión de nuevo.',
    wrong_credentials: 'El usuario o la contraseña no son correctos.',
    forbidden_role: 'Tu rol no permite hacer esto.',
    password_change_required: 'Primero elige tu propia contraseña.',
    wrong_password: 'Esta no es tu contraseña actual.',
    wrong_recovery_code: 'El código no es correcto, o ya se usó.',
    name_taken: 'Ya hay un terminal aprobado con ese nombre.',
    username_taken: 'Ya hay un usuario con ese nombre de usuario.',
    last_admin: 'Tiene que haber otra persona activa de Administración.',
    setup_done: 'La configuración inicial ya estaba hecha. Inicia sesión.',
    not_an_admin: 'Ese usuario no administra el sistema o está desactivado.',
    terminal_status_changed: 'El estado de este terminal ya había cambiado. Esta es la lista actual.',
    too_many_attempts: 'Demasiados intentos. Espera 30 segundos e intenta de nuevo.',
    database_unavailable: 'La base de datos no está disponible. Intenta de nuevo en unos segundos.',
    internal: 'Ocurrió un error en el servidor. Intenta de nuevo.',
  },
  generalError: 'Ocurrió un error. Intenta de nuevo.',
}
