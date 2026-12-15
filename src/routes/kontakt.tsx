import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/site/ContentPage";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { contentQuery } from "@/lib/queries";

export const Route = createFileRoute("/kontakt")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery(["kontakt"])),
  head: () => ({
    meta: [
      { title: "Kontakt | hEimWeRTs" },
      { name: "description", content: "So erreichst du den Kleinkunst Brandenburg e.V., den Verein hinter dem hEimWeRTs-Festival." },
      { property: "og:title", content: "Kontakt | hEimWeRTs" },
      { property: "og:description", content: "So erreichst du den Kleinkunst Brandenburg e.V., den Verein hinter dem hEimWeRTs-Festival." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentPage group="kontakt" />,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
