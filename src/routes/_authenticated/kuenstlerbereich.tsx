import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { ArtistForm } from "@/components/intern/ArtistForm";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { isArtist } from "@/lib/access";
import { myArtistQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/kuenstlerbereich")({
  beforeLoad: ({ context }) => {
    if (!isArtist(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(myArtistQuery),
  head: () => ({ meta: [{ title: "Mein Künstlerprofil | hEimWeRTs" }, { name: "robots", content: "noindex" }] }),
  component: Kuenstlerbereich,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Kuenstlerbereich() {
  const { access } = Route.useRouteContext();
  const { data: artist } = useSuspenseQuery(myArtistQuery);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Künstlerbereich</p>
      <h1 className="mt-2 text-3xl font-extrabold md:text-5xl">Mein Künstlerprofil</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Hier trägst du Texte, Infos und Bilder ein. Was du speicherst und sichtbar schaltest, steht direkt auf der Webseite.
      </p>
      {artist?.published ? (
        <Link to="/kuenstler/$id" params={{ id: artist.id }} className="mt-4 inline-flex items-center gap-1.5 font-bold text-primary underline underline-offset-4">
          Öffentliche Seite ansehen <ExternalLink className="size-4" />
        </Link>
      ) : (
        <p className="mt-4 inline-block rounded-full bg-muted px-3 py-1 text-sm font-medium">Noch nicht öffentlich sichtbar</p>
      )}
      <div className="mt-8 rounded-2xl border bg-card p-5 md:p-8">
        <ArtistForm key={artist?.updated_at ?? "new"} artist={artist} folder={`artists/${access.userId}`} target="own" />
      </div>
    </div>
  );
}
