import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { useState } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import { ArtistForm } from "@/components/intern/ArtistForm";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { isAdmin } from "@/lib/access";
import { deleteArtist, type Artist } from "@/lib/artists.functions";
import { mediaUrl } from "@/lib/media";
import { allArtistsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/verwaltung/kuenstler")({
  beforeLoad: ({ context }) => {
    if (!isAdmin(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(allArtistsQuery),
  head: () => ({ meta: [{ title: "Künstler | hEimWeRTs Verwaltung" }, { name: "robots", content: "noindex" }] }),
  component: KuenstlerVerwaltung,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function KuenstlerVerwaltung() {
  const { data: artists } = useSuspenseQuery(allArtistsQuery);
  const [dialog, setDialog] = useState<Artist | "new" | null>(null);
  const remove = useAction(useServerFn(deleteArtist), ["artists"], "Profil gelöscht");
  const editing = dialog === "new" ? null : dialog;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <AdminNav />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <p className="text-sm text-muted-foreground">Künstler veröffentlichen ihre Profile selbst. Hier kannst du jedes Profil überarbeiten, verbergen oder selbst eines anlegen.</p>
        <Button onClick={() => setDialog("new")}>
          <Plus className="size-4" /> Profil anlegen
        </Button>
      </div>
      <ul className="mt-4 divide-y rounded-2xl border bg-card">
        {artists.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => setDialog(a)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-4 text-left hover:bg-accent/50">
              {a.images[0] ? (
                <img src={mediaUrl(a.images[0])} alt="" loading="lazy" className="size-12 rounded-lg object-cover" />
              ) : (
                <span className="grid size-12 place-items-center rounded-lg bg-secondary font-display text-xl font-bold text-secondary-foreground">{a.name.slice(0, 1) || "?"}</span>
              )}
              <div className="min-w-0">
                <p className="truncate font-bold">{a.name || "Ohne Namen"}</p>
                <p className="truncate text-sm text-muted-foreground">{a.genre || "–"}{a.user_id ? "" : " · von der Verwaltung angelegt"}</p>
              </div>
              <span className={a.published ? "rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground" : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground"}>
                {a.published ? "öffentlich" : "verborgen"}
              </span>
            </button>
          </li>
        ))}
        {artists.length === 0 ? <li className="p-8 text-center text-muted-foreground">Noch keine Künstlerprofile.</li> : null}
      </ul>
      {dialog ? (
        <Dialog open onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? `Profil: ${editing.name}` : "Neues Künstlerprofil"}</DialogTitle>
              <DialogDescription>Änderungen gelten sofort nach dem Speichern.</DialogDescription>
            </DialogHeader>
            <ArtistForm artist={editing} folder={`artists/${editing?.user_id ?? "verwaltung"}`} target={editing ? editing.id : "new"} onSaved={() => setDialog(null)} />
            {editing ? (
              <Button variant="ghost" className="justify-self-start text-destructive" disabled={remove.isPending}
                onClick={() => remove.mutate({ id: editing.id }, { onSuccess: () => setDialog(null) })}>
                Profil endgültig löschen
              </Button>
            ) : null}
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
