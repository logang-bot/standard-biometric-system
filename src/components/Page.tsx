import type { ReactNode, Ref } from 'react'

interface PageProps {
  title: string
  /** To give it the focus when what had it is no longer there. */
  titleRef?: Ref<HTMLHeadingElement>
  /** The main thing to do in the section, next to its title. */
  action?: ReactNode
  children: ReactNode
}

/** The content of a section, under its title. */
export function Page({ title, titleRef, action, children }: PageProps) {
  return (
    <div className="view mx-auto flex max-w-5xl flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 ref={titleRef} tabIndex={-1} className="text-3xl font-bold tracking-[-0.02em]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  )
}
