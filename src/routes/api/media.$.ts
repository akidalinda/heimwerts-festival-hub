import { createFileRoute } from "@tanstack/react-router";

// Serves uploaded pictures. Site pictures are public. An artist picture is public only while a
// published profile shows it; otherwise only the artist it belongs to and admins get it.
export const Route = createFileRoute("/api/media/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const path = params._splat ?? "";
        if (!/^(site|artists)\/[\w\-./]+$/.test(path) || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const isSite = path.startsWith("site/");
        let allowed = isSite;
        if (!isSite) {
          // Public only while a published profile shows this picture.
          const { data: shown } = await supabaseAdmin
            .from("artist_profiles")
            .select("id")
            .eq("published", true)
            .contains("images", [path])
            .limit(1);
          allowed = (shown?.length ?? 0) > 0;
          if (!allowed) {
            const { lovable } = await import("@/integrations/lovable.server");
            const session = await lovable.auth.getClientSession({ request }).catch(() => null);
            if (!session) return new Response("Not found", { status: 404 });
            allowed = session.user.id === path.split("/")[1];
            if (!allowed) {
              const { data: admin } = await supabaseAdmin
                .from("user_roles")
                .select("id")
                .eq("user_id", session.user.id)
                .eq("role", "admin")
                .maybeSingle();
              allowed = admin !== null;
            }
          }
        }
        if (!allowed) return new Response("Not found", { status: 404 });
        const { data, error } = await supabaseAdmin.storage.from("media").download(path);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "Content-Type": data.type || "application/octet-stream",
            // Artist pictures can be withdrawn at any time, so shared caches must not keep them.
            "Cache-Control": isSite ? "public, max-age=86400" : "private, no-cache",
            "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
