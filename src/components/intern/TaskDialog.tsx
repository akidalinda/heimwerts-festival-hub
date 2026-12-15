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
import { deleteTask, saveTask, type Task, type TaskStatus } from "@/lib/tasks.functions";

export const statusLabels: Record<TaskStatus, string> = { todo: "Offen", doing: "In Arbeit", done: "Erledigt" };

interface Props {
  task: Task | null;
  defaults?: { status?: TaskStatus; assignee_id?: string | null };
  team: Person[];
  onClose: () => void;
}

export function TaskDialog({ task, defaults, team, onClose }: Props) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaults?.status ?? "todo");
  const [due, setDue] = useState(task?.due_date ?? "");
  const [assignee, setAssignee] = useState((task ? task.assignee_id : defaults?.assignee_id) ?? "none");
  const save = useAction(useServerFn(saveTask), ["tasks"], "Aufgabe gespeichert");
  const remove = useAction(useServerFn(deleteTask), ["tasks"], "Aufgabe gelöscht");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{task ? "Aufgabe bearbeiten" : "Neue Aufgabe"}</DialogTitle>
          <DialogDescription>Allgemeine Aufgaben sehen alle, persönliche gehören einer Person.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              {
                ...(task ? { id: task.id } : {}),
                title,
                description,
                status,
                due_date: due || null,
                assignee_id: assignee === "none" ? null : assignee,
              },
              { onSuccess: onClose },
            );
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="t-title">Titel</Label>
            <Input id="t-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="t-desc">Beschreibung</Label>
            <Textarea id="t-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label>Zuständig</Label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger aria-label="Zuständig"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Allgemein (alle)</SelectItem>
                  {team.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>{p.display_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(statusLabels) as TaskStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-due">Fällig am</Label>
              <Input id="t-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {task ? (
              <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending}
                onClick={() => remove.mutate({ id: task.id }, { onSuccess: onClose })}>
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
