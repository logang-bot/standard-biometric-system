import * as React from "react"
import { cn } from "cn"

const CELL = "px-4 py-3 text-left @max-[1000px]/window:px-2"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <table
      data-slot="table"
      className={cn(
        "w-full border-separate border-spacing-0 overflow-clip rounded-lg border border-table-border bg-card text-card-foreground shadow-sm",
        className
      )}
      {...props}
    />
  )
}

function TableHeader(props: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" {...props} />
}

function TableBody(props: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" {...props} />
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn("*:border-t *:border-table-head even:*:bg-background", className)} {...props} />
}

function TableColumn({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-column"
      scope="col"
      className={cn(
        CELL,
        "caps-label bg-table-head whitespace-nowrap text-table-head-foreground @max-[900px]/window:whitespace-normal",
        className
      )}
      {...props}
    />
  )
}

/** The cell that names its row. */
function TableRowName({ className, ...props }: React.ComponentProps<"th">) {
  return <th data-slot="table-row-name" scope="row" className={cn(CELL, "font-semibold", className)} {...props} />
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn(CELL, className)} {...props} />
}

export { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, TableRowName }
