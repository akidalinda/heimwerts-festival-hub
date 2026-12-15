import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Markdown } from "@/components/site/Markdown";
import { PageHeader } from "@/components/site/PageHeader";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { contentQuery } from "@/lib/queries";

const years = Array.from({ length: 13 }, (_, index) => 2013 + index).reverse();
const reviewContent = contentQuery(["rueckblick"]);

export const Route = createFileRoute("/rueckblick")({
  loader: ({ context }) => context.queryClient.ensureQueryData(reviewContent),
  head: () => ({
    meta: [
      { title: "Rückblick | hEimWeRTs" },
      { name: "description", content: "Bilder, Akteure und Spielorte der hEimWeRTs-Kleinkunstfestivals von 2013 bis 2025." },
      { property: "og:title", content: "Rückblick | hEimWeRTs" },
      { property: "og:description", content: "Festivalgeschichte zum Anschauen: Die Rückblicke auf die hEimWeRTs-Jahre 2013 bis 2025." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Rueckblick,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Rueckblick() {
  const { data: c } = useSuspenseQuery(reviewContent);
  return (
    <>
      <PageHeader kicker="Festivalgeschichte" title={c["rueckblick.title"] ?? "Rückblick"} />
      <div className="mx-auto max-w-5xl px-4 py-14">
        <Markdown className="max-w-3xl text-lg">{c["rueckblick.body"] ?? ""}</Markdown>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {years.map((year) => (
            <a
              key={year}
              href={`https://heimwerts-festival.de/rueckblick/${year}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-2xl border bg-card p-5 transition-colors hover:border-primary hover:bg-secondary"
              aria-label={`Rückblick ${year} in einem neuen Tab öffnen`}
            >
              <span className="font-display text-3xl font-extrabold">{year}</span>
              <ArrowUpRight className="size-5 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          ))}
        </div>
        <p className="mt-5 text-sm text-muted-foreground">Die Bildergalerien, Akteure und Spielorte öffnen in einem neuen Tab.</p>
      </div>
    </>
  );
}
