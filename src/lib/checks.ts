import { es } from '@/strings/es'

/** The same limits as the server, to say what is wrong before asking it. */

const SHORTEST_PASSWORD = 8
const USERNAME = /^[a-z0-9._-]{3,30}$/

export function usernameProblem(username: string): string | undefined {
  return USERNAME.test(username.trim().toLowerCase()) ? undefined : es.errors.invalid_username
}

export function missing(text: string, problem: string): string | undefined {
  return text.trim() ? undefined : problem
}

export function passwordProblems({ password, repeated }: { password: string; repeated: string }) {
  return {
    password: [...password].length < SHORTEST_PASSWORD ? es.errors.invalid_password : undefined,
    repeated: password === repeated ? undefined : es.access.problems.differentPasswords,
  }
}
