import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { AdminNav } from "@/components/admin/AdminNav";
import { ImagePicker } from "@/components/intern/ImagePicker";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { isAdmin } from "@/lib/access";
import { saveContent } from "@/lib/content.functions";
import { contentRowsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const groups = [
  { id: "home", label: "Startseite" },
  { id: "programm", label: "Programm" },
  { id: "rueckblick", label: "Rückblick" },
  { id: "mitmachen", label: "Mitmachen" },
  { id: "entdecken", label: "Entdecken" },
  { id: "kontakt", label: "Kontakt" },
  { id: "impressum", label: "Impressum" },
  { id: "allgemein", label: "Fußzeile & Links" },
];

export const Route = createFileRoute("/_authenticated/verwaltung/")({
  validateSearch: z.object({ seite: z.string().optional() }),
  beforeLoad: ({ context }) => {
    if (!isAdmin(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(contentRowsQuery),
  head: () => ({ meta: [{ title: "Seiteninhalte | hEimWeRTs Verwaltung" }, { name: "robots", content: "noindex" }] }),
  component: Inhalte,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Inhalte() {
  const { seite = "home" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: rows } = useSuspenseQuery(contentRowsQuery);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const save = useAction(useServerFn(saveContent), ["content", "content-rows"], "Gespeichert – die Webseite ist aktualisiert");
  const current = rows.filter((r) => r.grp === seite);
  const changed = current.filter((r) => edits[r.key] !== undefined && edits[r.key] !== r.value);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <AdminNav />
      <div className="mt-6 flex flex-wrap gap-2">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => void navigate({ to: ".", search: g.id === "home" ? {} : { seite: g.id } })}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium", g.id === seite ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}
          >
            {g.label}
          </button>
        ))}
      </div>

      <form
        className="mt-6 grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed.length === 0) return;
          save.mutate(
            { items: changed.map((r) => ({ key: r.key, value: edits[r.key] ?? r.value })) },
            { onSuccess: () => setEdits({}) },
          );
        }}
      >
        {current.map((r) => {
          const value = edits[r.key] ?? r.value;
          const set = (v: string) => setEdits((prev) => ({ ...prev, [r.key]: v }));
          return (
            <div key={r.key} className="grid gap-1.5">
              <Label htmlFor={r.key} className="font-bold">{r.label}</Label>
              {r.type === "image" ? (
                <>
                  <ImagePicker value={value ? [value] : []} onChange={(v) => set(v[0] ?? "")} folder="site" max={1} />
                  <p className="text-xs text-muted-foreground">Ohne eigenes Bild wird die Festival-Illustration gezeigt.</p>
                </>
              ) : r.type === "longtext" ? (
                <>
                  <Textarea id={r.key} rows={Math.min(24, Math.max(4, Math.ceil(value.length / 90)))} value={value} onChange={(e) => set(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Leerzeile = neuer Absatz · **fett** · [Linktext](https://…) · „## “ am Zeilenanfang = Zwischenüberschrift</p>
                </>
              ) : (
                <Input id={r.key} value={value} onChange={(e) => set(e.target.value)} />
              )}
            </div>
          );
        })}
        <div className="sticky bottom-4 flex items-center gap-4 rounded-full border bg-card p-2 pl-5 shadow-lg">
          <p className="flex-1 text-sm text-muted-foreground">
            {changed.length === 0 ? "Keine ungespeicherten Änderungen" : `${changed.length} ${changed.length === 1 ? "Feld" : "Felder"} geändert`}
          </p>
          <Button type="submit" className="rounded-full" disabled={changed.length === 0 || save.isPending}>
            {save.isPending ? "Speichert …" : "Änderungen speichern"}
          </Button>
        </div>
      </form>
    </div>
  );
}
