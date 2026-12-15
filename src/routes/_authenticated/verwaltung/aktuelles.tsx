import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { useState } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import { ImagePicker } from "@/components/intern/ImagePicker";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { isAdmin } from "@/lib/access";
import { deleteNews, saveNews, type NewsPost } from "@/lib/content.functions";
import { dayKey, formatDay, fromLocalInput, toLocalInput } from "@/lib/dates";
import { allNewsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/verwaltung/aktuelles")({
  beforeLoad: ({ context }) => {
    if (!isAdmin(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(allNewsQuery),
  head: () => ({ meta: [{ title: "Aktuelles | hEimWeRTs Verwaltung" }, { name: "robots", content: "noindex" }] }),
  component: Aktuelles,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Aktuelles() {
  const { data: posts } = useSuspenseQuery(allNewsQuery);
  const [dialog, setDialog] = useState<NewsPost | "new" | null>(null);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <AdminNav />
      <div className="mt-6 flex justify-end">
        <Button onClick={() => setDialog("new")}>
          <Plus className="size-4" /> Neuer Beitrag
        </Button>
      </div>
      <ul className="mt-4 divide-y rounded-2xl border bg-card">
        {posts.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setDialog(p)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4 text-left hover:bg-accent/50">
              <div className="min-w-0">
                <p className="truncate font-bold">{p.title}</p>
                <p className="text-sm text-muted-foreground">{formatDay(dayKey(p.published_at))}</p>
              </div>
              <span className={p.published ? "rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground" : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground"}>
                {p.published ? "öffentlich" : "Entwurf"}
              </span>
            </button>
          </li>
        ))}
        {posts.length === 0 ? <li className="p-8 text-center text-muted-foreground">Noch keine Beiträge.</li> : null}
      </ul>
      {dialog ? <NewsDialog post={dialog === "new" ? null : dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

function NewsDialog({ post, onClose }: { post: NewsPost | null; onClose: () => void }) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [image, setImage] = useState(post?.image_url ?? "");
  const [published, setPublished] = useState(post?.published ?? true);
  const [date, setDate] = useState(toLocalInput(post?.published_at ?? new Date().toISOString()));
  const save = useAction(useServerFn(saveNews), ["news"], "Beitrag gespeichert");
  const remove = useAction(useServerFn(deleteNews), ["news"], "Beitrag gelöscht");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{post ? "Beitrag bearbeiten" : "Neuer Beitrag"}</DialogTitle>
          <DialogDescription>Beiträge erscheinen auf der Startseite unter „Aktuelles“.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              { ...(post ? { id: post.id } : {}), title, body, image_url: image, published, published_at: fromLocalInput(date) },
              { onSuccess: onClose },
            );
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="n-title">Überschrift</Label>
            <Input id="n-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="n-body">Text</Label>
            <Textarea id="n-body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
            <p className="text-xs text-muted-foreground">Leerzeile = neuer Absatz · **fett** · [Linktext](https://…)</p>
          </div>
          <div className="grid gap-2">
            <Label>Bild (optional)</Label>
            <ImagePicker value={image ? [image] : []} onChange={(v) => setImage(v[0] ?? "")} folder="site" max={1} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="n-date">Datum</Label>
              <Input id="n-date" type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex items-center gap-3 pb-1.5">
              <Switch id="n-pub" checked={published} onCheckedChange={setPublished} />
              <Label htmlFor="n-pub">Öffentlich sichtbar</Label>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {post ? (
              <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending}
                onClick={() => remove.mutate({ id: post.id }, { onSuccess: onClose })}>
                Löschen
              </Button>
            ) : <span />}
            <Button type="submit" disabled={save.isPending}>Speichern</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
