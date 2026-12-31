import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 font-semibold whitespace-nowrap transition-colors duration-200 disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        outline: "border-input bg-card text-card-foreground hover:bg-secondary",
        plain: "border-transparent bg-transparent hover:bg-secondary",
        primary: "border-primary bg-primary text-primary-foreground hover:bg-primary-hover",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive-text",
      },
    },
    defaultVariants: { variant: "outline" },
  }
)

function Button({
  className,
  variant,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" type={type} className={cn(buttonVariants({ variant, className }))} {...props} />
}

export { Button }
