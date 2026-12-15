import { useSuspenseQuery } from "@tanstack/react-query";
import { contentQuery } from "@/lib/queries";
import { Markdown } from "./Markdown";
import { PageHeader } from "./PageHeader";

/** A simple page whose heading and text come from the content management. */
export function ContentPage({ group }: { group: string }) {
  const { data: c } = useSuspenseQuery(contentQuery([group]));
  return (
    <>
      <PageHeader title={c[`${group}.title`] ?? ""} />
      <div className="mx-auto max-w-3xl px-4 py-14">
        <Markdown className="text-lg">{c[`${group}.body`] ?? ""}</Markdown>
      </div>
    </>
  );
}
