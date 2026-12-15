import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import heroArt from "@/assets/festival-illustration.webp.asset.json";
import { EventList } from "@/components/site/EventList";
import { Markdown } from "@/components/site/Markdown";
import { NewsCard } from "@/components/site/NewsCard";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { mediaUrl } from "@/lib/media";
import { contentQuery, newsQuery, publicEventsQuery } from "@/lib/queries";

const homeContent = contentQuery(["home"]);

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(homeContent),
      context.queryClient.ensureQueryData(newsQuery),
      context.queryClient.ensureQueryData(publicEventsQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "hEimWeRTs – Kleinkunstfestival Brandenburg an der Havel" },
      {
        name: "description",
        content:
          "Musik, Theater, Lesungen, Zirkus und Workshops: das eintrittsfreie hEimWeRTs-Kleinkunstfestival des Kleinkunst Brandenburg e.V.",
      },
      { property: "og:title", content: "hEimWeRTs – Kleinkunstfestival Brandenburg an der Havel" },
      {
        property: "og:description",
        content: "Das eintrittsfreie Kleinkunstfestival im Spätsommer – ehrenamtlich organisiert, offen für alle.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Index() {
  const { data: c } = useSuspenseQuery(homeContent);
  const { data: news } = useSuspenseQuery(newsQuery);
  const { data: events } = useSuspenseQuery(publicEventsQuery);
  const t = (key: string) => c[`home.${key}`] ?? "";
  const tags = t("expect_tags")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const blocks = [
    { title: t("about_title"), text: t("about_text") },
    { title: t("what_title"), text: t("what_text") },
    { title: t("expect_title"), text: t("expect_text") },
  ];

  return (
    <>
      <section className="relative isolate overflow-hidden bg-brand text-brand-foreground">
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-[58%] md:block">
          <img
            src={t("hero_image") ? mediaUrl(t("hero_image")) : heroArt.url}
            alt=""
            fetchPriority="high"
            width={1792}
            height={1008}
            className="size-full object-cover object-right"
          />
          <div className="absolute inset-y-0 left-0 w-40 bg-linear-to-r from-brand to-transparent" />
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-12 pb-10 md:min-h-[38rem] md:py-24">
          <div className="md:max-w-[42%]">
            <p className="text-sm font-bold uppercase tracking-widest">{t("hero_kicker")}</p>
            <h1 className="mt-4 text-[2.6rem] font-extrabold leading-[1.02] md:text-[2.75rem] lg:text-[3.4rem]">
              {t("hero_title")}
            </h1>
            <Markdown className="mt-6 text-lg font-medium">{t("hero_text")}</Markdown>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/kuenstler">
                  Künstler entdecken <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full border-brand-foreground bg-transparent text-brand-foreground hover:bg-brand-foreground hover:text-brand">
                <Link to="/mitmachen">Mitmachen</Link>
              </Button>
            </div>
          </div>
        </div>
        <img
          src={t("hero_image") ? mediaUrl(t("hero_image")) : heroArt.url}
          alt=""
          width={1792}
          height={1008}
          className="aspect-[4/3] w-full object-cover object-[80%_center] md:hidden"
        />
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-2 md:py-24">
        <h2 className="text-4xl font-extrabold leading-[1.05] md:text-5xl">{t("intro_title")}</h2>
        <Markdown className="text-lg text-foreground/85">{t("intro_text")}</Markdown>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-3 md:py-24">
          {blocks.map((b, i) => (
            <div key={b.title}>
              <p className="font-display text-5xl font-extrabold text-brand">0{i + 1}</p>
              <h2 className="mt-3 text-2xl font-extrabold">{b.title}</h2>
              <Markdown className="mt-4 text-primary-foreground/85 [&_a]:text-brand">{b.text}</Markdown>
            </div>
          ))}
        </div>
        {tags.length > 0 ? (
          <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pb-16">
            {tags.map((tag) => (
              <span key={tag} className="rounded-full border border-primary-foreground/30 px-4 py-1.5 text-sm font-medium">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </section>

      {events.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pt-16 md:pt-24">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold md:text-4xl">Nächste Termine</h2>
            <Link to="/termine" className="shrink-0 font-bold text-primary underline underline-offset-4">
              Alle Termine
            </Link>
          </div>
          <EventList events={events.slice(0, 3)} />
        </section>
      ) : null}

      {news.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pt-16 md:pt-24">
          <h2 className="mb-6 text-3xl font-extrabold md:text-4xl">Aktuelles</h2>
          <div className="grid items-start gap-6 md:grid-cols-2">
            {news.map((post) => (
              <NewsCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 pt-16 md:pt-24">
        <div className="grid gap-8 rounded-3xl bg-brand-soft p-8 md:grid-cols-[1fr_auto] md:items-center md:p-14">
          <div>
            <h2 className="text-3xl font-extrabold md:text-4xl">{t("engage_title")}</h2>
            <Markdown className="mt-4 max-w-2xl text-lg">{t("engage_text")}</Markdown>
          </div>
          <Button asChild size="lg" className="rounded-full">
            <Link to="/mitmachen">
              So kannst du mitmachen <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
        {t("english_text") ? (
          <Markdown className="mx-auto mt-10 max-w-2xl text-center text-muted-foreground">{t("english_text")}</Markdown>
        ) : null}
      </section>
    </>
  );
}
