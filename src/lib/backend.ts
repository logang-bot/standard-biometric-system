/** Where the server is. The desktop app says it before the page loads. */

export type SettingsProblem = 'damaged' | 'invalid_address' | 'other_pc'

export interface SettingsFailure {
  file: string
  problem: SettingsProblem
}

export type BackendInfo =
  | { kind: 'ready'; baseUrl: string }
  | { kind: 'settingsError'; failure: SettingsFailure }

interface InjectedBackend {
  baseUrl?: string
  settingsError?: SettingsFailure
}

declare global {
  interface Window {
    __BACKEND__?: InjectedBackend
  }
}

const DEFAULT_ADDRESS = 'http://127.0.0.1:8080'

export function readBackendInfo(injected: InjectedBackend = window.__BACKEND__ ?? {}): BackendInfo {
  if (injected.settingsError) return { kind: 'settingsError', failure: injected.settingsError }
  return { kind: 'ready', baseUrl: injected.baseUrl ?? DEFAULT_ADDRESS }
}

export function eventsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/^http/, 'ws')}/api/events`
}
