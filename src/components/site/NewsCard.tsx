import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { NewsPost } from "@/lib/content.functions";
import { dayKey, formatDay } from "@/lib/dates";
import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";
import { Markdown } from "./Markdown";

export function NewsCard({ post }: { post: NewsPost }) {
  const [open, setOpen] = useState(false);
  const long = post.body.length > 420;
  return (
    <article className="rounded-2xl border bg-card p-6 md:p-8">
      <p className="text-sm font-medium text-muted-foreground">{formatDay(dayKey(post.published_at))}</p>
      <h3 className="mt-1 text-2xl font-extrabold leading-tight">{post.title}</h3>
      {post.image_url ? (
        <img src={mediaUrl(post.image_url)} alt="" loading="lazy" className="mt-4 aspect-video w-full rounded-xl object-cover" />
      ) : null}
      <div className={cn("relative mt-4", long && !open && "max-h-44 overflow-hidden")}>
        <Markdown>{post.body}</Markdown>
        {long && !open ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-card to-transparent" />
        ) : null}
      </div>
      {long ? (
        <Button variant="link" className="mt-2 h-auto p-0 font-bold" onClick={() => setOpen((v) => !v)}>
          {open ? "Weniger anzeigen" : "Weiterlesen"}
        </Button>
      ) : null}
    </article>
  );
}
