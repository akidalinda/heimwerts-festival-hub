import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { EventList } from "@/components/site/EventList";
import { PageHeader } from "@/components/site/PageHeader";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { publicEventsQuery } from "@/lib/queries";

export const Route = createFileRoute("/termine")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicEventsQuery),
  head: () => ({
    meta: [
      { title: "Termine | hEimWeRTs" },
      { name: "description", content: "Kommende Veranstaltungen des Kleinkunst Brandenburg e.V. und des hEimWeRTs-Festivals." },
      { property: "og:title", content: "Termine | hEimWeRTs" },
      { property: "og:description", content: "Kommende Veranstaltungen des Kleinkunst Brandenburg e.V. und des hEimWeRTs-Festivals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Termine,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Termine() {
  const { data: events } = useSuspenseQuery(publicEventsQuery);
  return (
    <>
      <PageHeader kicker="Kalender" title="Termine">
        Festival, Netzwerkabende und alles, was der Verein sonst noch auf die Beine stellt.
      </PageHeader>
      <div className="mx-auto max-w-4xl px-4 py-14">
        {events.length > 0 ? (
          <EventList events={events} />
        ) : (
          <p className="rounded-2xl border border-dashed p-10 text-center text-lg text-muted-foreground">
            Aktuell stehen keine öffentlichen Termine an. Schau bald wieder vorbei!
          </p>
        )}
      </div>
    </>
  );
}
