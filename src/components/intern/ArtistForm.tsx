import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { saveArtist, type Artist } from "@/lib/artists.functions";
import { ImagePicker } from "./ImagePicker";

interface Props {
  artist: Artist | null;
  /** Folder for uploaded pictures. */
  folder: string;
  /** "own": the signed-in artist's profile; otherwise the content management edits this id or creates a new one. */
  target: "own" | "new" | string;
  onSaved?: () => void;
}

export function ArtistForm({ artist, folder, target, onSaved }: Props) {
  const [f, setF] = useState({
    name: artist?.name ?? "",
    genre: artist?.genre ?? "",
    tagline: artist?.tagline ?? "",
    bio: artist?.bio ?? "",
    website: artist?.website ?? "",
    instagram: artist?.instagram ?? "",
    photo_credit: artist?.photo_credit ?? "",
    images: artist?.images ?? [],
    published: artist?.published ?? false,
  });
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const save = useAction(useServerFn(saveArtist), ["artists"], "Profil gespeichert");

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ ...(target === "own" ? {} : { id: target }), ...f }, { onSuccess: () => onSaved?.() });
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="a-name">Name / Bandname</Label>
          <Input id="a-name" required maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="a-genre">Sparte / Genre</Label>
          <Input id="a-genre" maxLength={120} placeholder="z.B. Folk, Theater, Lesung" value={f.genre} onChange={(e) => set("genre", e.target.value)} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="a-tagline">Kurzbeschreibung (ein Satz)</Label>
        <Input id="a-tagline" maxLength={240} value={f.tagline} onChange={(e) => set("tagline", e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="a-bio">Text über dich / euch</Label>
        <Textarea id="a-bio" rows={8} value={f.bio} onChange={(e) => set("bio", e.target.value)} />
        <p className="text-xs text-muted-foreground">Leerzeile = neuer Absatz. **fett** wird fett, [Text](https://…) wird ein Link.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="a-web">Webseite</Label>
          <Input id="a-web" maxLength={300} placeholder="https://…" value={f.website} onChange={(e) => set("website", e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="a-insta">Instagram</Label>
          <Input id="a-insta" maxLength={300} placeholder="@name" value={f.instagram} onChange={(e) => set("instagram", e.target.value)} />
        </div>
      </div>
      <div className="grid gap-2">
        <Label>Bilder</Label>
        <ImagePicker value={f.images} onChange={(v) => set("images", v)} folder={folder} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="a-credit">Bildnachweis (Fotograf/in)</Label>
        <Input id="a-credit" maxLength={200} value={f.photo_credit} onChange={(e) => set("photo_credit", e.target.value)} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl bg-brand-soft p-4">
        <div>
          <Label htmlFor="a-pub" className="text-base font-bold">Auf der Webseite sichtbar</Label>
          <p className="text-sm text-muted-foreground">Eingeschaltet erscheint das Profil sofort nach dem Speichern öffentlich unter „Künstler“.</p>
        </div>
        <Switch id="a-pub" checked={f.published} onCheckedChange={(v) => set("published", v)} />
      </div>
      <Button type="submit" size="lg" className="justify-self-start rounded-full" disabled={save.isPending}>
        {save.isPending ? "Speichert …" : "Speichern"}
      </Button>
    </form>
  );
}
