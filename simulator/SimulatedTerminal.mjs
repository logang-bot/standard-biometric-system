/** The side of a ZKTeco terminal that talks to the server. */
export class SimulatedTerminal {
  #address
  #serial
  #repeat
  #waiting = []
  #isApproved = false

  constructor({ address, serial, repeat = false }) {
    this.#address = address
    this.#serial = serial
    this.#repeat = repeat
  }

  get isApproved() {
    return this.#isApproved
  }

  /** How many punches the server doesn't have yet. */
  get waiting() {
    return this.#waiting.length
  }

  punch(line) {
    this.#waiting.push(line)
  }

  /** Sends one message, and says what came of it: `refused`, `unreachable`,
   *  `failed`, `approved`, `sent` or `idle`. */
  async contact() {
    if (!this.#isApproved) return this.#introduceItself()
    return this.waiting > 0 ? this.#sendPunches() : this.#askForCommands()
  }

  async #introduceItself() {
    return this.#resultOf(await this.#ask('cdata', '&options=all'), 'approved')
  }

  /** Whatever isn't answered with `OK` is kept, to be sent again. */
  async #sendPunches() {
    const sending = [...this.#waiting]
    let result = await this.#upload(sending)
    if (this.#repeat && result === 'sent') result = await this.#upload(sending)
    if (result === 'sent') this.#waiting.splice(0, sending.length)
    return result
  }

  async #upload(lines) {
    const upload = { method: 'POST', body: lines.map((line) => `${line}\n`).join('') }
    const answer = await this.#ask('cdata', '&table=ATTLOG&Stamp=9999', upload)
    const isSaved = answer.status !== 200 || answer.text.startsWith('OK')
    return isSaved ? this.#resultOf(answer, 'sent') : 'failed'
  }

  async #askForCommands() {
    return this.#resultOf(await this.#ask('getrequest'), 'idle')
  }

  #resultOf({ status }, whenAccepted) {
    if (status === 0) return 'unreachable'
    if (status === 200 || status === 403) this.#isApproved = status === 200
    return { 200: whenAccepted, 403: 'refused' }[status] ?? 'failed'
  }

  async #ask(path, query = '', message = {}) {
    try {
      const response = await fetch(`${this.#address}/iclock/${path}?SN=${this.#serial}${query}`, message)
      return { status: response.status, text: await response.text() }
    } catch {
      return { status: 0, text: '' }
    }
  }
}
