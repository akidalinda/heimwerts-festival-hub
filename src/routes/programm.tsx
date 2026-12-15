import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/site/ContentPage";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { contentQuery } from "@/lib/queries";

export const Route = createFileRoute("/programm")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery(["programm"])),
  head: () => ({
    meta: [
      { title: "Programm 2026 | hEimWeRTs" },
      { name: "description", content: "Das Programm des hEimWeRTs-Kleinkunstfestivals: Musik, Theater, Workshops, Kabarett und Mitmachaktionen im Slawendorf Brandenburg." },
      { property: "og:title", content: "Programm 2026 | hEimWeRTs" },
      { property: "og:description", content: "Alle Auftritte, Workshops und Mitmachaktionen des hEimWeRTs-Kleinkunstfestivals auf einen Blick." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentPage group="programm" />,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
