export type Role = 'admin' | 'hr' | 'read_only'

/** A user as the API and the events give it. */
export interface User {
  id: number
  username: string
  name: string
  role: Role
  active: boolean
  passwordIsTemporary: boolean
}
