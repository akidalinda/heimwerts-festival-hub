// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/anmelden",
      hooks: {
        session: {
          create: {
            // Creates the person's profile row on sign-in so admins can find and approve them.
            before: async ({ user }) => {
              try {
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { error } = await supabaseAdmin.from("profiles").upsert(
                  {
                    user_id: user.id,
                    display_name: user.name ?? user.email ?? null,
                    email: user.email ?? null,
                    avatar_url: user.image ?? null,
                  },
                  { onConflict: "user_id", ignoreDuplicates: true },
                );
                if (error) console.error("Could not initialize user profile", error);
              } catch (error) {
                console.error("Could not initialize user profile", error);
              }
            },
          },
        },
      },
    });
  }
  return instance;
}
