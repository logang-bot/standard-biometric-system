import * as React from "react"
import { cn } from "cn"

/** Goes to another screen. The application has no addresses, so the browser
 *  doesn't follow it. */
function Link({ className, onClick, ...props }: React.ComponentProps<"a">) {
  function open(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    onClick?.(event)
  }
  return (
    <a
      data-slot="link"
      href="#"
      onClick={open}
      className={cn(
        "self-center rounded-sm font-semibold text-primary underline underline-offset-2 transition-colors duration-200 hover:text-primary-hover",
        className
      )}
      {...props}
    />
  )
}

export { Link }
