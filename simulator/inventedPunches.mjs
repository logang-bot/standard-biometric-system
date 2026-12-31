/** Invented punches, written as a ZKTeco terminal does: number, time, status
 *  and method, between tabs. */

const EMPLOYEES = [4, 8, 11, 17, 23, 31]
const METHODS = [1, 1, 1, 15, 15, 4, 0]
const MILLISECONDS_OF_A_DAY = 24 * 60 * 60 * 1000

/** Hour and minute when people start to arrive or leave, and its status. */
const MOMENTS = [
  { hour: '08', minute: 20, status: 0 },
  { hour: '12', minute: 30, status: 1 },
  { hour: '14', minute: 20, status: 0 },
  { hour: '18', minute: 30, status: 1 },
]

const inBolivia = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/La_Paz',
  dateStyle: 'short',
  timeStyle: 'medium',
})

/** Somebody clocks in or out at this moment. */
export function punchAt(moment) {
  const anyStatus = Math.floor(Math.random() * 6)
  return line({ employee: oneOf(EMPLOYEES), time: inBolivia.format(moment), status: anyStatus })
}

/** Everybody's punches in the days before today, from the oldest. */
export function punchesOfDaysBefore(days, now) {
  const agoes = Array.from({ length: days }, (_, index) => days - index)
  return agoes.flatMap((ago) => punchesOf(inBolivia.format(now - ago * MILLISECONDS_OF_A_DAY).slice(0, 10)))
}

function punchesOf(day) {
  return MOMENTS.flatMap(({ hour, minute, status }) => {
    const times = EMPLOYEES.map(() => `${day} ${hour}:${minute + upTo(20)}:${twoDigits(upTo(60))}`).sort()
    return shuffled(EMPLOYEES).map((employee, index) => line({ employee, time: times[index], status }))
  })
}

function line({ employee, time, status }) {
  return [employee, time, status, oneOf(METHODS)].join('\t')
}

const upTo = (limit) => Math.floor(Math.random() * limit)
const oneOf = (values) => values[upTo(values.length)]
const twoDigits = (number) => String(number).padStart(2, '0')
const shuffled = (values) => values.toSorted(() => Math.random() - 0.5)
