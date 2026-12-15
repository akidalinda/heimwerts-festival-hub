import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useState } from "react";
import logo from "@/assets/logo-heimwerts.png.asset.json";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UserMenu } from "./UserMenu";

const nav = [
  { to: "/", label: "Festival" },
  { to: "/programm", label: "Programm" },
  { to: "/kuenstler", label: "Künstler" },
  { to: "/rueckblick", label: "Rückblick" },
  { to: "/termine", label: "Termine" },
  { to: "/mitmachen", label: "Mitmachen" },
  { to: "/entdecken", label: "Entdecken" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-primary text-primary-foreground">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 lg:flex lg:h-20">
        <Link to="/" className="shrink-0" aria-label="hEimWeRTs – Startseite">
          <img src={logo.url} alt="hEimWeRTs Kleinkunstfestival Brandenburg" width={277} height={141} className="h-11 w-auto lg:h-14" />
        </Link>
        <nav className="ml-6 hidden flex-1 items-center gap-1 lg:flex" aria-label="Hauptnavigation">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-primary-foreground/80 transition-colors hover:text-primary-foreground data-[status=active]:bg-primary-foreground/15 data-[status=active]:text-primary-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <UserMenu />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground lg:hidden" aria-label="Menü öffnen">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="px-4 pt-4">Menü</SheetTitle>
              <nav className="mt-2 flex flex-col px-2" aria-label="Hauptnavigation mobil">
                {[...nav, { to: "/kontakt", label: "Kontakt" } as const].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-3 text-lg font-medium hover:bg-accent"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
