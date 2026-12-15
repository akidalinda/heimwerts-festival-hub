import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Das hat leider nicht geklappt</h1>
      <p className="mt-2 text-muted-foreground">
        Die Seite konnte nicht geladen werden. Bitte versuche es noch einmal.
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Nochmal versuchen
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Nicht gefunden</h1>
      <p className="mt-2 text-muted-foreground">Diese Seite gibt es nicht (mehr).</p>
      <Button asChild className="mt-6">
        <Link to="/">Zur Startseite</Link>
      </Button>
    </div>
  );
}
