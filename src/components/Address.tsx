/** Something to copy exactly, such as an address or a serial number. */
export function Address({ children }: { children: string }) {
  return <span className="rounded-sm bg-muted px-2 py-0.5 font-semibold tabular-nums select-text">{children}</span>
}
