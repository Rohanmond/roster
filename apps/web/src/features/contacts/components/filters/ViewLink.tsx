import type { ReactNode } from "react";
import { Link } from "react-router";
import { RoutePath } from "@/routePaths";
import type { QuickViewLink } from "@/features/contacts/utils/listQuery";

const linkBase =
  "flex min-h-8 items-center gap-2 rounded-md px-2 font-medium hover:bg-state-hover";

/**
 * aria-current comes from our own rule, not from NavLink: NavLink's "active"
 * looks at the path only, and every quick view has the same path.
 */
export function ViewLink({
  link,
  icon,
}: {
  link: QuickViewLink;
  icon: ReactNode;
}) {
  const activeClass = link.active ? "bg-state-pressed" : "";
  return (
    <Link
      to={{ pathname: RoutePath.contacts, search: link.search }}
      aria-current={link.active ? "page" : undefined}
      className={`${linkBase} ${activeClass}`}
    >
      {icon}
      <span className="min-w-0 truncate" title={link.label}>
        {link.label}
      </span>
    </Link>
  );
}
