import type { ReactNode, Ref } from 'react'

interface PageProps {
  title: string
  /** To give it the focus when what had it is no longer there. */
  titleRef?: Ref<HTMLHeadingElement>
  children: ReactNode
}

/** The content of a section, under its title. */
export function Page({ title, titleRef, children }: PageProps) {
  return (
    <div className="view mx-auto flex max-w-5xl flex-col gap-8">
      <h2 ref={titleRef} tabIndex={-1} className="self-start text-3xl font-bold tracking-[-0.02em]">
        {title}
      </h2>
      {children}
    </div>
  )
}
