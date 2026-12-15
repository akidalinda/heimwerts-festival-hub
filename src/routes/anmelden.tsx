import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/anmelden")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => {
    const error = s["error"];
    const description = s["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  beforeLoad: ({ context, search }) => {
    if (context.session && !search.error) throw redirect({ to: "/bereich" });
  },
  head: () => ({
    meta: [
      { title: "Anmelden | hEimWeRTs" },
      { name: "description", content: "Anmeldung für Vereinsmitglieder und Künstler des hEimWeRTs-Festivals." },
      { property: "og:title", content: "Anmelden | hEimWeRTs" },
      { property: "og:description", content: "Anmeldung für Vereinsmitglieder und Künstler des hEimWeRTs-Festivals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Anmelden,
});

function Anmelden() {
  const search = Route.useSearch();
  const router = useRouter();
  const [failed, setFailed] = useState<string | null>(
    search.error ? (search.error_description ?? "") : null,
  );
  const options = { callbackURL: "/bereich", errorCallbackURL: "/anmelden", locale: "de" };
  const done = ({ error }: { error?: { message?: string } | null }) => {
    if (error) {
      setFailed(error.message ?? "");
      return;
    }
    void router.invalidate().then(() => router.navigate({ to: "/bereich" }));
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-16 md:py-24">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Mitglieder & Künstler</p>
      <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">Anmelden</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Vereinsmitglieder finden hier Aufgaben, Kalender und Erinnerungen. Künstlerinnen und Künstler pflegen ihr
        Profil für die Webseite.
      </p>
      {failed !== null ? (
        <div role="alert" className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
          <p className="font-bold">Die Anmeldung wurde nicht abgeschlossen.</p>
          {failed ? <p className="mt-1 text-sm">{failed}</p> : null}
          <p className="mt-1 text-sm">Bitte versuche es noch einmal.</p>
        </div>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="lg" className="rounded-full" onClick={() => void lovable.auth.signIn(options).then(done)}>
          Anmelden
        </Button>
        <Button size="lg" variant="outline" className="rounded-full" onClick={() => void lovable.auth.signUp(options).then(done)}>
          Konto erstellen
        </Button>
      </div>
      <p className="mt-8 rounded-xl bg-brand-soft p-4 text-sm">
        <strong>Neu hier?</strong> Erstelle ein Konto. Danach schaltet dich der Verein als Mitglied oder als
        Künstler frei – erst dann siehst du deinen Bereich.
      </p>
    </div>
  );
}
