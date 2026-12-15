import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, Youtube } from "lucide-react";
import { contentQuery } from "@/lib/queries";

export function SiteFooter() {
  const { data: c } = useSuspenseQuery(contentQuery(["allgemein"]));
  const socials = [
    { href: c["social.instagram"], label: "Instagram", Icon: Instagram },
    { href: c["social.facebook"], label: "Facebook", Icon: Facebook },
    { href: c["social.youtube"], label: "YouTube", Icon: Youtube },
  ].filter((s) => s.href);
  return (
    <footer className="mt-24 bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-bold leading-tight text-brand">hEimWeRTs</p>
          <p className="mt-3 max-w-sm text-ink-foreground/75">{c["footer.tagline"]}</p>
          <div className="mt-6 flex gap-2">
            {socials.map(({ href, label, Icon }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                className="grid size-10 place-items-center rounded-full bg-ink-foreground/10 transition-colors hover:bg-brand hover:text-brand-foreground">
                <Icon className="size-5" />
              </a>
            ))}
          </div>
        </div>
        <nav className="flex flex-col gap-2 text-sm" aria-label="Fußzeile">
          <p className="mb-1 font-semibold uppercase tracking-wider text-ink-foreground/50">Verein</p>
          <Link to="/mitmachen" className="hover:text-brand">Mitmachen</Link>
          <Link to="/programm" className="hover:text-brand">Programm</Link>
          <Link to="/rueckblick" className="hover:text-brand">Rückblick</Link>
          <Link to="/termine" className="hover:text-brand">Termine</Link>
          <Link to="/kontakt" className="hover:text-brand">Kontakt</Link>
          <Link to="/impressum" className="hover:text-brand">Impressum / Datenschutz</Link>
        </nav>
        <nav className="flex flex-col gap-2 text-sm" aria-label="Interne Bereiche">
          <p className="mb-1 font-semibold uppercase tracking-wider text-ink-foreground/50">Intern</p>
          <Link to="/bereich" className="hover:text-brand">Mitgliederbereich</Link>
          <Link to="/bereich" className="hover:text-brand">Künstlerbereich</Link>
        </nav>
      </div>
      <div className="border-t border-ink-foreground/10 py-5 text-center text-xs text-ink-foreground/50">
        Kleinkunst Brandenburg e.V. · Brandenburg an der Havel
      </div>
    </footer>
  );
}
