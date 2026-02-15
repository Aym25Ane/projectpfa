import Link from "next/link"

import type { ReactNode } from "react"

interface AffiliateLinkProps {
  href: string
  children: ReactNode
  className?: string
  ariaLabel?: string
}

export function AffiliateLink({
  href,
  children,
  className,
  ariaLabel,
}: AffiliateLinkProps) {
  return (
    <Link
      href={href}
      className={className}
      aria-label={ariaLabel}
      rel="nofollow sponsored noopener noreferrer"
      target="_blank"
      prefetch={false}
    >
      {children}
    </Link>
  )
}
