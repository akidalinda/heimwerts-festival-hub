import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { fromLocalInput, toLocalInput } from "@/lib/dates";
import { deleteEvent, saveEvent, type EventItem } from "@/lib/events.functions";

export function EventDialog({ event, day, onClose }: { event: EventItem | null; day?: string; onClose: () => void }) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [start, setStart] = useState(event ? toLocalInput(event.starts_at) : day ? `${day}T18:00` : "");
  const [end, setEnd] = useState(event?.ends_at ? toLocalInput(event.ends_at) : "");
  const [isPublic, setIsPublic] = useState(event?.is_public ?? false);
  const save = useAction(useServerFn(saveEvent), ["events"], "Termin gespeichert");
  const remove = useAction(useServerFn(deleteEvent), ["events"], "Termin gelöscht");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{event ? "Termin bearbeiten" : "Neuer Termin"}</DialogTitle>
          <DialogDescription>Interne Termine sehen nur Mitglieder. Öffentliche erscheinen auch auf der Webseite.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              {
                ...(event ? { id: event.id } : {}),
                title,
                description,
                location,
                starts_at: fromLocalInput(start),
                ends_at: end ? fromLocalInput(end) : null,
                is_public: isPublic,
              },
              { onSuccess: onClose },
            );
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="e-title">Titel</Label>
            <Input id="e-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="e-start">Beginn</Label>
              <Input id="e-start" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="e-end">Ende (optional)</Label>
              <Input id="e-end" type="datetime-local" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="e-loc">Ort</Label>
            <Input id="e-loc" maxLength={300} value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="e-desc">Beschreibung</Label>
            <Textarea id="e-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex items-center gap-3">
            <Switch id="e-public" checked={isPublic} onCheckedChange={setIsPublic} />
            <Label htmlFor="e-public">Öffentlich auf der Webseite zeigen</Label>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {event ? (
              <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending}
                onClick={() => remove.mutate({ id: event.id }, { onSuccess: onClose })}>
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
