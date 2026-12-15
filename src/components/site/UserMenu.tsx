import { Link, useRouter } from "@tanstack/react-router";
import { LogOut, Settings, UserRound } from "lucide-react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable-client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Sign-in control that follows the session: "Anmelden" when signed out, the account menu when signed in. */
export function UserMenu() {
  const { data: session } = lovable.auth.useSession();
  const router = useRouter();

  if (!session) {
    return (
      <Button asChild size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90">
        <Link to="/anmelden">Anmelden</Link>
      </Button>
    );
  }
  const user = session.user;
  const label = user.name ?? user.email ?? "Konto";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="max-w-44 gap-2 bg-brand text-brand-foreground hover:bg-brand/90">
          {user.image ? (
            <img src={user.image} alt="" className="size-5 rounded-full object-cover" />
          ) : (
            <UserRound className="size-4 shrink-0" />
          )}
          <span className="truncate">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
          {user.email ?? label}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/bereich">Mein Bereich</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            const { error } = lovable.auth.openAccount({ locale: "de" });
            if (error) toast.error("Die Kontoseite konnte nicht geöffnet werden.");
          }}
        >
          <Settings className="size-4" /> Konto verwalten
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            void lovable.auth.signOut({ callbackURL: "/" }).then(({ error }) => {
              if (error) toast.error("Abmelden hat nicht geklappt. Bitte versuche es noch einmal.");
              else void router.invalidate();
            });
          }}
        >
          <LogOut className="size-4" /> Abmelden
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
