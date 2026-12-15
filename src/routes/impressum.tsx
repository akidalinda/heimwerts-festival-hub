import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/site/ContentPage";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { contentQuery } from "@/lib/queries";

export const Route = createFileRoute("/impressum")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery(["impressum"])),
  head: () => ({
    meta: [
      { title: "Impressum & Datenschutz | hEimWeRTs" },
      { name: "description", content: "Impressum und Datenschutzerklärung des Kleinkunst Brandenburg e.V." },
      { property: "og:title", content: "Impressum & Datenschutz | hEimWeRTs" },
      { property: "og:description", content: "Impressum und Datenschutzerklärung des Kleinkunst Brandenburg e.V." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentPage group="impressum" />,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
