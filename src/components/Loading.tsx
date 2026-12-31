/** As quiet as possible, because it usually lasts an instant. */
export function Loading({ children }: { children: string }) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  )
}
