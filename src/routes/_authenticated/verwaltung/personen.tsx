import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AdminNav } from "@/components/admin/AdminNav";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Checkbox } from "@/components/ui/checkbox";
import { useAction } from "@/hooks/use-action";
import { isAdmin } from "@/lib/access";
import { setRole, type AppRole } from "@/lib/access.functions";
import { peopleQuery } from "@/lib/queries";

const roles: { id: AppRole; label: string }[] = [
  { id: "member", label: "Mitglied" },
  { id: "artist", label: "Künstler" },
  { id: "admin", label: "Verwaltung" },
];

export const Route = createFileRoute("/_authenticated/verwaltung/personen")({
  beforeLoad: ({ context }) => {
    if (!isAdmin(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(peopleQuery),
  head: () => ({ meta: [{ title: "Personen | hEimWeRTs Verwaltung" }, { name: "robots", content: "noindex" }] }),
  component: Personen,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Personen() {
  const { access } = Route.useRouteContext();
  const { data: people } = useSuspenseQuery(peopleQuery);
  const change = useAction(useServerFn(setRole), ["people"], "Gespeichert");
  const waiting = people.filter((p) => p.roles.length === 0);
  const sorted = [...waiting, ...people.filter((p) => p.roles.length > 0)];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <AdminNav />
      <p className="mt-6 text-sm text-muted-foreground">
        Wer ein Konto erstellt, erscheint hier und sieht zunächst nichts Internes. Setze einen Haken, um die Person als
        Mitglied (Aufgaben, Kalender, Erinnerungen) oder Künstler (eigenes Profil) freizuschalten.
      </p>
      {waiting.length > 0 ? (
        <p className="mt-4 rounded-xl bg-brand px-4 py-3 font-bold text-brand-foreground">
          {waiting.length === 1 ? "1 Person wartet" : `${waiting.length} Personen warten`} auf Freischaltung.
        </p>
      ) : null}
      <ul className="mt-4 divide-y rounded-2xl border bg-card">
        {sorted.map((p) => (
          <li key={p.user_id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="truncate font-bold">
                {p.display_name}
                {p.user_id === access.userId ? <span className="ml-2 text-sm font-normal text-muted-foreground">(du)</span> : null}
              </p>
              <p className="truncate text-sm text-muted-foreground">{p.email}</p>
              {p.roles.length === 0 ? <p className="mt-1 inline-block rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold">wartet auf Freischaltung</p> : null}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {roles.map((r) => (
                <label key={r.id} className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={p.roles.includes(r.id)}
                    disabled={change.isPending || (r.id === "admin" && p.user_id === access.userId)}
                    onCheckedChange={(v) => change.mutate({ user_id: p.user_id, role: r.id, enabled: v === true })}
                  />
                  {r.label}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
