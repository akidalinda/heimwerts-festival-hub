import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

/** Renders long texts from the content management (bold, links, lists, headings). */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("md leading-relaxed", className)}>
      <ReactMarkdown
        components={{
          a: ({ href, children: c }) => (
            <a href={href} {...(href?.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {c}
            </a>
          ),
          img: ({ src, alt }) => <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} loading="lazy" />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
