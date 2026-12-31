import * as React from "react"
import { cn } from "cn"

function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        "h-10 w-full rounded-md border border-input bg-card px-3 text-card-foreground placeholder:text-muted-foreground placeholder:opacity-100 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
