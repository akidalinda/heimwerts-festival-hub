import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Globe, Instagram } from "lucide-react";
import { Markdown } from "@/components/site/Markdown";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { mediaUrl } from "@/lib/media";
import { artistQuery } from "@/lib/queries";

function externalUrl(value: string, base = "https://"): string {
  return /^https?:\/\//.test(value) ? value : `${base}${value.replace(/^@/, "")}`;
}

export const Route = createFileRoute("/kuenstler/$id")({
  loader: async ({ context, params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const artist = await context.queryClient.ensureQueryData(artistQuery(params.id));
    if (!artist) throw notFound();
    return { name: artist.name, tagline: artist.tagline, genre: artist.genre };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Künstler | hEimWeRTs" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} | hEimWeRTs`;
    const description = loaderData.tagline || `${loaderData.name}${loaderData.genre ? ` – ${loaderData.genre}` : ""} beim hEimWeRTs-Kleinkunstfestival.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: ArtistPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ArtistPage() {
  const { id } = Route.useParams();
  const { data: a } = useSuspenseQuery(artistQuery(id));
  if (!a) return <RouteNotFound />;
  const [cover, ...more] = a.images;
  return (
    <article className="mx-auto max-w-5xl px-4 py-10 md:py-14">
      <Link to="/kuenstler" className="inline-flex items-center gap-1 text-sm font-bold text-primary">
        <ArrowLeft className="size-4" /> Alle Künstler
      </Link>
      <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-end">
        <div>
          {a.genre ? <p className="text-sm font-bold uppercase tracking-widest text-primary">{a.genre}</p> : null}
          <h1 className="mt-2 text-5xl font-extrabold leading-[1.02] md:text-6xl">{a.name}</h1>
          {a.tagline ? <p className="mt-4 text-xl text-muted-foreground">{a.tagline}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            {a.website ? (
              <a href={externalUrl(a.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-bold text-secondary-foreground">
                <Globe className="size-4" /> Webseite
              </a>
            ) : null}
            {a.instagram ? (
              <a href={externalUrl(a.instagram, "https://instagram.com/")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-bold text-secondary-foreground">
                <Instagram className="size-4" /> Instagram
              </a>
            ) : null}
          </div>
        </div>
        {cover ? (
          <figure>
            <img src={mediaUrl(cover)} alt={a.name} fetchPriority="high" className="aspect-[4/3] w-full rounded-3xl object-cover" />
            {a.photo_credit ? <figcaption className="mt-2 text-xs text-muted-foreground">© {a.photo_credit}</figcaption> : null}
          </figure>
        ) : null}
      </div>
      {a.bio ? <Markdown className="mt-10 max-w-3xl text-lg">{a.bio}</Markdown> : null}
      {more.length > 0 ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {more.map((img) => (
            <img key={img} src={mediaUrl(img)} alt={`${a.name} – weiteres Bild`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
          ))}
        </div>
      ) : null}
    </article>
  );
}
