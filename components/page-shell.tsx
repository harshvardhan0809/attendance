import { logoutAction } from "@/app/login/actions";
import { NavLinks } from "./nav-links";

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <nav aria-label="Main" className="flex gap-1">
            <NavLinks />
          </nav>
          <form action={logoutAction}>
            <button className="cursor-pointer rounded-md px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 sm:px-3">
              Log out
            </button>
          </form>
        </div>
      </header>
      <main className="px-3 py-4 sm:px-6">{children}</main>
    </>
  );
}
