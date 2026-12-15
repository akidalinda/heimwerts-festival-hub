import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Markdown } from "@/components/site/Markdown";
import { PageHeader } from "@/components/site/PageHeader";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { contentQuery } from "@/lib/queries";

const query = contentQuery(["mitmachen"]);

export const Route = createFileRoute("/mitmachen")({
  loader: ({ context }) => context.queryClient.ensureQueryData(query),
  head: () => ({
    meta: [
      { title: "Mitmachen – als Akteur, Helfer oder im Orga-Team | hEimWeRTs" },
      { name: "description", content: "Tritt beim hEimWeRTs-Festival auf, hilf beim Aufbau oder werde Teil des Orga-Teams des Kleinkunst Brandenburg e.V." },
      { property: "og:title", content: "Mitmachen beim hEimWeRTs-Festival" },
      { property: "og:description", content: "Auf der Bühne, hinter der Bar oder im Orga-Team – so kannst du dabei sein." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Mitmachen,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Mitmachen() {
  const { data: c } = useSuspenseQuery(query);
  const cards = [
    { title: "Als Akteur", text: c["mitmachen.akteur_text"] ?? "", cta: "Künstlerkonto erstellen" },
    { title: "Als Helfer", text: c["mitmachen.helfer_text"] ?? "", cta: null },
    { title: "Im Orga-Team", text: c["mitmachen.orga_text"] ?? "", cta: "Mitgliedskonto erstellen" },
  ];
  return (
    <>
      <PageHeader kicker="Mitmachen" title={c["mitmachen.title"] ?? "Dabei sein"}>
        <Markdown>{c["mitmachen.intro"] ?? ""}</Markdown>
      </PageHeader>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
        {cards.map((card) => (
          <section key={card.title} className="flex flex-col rounded-2xl border bg-card p-6 md:p-8">
            <h2 className="text-2xl font-extrabold">{card.title}</h2>
            <Markdown className="mt-4 flex-1">{card.text}</Markdown>
            {card.cta ? (
              <Button asChild variant="secondary" className="mt-6 self-start rounded-full">
                <Link to="/anmelden">{card.cta}</Link>
              </Button>
            ) : null}
          </section>
        ))}
      </div>
    </>
  );
}
