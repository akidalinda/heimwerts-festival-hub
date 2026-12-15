import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { mediaUrl, uploadImage } from "@/lib/media";

interface Props {
  value: string[];
  onChange: (paths: string[]) => void;
  /** Storage folder the pictures go to. */
  folder: string;
  max?: number;
}

/** Upload, order (first = cover) and remove pictures. */
export function ImagePicker({ value, onChange, folder, max = 8 }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const picked = Array.from(files).slice(0, max - value.length);
      const paths: string[] = [];
      for (const file of picked) paths.push(await uploadImage(file, folder));
      onChange([...value, ...paths]);
    } catch (error) {
      console.error(error);
      toast.error("Das Bild konnte nicht hochgeladen werden. Erlaubt sind Bilddateien bis 8 MB.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {value.map((path, i) => (
          <li key={path} className="group relative">
            <img src={mediaUrl(path)} alt={`Bild ${i + 1}`} className="aspect-square w-full rounded-xl border object-cover" />
            {i === 0 && max > 1 ? (
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-brand-foreground">Titelbild</span>
            ) : null}
            <div className="absolute right-1.5 top-1.5 flex gap-1">
              {i > 0 ? (
                <Button type="button" size="sm" variant="secondary" className="h-7 px-2 text-[11px]"
                  onClick={() => onChange([path, ...value.filter((p) => p !== path)])}>
                  Als Titelbild
                </Button>
              ) : null}
              <Button type="button" size="icon" variant="destructive" className="size-7" aria-label={`Bild ${i + 1} entfernen`}
                onClick={() => onChange(value.filter((p) => p !== path))}>
                <X className="size-4" />
              </Button>
            </div>
          </li>
        ))}
        {value.length < max ? (
          <li>
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="grid aspect-square w-full place-items-center rounded-xl border-2 border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <span className="grid place-items-center gap-1 text-sm font-medium">
                {busy ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                {busy ? "Lädt hoch …" : "Bild hinzufügen"}
              </span>
            </button>
          </li>
        ) : null}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple={max > 1} hidden onChange={(e) => void add(e.target.files)} />
    </div>
  );
}
