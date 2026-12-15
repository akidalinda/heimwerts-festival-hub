import { Link } from "@tanstack/react-router";

const tabs = [
  { to: "/verwaltung", label: "Seiteninhalte", exact: true },
  { to: "/verwaltung/aktuelles", label: "Aktuelles", exact: false },
  { to: "/verwaltung/kuenstler", label: "Künstler", exact: false },
  { to: "/verwaltung/personen", label: "Personen & Freischaltung", exact: false },
] as const;

export function AdminNav() {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Content Management</p>
      <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Verwaltung</h1>
      <nav className="mt-5 flex gap-1 overflow-x-auto border-b" aria-label="Verwaltung">
        {tabs.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            activeOptions={{ exact: t.exact }}
            className="shrink-0 border-b-2 border-transparent px-3 py-2.5 text-sm font-bold text-muted-foreground hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-primary"
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
