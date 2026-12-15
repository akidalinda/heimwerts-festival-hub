import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/site/ContentPage";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { contentQuery } from "@/lib/queries";

export const Route = createFileRoute("/entdecken")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery(["entdecken"])),
  head: () => ({
    meta: [
      { title: "Entdecken – Interviews & mehr | hEimWeRTs" },
      { name: "description", content: "Reportagen, Radio-Interviews und Mitschnitte rund um das hEimWeRTs-Festival." },
      { property: "og:title", content: "Entdecken – Interviews & mehr | hEimWeRTs" },
      { property: "og:description", content: "Reportagen, Radio-Interviews und Mitschnitte rund um das hEimWeRTs-Festival." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentPage group="entdecken" />,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
