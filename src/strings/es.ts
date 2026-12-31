/** Every text shown to users, in Bolivian Spanish. */
export const es = {
  appName: 'Asistencia',
  version: (version: string) => `Versión ${version}`,

  status: {
    title: 'Estado del sistema',
    server: 'Servidor',
    database: 'Base de datos',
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
      help: 'PostgreSQL no responde o no acepta al usuario. Revisa que esté iniciado y que la configuración del servidor sea correcta. La conexión se recupera sola.',
    },
    too_new: {
      text: 'Creada por una versión más nueva',
      help: 'Actualiza el servidor a la versión más reciente. No se cambió ningún dato.',
    },
    migration_failed: {
      text: 'No se pudo actualizar',
      help: 'La actualización de la base de datos falló y se deshizo. Avisa a soporte: el detalle está en el registro del servidor.',
    },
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
    name_taken: 'Ya hay un terminal aprobado con ese nombre.',
    terminal_status_changed: 'El estado de este terminal ya había cambiado. Esta es la lista actual.',
    database_unavailable: 'La base de datos no está disponible. Intenta de nuevo en unos segundos.',
    internal: 'Ocurrió un error en el servidor. Intenta de nuevo.',
  },
  generalError: 'Ocurrió un error. Intenta de nuevo.',
}
