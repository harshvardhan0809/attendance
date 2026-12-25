"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Attendance" },
  { href: "/employees", label: "Employees" },
  { href: "/summary", label: "Summary" },
];

export function NavLinks() {
  const pathname = usePathname();
  return LINKS.map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      className="rounded-md px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 aria-[current=page]:bg-gray-200 aria-[current=page]:text-gray-900 sm:px-3"
    >
      {label}
    </Link>
  ));
}
