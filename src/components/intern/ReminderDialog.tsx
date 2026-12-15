import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import type { Person } from "@/lib/access.functions";
import { todayKey } from "@/lib/dates";
import type { ReminderRepeat } from "@/lib/reminders";
import { deleteReminder, saveReminder, type Reminder } from "@/lib/reminders.functions";

interface Props {
  reminder: Reminder | null;
  me: string;
  admin: boolean;
  team: Person[];
  onClose: () => void;
}

export function ReminderDialog({ reminder, me, admin, team, onClose }: Props) {
  const [title, setTitle] = useState(reminder?.title ?? "");
  const [note, setNote] = useState(reminder?.note ?? "");
  const [due, setDue] = useState(reminder?.due_date ?? todayKey());
  const [repeat, setRepeat] = useState<ReminderRepeat>(reminder?.repeat ?? "none");
  const [recipient, setRecipient] = useState(reminder ? (reminder.recipient_id ?? "all") : me);
  const save = useAction(useServerFn(saveReminder), ["reminders"], "Erinnerung gespeichert");
  const remove = useAction(useServerFn(deleteReminder), ["reminders"], "Erinnerung gelöscht");
  const editable = !reminder || admin || reminder.created_by === me;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{reminder ? "Erinnerung" : "Neue Erinnerung"}</DialogTitle>
          <DialogDescription>
            {editable ? "Woran soll erinnert werden – und bis wann?" : "Diese Erinnerung hat die Verwaltung für alle angelegt."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              {
                ...(reminder ? { id: reminder.id } : {}),
                title,
                note,
                due_date: due,
                repeat,
                recipient_id: recipient === "all" ? null : recipient,
              },
              { onSuccess: onClose },
            );
          }}
        >
          <fieldset disabled={!editable} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="r-title">Titel</Label>
              <Input id="r-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z.B. Mitgliedsbeitrag bezahlen" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="r-note">Notiz</Label>
              <Textarea id="r-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="r-due">Fällig am</Label>
                <Input id="r-due" type="date" required value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>Wiederholung</Label>
                <Select value={repeat} onValueChange={(v) => setRepeat(v as ReminderRepeat)}>
                  <SelectTrigger aria-label="Wiederholung"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">einmalig</SelectItem>
                    <SelectItem value="monthly">jeden Monat</SelectItem>
                    <SelectItem value="yearly">jedes Jahr</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {admin ? (
              <div className="grid gap-1.5">
                <Label>Für wen?</Label>
                <Select value={recipient} onValueChange={setRecipient}>
                  <SelectTrigger aria-label="Für wen?"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Mitglieder</SelectItem>
                    <SelectItem value={me}>Nur für mich</SelectItem>
                    {team.filter((p) => p.user_id !== me).map((p) => (
                      <SelectItem key={p.user_id} value={p.user_id}>{p.display_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </fieldset>
          <DialogFooter className="gap-2 sm:justify-between">
            {reminder && editable ? (
              <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending}
                onClick={() => remove.mutate({ id: reminder.id }, { onSuccess: onClose })}>
                Löschen
              </Button>
            ) : <span />}
            {editable ? <Button type="submit" disabled={save.isPending}>Speichern</Button> : <Button type="button" onClick={onClose}>Schließen</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
