import { createFileRoute, redirect } from "@tanstack/react-router";
import { Hourglass } from "lucide-react";
import { isAdmin, isArtist, isTeam } from "@/lib/access";

export const Route = createFileRoute("/_authenticated/bereich")({
  beforeLoad: ({ context }) => {
    if (isTeam(context.access)) throw redirect({ to: "/intern" });
    if (isArtist(context.access)) throw redirect({ to: "/kuenstlerbereich" });
    if (isAdmin(context.access)) throw redirect({ to: "/verwaltung" });
  },
  head: () => ({ meta: [{ title: "Mein Bereich | hEimWeRTs" }, { name: "robots", content: "noindex" }] }),
  component: Pending,
});

function Pending() {
  const { access } = Route.useRouteContext();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-primary">
        <Hourglass className="size-7" />
      </div>
      <h1 className="mt-6 text-3xl font-extrabold md:text-4xl">Dein Konto wartet auf Freischaltung</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Schön, dass du da bist{access.displayName ? `, ${access.displayName}` : ""}! Der Verein schaltet dich in
        Kürze als Mitglied oder als Künstler frei. Danach findest du hier deinen Bereich.
      </p>
      <p className="mt-6 text-sm text-muted-foreground">
        Angemeldet als {access.email || "unbekannt"}. Fragen? Schreib an{" "}
        <a href="mailto:heimwerts@heimwerts-festival.de" className="font-bold text-primary underline underline-offset-4">
          heimwerts@heimwerts-festival.de
        </a>
      </p>
    </div>
  );
}
