import { createFileRoute, isRedirect, Link, Outlet, redirect } from "@tanstack/react-router";
import { RouteError } from "@/components/site/RouteStates";
import { isAdmin, isArtist, isTeam } from "@/lib/access";
import { getMyAccess } from "@/lib/access.functions";

// Everything under this layout needs a signed-in person. Which area they may open depends on the
// roles an admin gave them; each page and every server action checks that again.
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/anmelden" });
    try {
      return { access: await getMyAccess() };
    } catch (error) {
      if (isRedirect(error)) throw error;
      console.error("Could not load access", error);
      throw redirect({ to: "/anmelden" });
    }
  },
  component: AreaLayout,
  errorComponent: RouteError,
});

const linkClass =
  "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

function AreaLayout() {
  const { access } = Route.useRouteContext();
  return (
    <>
      {access.roles.length > 0 ? (
        <nav className="border-b bg-card" aria-label="Interner Bereich">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2.5">
            {isTeam(access) ? (
              <>
                <Link to="/intern" activeOptions={{ exact: true }} className={linkClass}>Übersicht</Link>
                <Link to="/intern/aufgaben" className={linkClass}>Aufgaben</Link>
                <Link to="/intern/kalender" className={linkClass}>Kalender</Link>
                <Link to="/intern/erinnerungen" className={linkClass}>Erinnerungen</Link>
              </>
            ) : null}
            {isArtist(access) ? <Link to="/kuenstlerbereich" className={linkClass}>Mein Künstlerprofil</Link> : null}
            {isAdmin(access) ? <Link to="/verwaltung" className={linkClass}>Verwaltung</Link> : null}
          </div>
        </nav>
      ) : null}
      <Outlet />
    </>
  );
}
