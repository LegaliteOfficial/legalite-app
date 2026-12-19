'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { List, X } from '@phosphor-icons/react'
const NAV_LINKS = [
  { href: '/product/case-management', label: 'Case management' },
  { href: '/product/legal-research', label: 'Legal intelligence' },
  { href: '/security-page', label: 'Security' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/news', label: 'News' },
]

/** The dashboard, where firms sign in or create an account. */
const APP_URL = 'https://app.legalite.io'

export function MarketingNav() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-50 border-b border-[#0D1B2A]/[0.08] bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-[1600px] px-6 lg:px-12 flex items-center h-20">
        <div className="flex flex-1 items-center">
          <Link
            href="/"
            aria-label="home"
            className={`flex items-center gap-2 text-[#0D1B2A]`}
          >
            <svg aria-hidden viewBox="0 0 96 96" width="34" height="34">
              <rect width="96" height="96" rx="20" fill="#0D1B2A" />
              <g
                stroke="#C9972B"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <path d="M48 9 L55 16 L48 23 L41 16 Z" />
                <path d="M48 16 V68" />
                <path d="M24 30 H72" />
                <path d="M28 30 L20 48 M28 30 L36 48" />
                <path d="M20 48 Q28 55 36 48" />
                <path d="M68 30 L60 48 M68 30 L76 48" />
                <path d="M60 48 Q68 55 76 48" />
                <path d="M36 68 H60" />
                <path d="M31 73 H65" />
              </g>
            </svg>
            <span className="[font-family:Literata,'Times_New_Roman',serif] text-xl font-bold italic tracking-tight">
              LegaLite
            </span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-10">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition ${pathname === link.href ? 'text-[#0D1B2A]' : 'text-[#0D1B2A]/65 hover:text-[#0D1B2A]'}`}
              aria-current={pathname === link.href ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-4">
          <a
            href={APP_URL}
            className="hidden md:inline-flex items-center justify-center rounded-lg border border-[#0D1B2A]/15 px-5 py-2.5 text-sm font-semibold text-[#0D1B2A] hover:border-[#0D1B2A]/30 hover:bg-[#0D1B2A]/[0.03] transition"
          >
            Sign in
          </a>
          <Link
            href="/contact-us"
            className="hidden md:inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold text-[#0D1B2A] bg-gradient-to-b from-[#F2C65A] to-[#C9972B] hover:brightness-105 transition shadow-[0_1px_0_rgba(255,255,255,0.35)_inset]"
          >
            See it in action
          </Link>
          <button
            type="button"
            aria-label="menu"
            aria-expanded={open}
            className={`md:hidden p-2 text-[#0D1B2A]`}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <List size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className={`md:hidden border-t border-[#0D1B2A]/[0.08] bg-white`}>
          <div className="mx-auto max-w-[1600px] px-6 py-6 flex flex-col gap-5">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`text-base text-[#0D1B2A]/80 hover:text-[#0D1B2A]`}
              >
                {link.label}
              </Link>
            ))}
            <a
              href={APP_URL}
              onClick={() => setOpen(false)}
              className="inline-flex w-fit items-center justify-center rounded-lg border border-[#0D1B2A]/15 px-5 py-2.5 text-sm font-semibold text-[#0D1B2A]"
            >
              Sign in
            </a>
            <Link
              href="/contact-us"
              onClick={() => setOpen(false)}
              className="inline-flex w-fit items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold text-[#0D1B2A] bg-gradient-to-b from-[#F2C65A] to-[#C9972B]"
            >
              See it in action
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
