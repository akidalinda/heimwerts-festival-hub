import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { mediaUrl } from "@/lib/media";
import { artistsQuery } from "@/lib/queries";

export const Route = createFileRoute("/kuenstler/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(artistsQuery),
  head: () => ({
    meta: [
      { title: "Künstler & Akteure | hEimWeRTs" },
      { name: "description", content: "Die Musiker, Künstlerinnen und Akteure des hEimWeRTs-Kleinkunstfestivals in Brandenburg an der Havel." },
      { property: "og:title", content: "Künstler & Akteure | hEimWeRTs" },
      { property: "og:description", content: "Wer beim hEimWeRTs-Kleinkunstfestival auf der Bühne steht." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Kuenstler,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Kuenstler() {
  const { data: artists } = useSuspenseQuery(artistsQuery);
  return (
    <>
      <PageHeader kicker="Programm" title="Künstler & Akteure">
        Regionale Musik, Theater, Lesungen, Artistik und mehr – hier stellen sich die Akteure selbst vor.
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-14">
        {artists.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-10 text-center">
            <p className="text-lg text-muted-foreground">Die Künstlerinnen und Künstler stellen sich hier bald vor.</p>
            <p className="mt-2 text-muted-foreground">
              Du trittst bei uns auf?{" "}
              <Link to="/anmelden" className="font-bold text-primary underline underline-offset-4">
                Lege dein Profil an
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {artists.map((a, i) => (
              <li key={a.id}>
                <Link to="/kuenstler/$id" params={{ id: a.id }} className="group block overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-lg">
                  <div className="aspect-[4/3] bg-secondary">
                    {a.images[0] ? (
                      <img src={mediaUrl(a.images[0])} alt={a.name} loading={i < 3 ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    ) : (
                      <div className="grid size-full place-items-center font-display text-6xl font-extrabold text-secondary-foreground/40">
                        {a.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    {a.genre ? <p className="text-xs font-bold uppercase tracking-widest text-primary">{a.genre}</p> : null}
                    <h2 className="mt-1 truncate text-2xl font-extrabold">{a.name}</h2>
                    {a.tagline ? <p className="mt-1 line-clamp-2 text-muted-foreground">{a.tagline}</p> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
