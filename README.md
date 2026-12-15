# Heimwerts Festival – Webseite des Kleinkunst Brandenburg e.V.

Öffentliche Festival-Webseite mit Mitgliederbereich (Aufgaben, Kalender, Erinnerungen), Künstlerbereich und Verwaltung für alle Inhalte.

Diese Anleitung beschreibt, wie die Webseite **unabhängig von Lovable** betrieben werden kann: mit eigener Datenbank (z. B. Supabase) und eigenem Hosting (z. B. Vercel oder Netlify).

Stand: 15. Dezember 2026

**Zum Abhaken:** Die Aufgabenliste mit Zuständigkeiten und offenen Risiken steht in der [Übergabe-Checkliste](UEBERGABE-CHECKLISTE.md).

---

## 1. Kurz erklärt (für Nicht-Techniker)

Die Webseite besteht aus vier Teilen. Jeder Teil muss einzeln umziehen:

| Teil | Wo liegt er heute? | Wohin beim Umzug? | Aufwand |
| --- | --- | --- | --- |
| **Programmcode** | in diesem GitHub-Repository | bleibt hier | erledigt |
| **Inhalte und Daten** (Texte, Termine, Aufgaben, Künstlerprofile, Rollen) | Lovable Cloud (Datenbank) | eigene Datenbank, z. B. Supabase | gering – Export und Wiederherstellung |
| **Hochgeladene Bilder** | Lovable Cloud (Dateiablage „media“) | eigene Dateiablage, z. B. Supabase Storage | gering – herunterladen und hochladen |
| **Anmeldung und Benutzerkonten** | Lovable Auth | eigene Anmeldung, z. B. Supabase Auth | **größter Posten – braucht Programmierarbeit** |

**Das Wichtigste vorab:**

- Der Umzug ist machbar, aber **kein reiner Knopfdruck**. Für die Anmeldung muss eine Entwicklerin oder ein Entwickler Code umschreiben (geschätzt 1–3 Arbeitstage inklusive Test).
- **Die Benutzerkonten selbst ziehen nicht automatisch mit.** Namen, E-Mail-Adressen und Rollen der Personen sind in der Datenbank gespeichert und bleiben erhalten. Die Passwörter liegen aber bei Lovable Auth und stecken nicht im Datenbank-Export. Alle Mitglieder und Künstler müssen sich nach dem Umzug **einmal ein neues Passwort setzen**.
- **Das Lovable-Projekt erst löschen, wenn die neue Seite vollständig getestet ist.** Bis dahin läuft die bisherige Seite unverändert weiter.
- Nach dem Umzug können Änderungen nicht mehr per Lovable-Chat gemacht werden, sondern nur noch im Code.

---

## 2. Was an Lovable gebunden ist – und womit man es ersetzt

### 2.1 Funktionen

| Funktion | Bindung an Lovable | Betroffene Dateien | Ersatz |
| --- | --- | --- | --- |
| **Anmeldung, Registrierung, Abmelden, Konto-Seite** | Lovable Auth (gehostete Anmeldeseiten, Paket `@lovable.dev/lovable-auth-js`) | `src/integrations/auth/*`, `src/integrations/lovable-client.ts`, `src/integrations/lovable.server.ts`, `src/routes/api/auth.$.ts`, `src/routes/anmelden.tsx`, `src/components/site/UserMenu.tsx`, `src/routes/__root.tsx`, `src/routes/_authenticated.tsx`, `src/lib/access.functions.ts`, `src/routes/api/media.$.ts` | Supabase Auth (E-Mail + Passwort). Eigene Anmelde- und Registrierungsseite nötig, da die gehosteten Seiten entfallen. |
| **Datenbankzugriff als angemeldete Person** | Die Datenbank bekommt ein Lovable-Auth-Token (Zielgruppe `https://cloud-proxy.lovableapis.com`). Eine eigene Supabase-Datenbank akzeptiert dieses Token nicht. | `src/integrations/supabase/auth-factory.ts`, `auth-factory.server.ts`, `auth-attacher.ts`, `auth-middleware.ts`, `client.ts`, `realtime-auth.ts`, `cloud-audience.ts` | Standard-Supabase-Client mit Supabase-Auth-Sitzung. `auth-middleware.ts` enthält bereits einen Weg für normale Supabase-Tokens (unterer Teil der Datei). |
| **Profil beim ersten Anmelden anlegen** | Hook in der Lovable-Auth-Konfiguration | `src/integrations/auth/auth.server.ts` | Datenbank-Trigger auf `auth.users` oder derselbe Schritt nach der Supabase-Anmeldung |
| **Logo und Titelbild der Startseite** | Liegen im Lovable-Dateispeicher, Adresse `/__l5e/assets-v1/…` funktioniert nur auf Lovable-Hosting | `src/assets/logo-heimwerts.png.asset.json`, `src/assets/festival-illustration.webp.asset.json`, verwendet in `src/components/site/SiteHeader.tsx` und `src/routes/index.tsx` | Beide Dateien von der laufenden Seite herunterladen (siehe 3.5), in `src/assets/` ablegen und normal importieren |
| **Hosting / Build** | Paket `@lovable.dev/vite-tanstack-config` in `vite.config.ts`; Standardziel ist Cloudflare Workers | `vite.config.ts`, `package.json`, `.lovable/project.json`, `bunfig.toml` | Paket kann bleiben: außerhalb von Lovable erkennt es Vercel und Netlify selbst. Alternativ Ziel festlegen (siehe 3.6) oder durch eine eigene Vite-Konfiguration ersetzen. |
| **Fehlermeldungen an den Lovable-Editor** | Meldet Fehler an Lovable, außerhalb wirkungslos | `src/lib/lovable-error-reporting.ts` | Kann entfernt oder durch z. B. Sentry ersetzt werden |
| **Vorschau-Anmeldung im Lovable-Editor** | Nur im Lovable-Editor aktiv | `src/integrations/supabase/previewAuthStorage.ts` | Kann entfernt werden |
| **Datenbank-Änderungen (Migrationen)** | Werden über Lovable eingespielt (`LOVABLE_DB_MIGRATION_URL`) | `drizzle.config.ts`, `drizzle/migrations/*.sql` | Verbindungsadresse der eigenen Datenbank eintragen oder Supabase CLI nutzen |

### 2.2 Was dieses Projekt **nicht** verwendet

Damit entfällt hier jeweils ein Umzugsschritt:

- **E-Mail-Versand:** nicht eingebaut. Erinnerungen erscheinen nur im Mitgliederbereich. Ob ein Mitglied E-Mails wünscht, wird schon gespeichert (`profiles.email_reminders`), verschickt wird aber nichts. Wer das später ergänzt, braucht einen eigenen Dienst (z. B. Resend, Brevo, Postmark) und einen Zeitplan.
- **KI-Funktionen / Lovable AI Gateway:** keine Aufrufe im Code. Der Schlüssel `LOVABLE_API_KEY` ist im Projekt hinterlegt, wird vom Code aber nicht gelesen.
- **Connectoren:** keine im laufenden Code. Die GitHub-Verbindung dient nur dazu, diesen Code hochzuladen.
- **Geplante Jobs (Cron):** keine eingerichtet. `src/integrations/supabase/cron-auth.ts` und `LOVABLE_CRON_SECRET` sind vorbereitet, aber ungenutzt.
- **Edge Functions:** keine. Die gesamte Serverlogik steckt in `src/lib/*.functions.ts` und `src/routes/api/*` und zieht mit dem Code um.
- **Zahlungen:** keine.

### 2.3 Umgebungsvariablen

Die Datei `.env` ist absichtlich **nicht** in diesem Repository. Beim neuen Hosting müssen die Werte neu eingetragen werden.

| Variable | Heute | Nach dem Umzug |
| --- | --- | --- |
| `SUPABASE_URL`, `VITE_SUPABASE_URL` | Adresse der Lovable-Cloud-Datenbank | Adresse des eigenen Supabase-Projekts |
| `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY` | öffentlicher Schlüssel von Lovable Cloud | öffentlicher Schlüssel (anon/publishable) des eigenen Projekts |
| `SUPABASE_SERVICE_ROLE_KEY` | von Lovable verwaltet, **nicht einsehbar** | Service-Schlüssel des eigenen Projekts. **Geheim** – nur in den Einstellungen des Hostings eintragen, nie in den Code. Wird für Profilanlage und Bildauslieferung gebraucht. |
| `SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PROJECT_ID` | Kennung bei Lovable Cloud | Kennung des eigenen Projekts (auch in `supabase/config.toml`) |
| `LOVABLE_AUTH_TENANT_ID`, `VITE_LOVABLE_AUTH_TENANT_ID`, `LOVABLE_AUTH_CLIENT_ID`, `VITE_LOVABLE_AUTH_CLIENT_ID`, `LOVABLE_AUTH_CLIENT_SECRET`, `LOVABLE_AUTH_SECRET` | Lovable Auth | entfallen, sobald die Anmeldung ersetzt ist |
| `LOVABLE_API_KEY` | Lovable AI Gateway / Connectoren | entfällt (ungenutzt) |
| `LOVABLE_CRON_SECRET` | Schutz für geplante Jobs | entfällt (ungenutzt); bei eigenen Jobs ein eigenes Geheimnis vergeben |
| `LOVABLE_DB_MIGRATION_URL` | nur innerhalb von Lovable | Verbindungsadresse der eigenen Datenbank |

---

## 3. Umzug Schritt für Schritt

### 3.1 Vorbereitung

1. Konto bei Supabase und beim Hosting-Anbieter (Vercel oder Netlify) anlegen.
2. Neues Supabase-Projekt erstellen, Region Europa (z. B. Frankfurt), **PostgreSQL 16 oder neuer**.
3. Einen Zeitpunkt wählen, zu dem niemand Inhalte ändert. Was nach dem Export noch in der alten Seite eingetragen wird, fehlt in der neuen.

### 3.2 Datenbank exportieren (in Lovable)

1. **More → Database → Manage → Settings**
2. Unter **Export project data** auf **Export data** klicken.
3. In der Karte **Database** auf **Export**, dann **Start export**.
4. Die Datei (`.backup`, PostgreSQL-Format) über den Link in der E-Mail oder unter **More → Storage** herunterladen.

Hinweise: höchstens ein Export pro 24 Stunden; die Datenbank muss laufen.

**Der Export enthält:** alle Tabellen samt Inhalten und Zugriffsregeln – `site_content`, `news_posts`, `events`, `tasks`, `reminders`, `reminder_completions`, `artist_profiles`, `profiles`, `user_roles`.

**Der Export enthält nicht:** hochgeladene Bilder, Geheimnisse, Anmelde-Einstellungen – und in diesem Projekt auch **keine Passwörter**, weil die Konten bei Lovable Auth liegen und die Tabelle `auth.users` leer ist.

### 3.3 Datenbank wiederherstellen (Entwickler)

```sh
pg_restore --no-owner --no-privileges \
  --dbname "postgresql://postgres:<PASSWORT>@<HOST>:5432/postgres" \
  heimwerts.backup
```

- Meldungen zu bereits vorhandenen Supabase-Systemobjekten (Schemas `auth`, `storage`, Erweiterungen) sind normal. Bei Bedarf nur das Schema `public` einspielen: `--schema=public`.
- Alternative ohne Export: Die Struktur lässt sich aus `drizzle/migrations/0000`–`0003` neu aufbauen; dann fehlen aber die Inhalte.
- Danach prüfen: Zeilenzahl je Tabelle, Funktionen `has_role` und `is_team`, Row Level Security auf allen Tabellen aktiv, Zugriffsregeln für `storage.objects` vorhanden.

### 3.4 Bilder umziehen

1. In Lovable unter **More → Storage** den Bucket **media** öffnen und alle Dateien herunterladen (Ordner `site/` und `artists/`).
2. Im eigenen Supabase-Projekt einen Bucket mit **genau demselben Namen `media`** anlegen: **privat**, Größenlimit 8 MB, nur Bilddateien.
3. Dateien mit **identischer Ordnerstruktur** hochladen. In der Datenbank stehen nur die Pfade (z. B. `artists/<Benutzer-ID>/bild.jpg`) – stimmen sie, erscheinen die Bilder wieder.

Die Bilder werden nicht direkt aus dem Bucket ausgeliefert, sondern über `src/routes/api/media.$.ts`. Dort wird entschieden, wer ein Bild sehen darf (unveröffentlichte Künstlerbilder bleiben privat). Das funktioniert unverändert weiter, sobald `SUPABASE_SERVICE_ROLE_KEY` gesetzt ist.

### 3.5 Logo und Titelbild in den Code holen

```sh
curl -o src/assets/logo-heimwerts.png \
  "https://heimwerts-festival-hub.lovable.app/__l5e/assets-v1/a2554bb3-5d62-4ccd-bd50-07a7bc0db5f5/logo-heimwerts.png"
curl -o src/assets/festival-illustration.webp \
  "https://heimwerts-festival-hub.lovable.app/__l5e/assets-v1/455bad4c-6aaa-4b4a-bcf9-e373565c7124/festival-illustration.webp"
```

Anschließend in `SiteHeader.tsx` und `routes/index.tsx` die Importe der `.asset.json`-Dateien durch die Bilddateien ersetzen (`import logo from "@/assets/logo-heimwerts.png"` und `logo` statt `logo.url`) und die beiden `.asset.json`-Dateien löschen. **Das muss geschehen, solange die Lovable-Seite noch online ist.**

### 3.6 Hosting einrichten

1. Beim Hosting-Anbieter dieses GitHub-Repository verbinden.
2. Build-Befehl `npm run build`, Node.js 20 oder neuer.
3. Das Projekt ist eine **Server-Anwendung** (TanStack Start, serverseitiges Rendern), kein reiner statischer Auftritt. Vercel und Netlify werden beim Build automatisch erkannt. Falls nicht, das Ziel festlegen – per Umgebungsvariable `NITRO_PRESET=vercel` bzw. `NITRO_PRESET=netlify` oder fest in `vite.config.ts`:
   ```ts
   export default defineConfig({
     nitro: { preset: "vercel" },
     tanstackStart: { server: { entry: "server" } },
   });
   ```
4. Umgebungsvariablen aus Abschnitt 2.3 eintragen.
5. `src/server.ts` enthält den Hinweis, Antworten nicht selbst zu komprimieren – das gilt auch bei Vercel und Netlify.

### 3.7 Anmeldung ersetzen (Entwickler – der eigentliche Aufwand)

1. **Supabase Auth einschalten:** E-Mail + Passwort; in den Auth-Einstellungen **Site URL** und **Redirect URLs** auf die neue Adresse setzen; eigenen SMTP-Versand für Bestätigungs- und Passwort-Mails hinterlegen.
2. **Konten neu anlegen – mit den bisherigen Benutzer-IDs.** Alle Daten und Zugriffsregeln hängen an `profiles.user_id` (34 Regeln prüfen `auth.uid()`). Für jede Zeile in `profiles` ein Konto mit derselben ID und E-Mail anlegen, z. B. über die Admin-Schnittstelle (`auth.admin.createUser({ id, email, email_confirm: true })`). Lässt sich die ID nicht übernehmen, müssen alle `user_id`-Spalten und die Bildordner `artists/<Benutzer-ID>/` umgeschrieben werden.
3. **Passwörter:** nicht übertragbar. Allen Personen einen „Passwort festlegen“-Link schicken.
4. **Code umstellen:**
   - `@lovable.dev/lovable-auth-js` und die Ordner/Dateien `src/integrations/auth/`, `lovable-client.ts`, `lovable.server.ts`, `routes/api/auth.$.ts` entfernen.
   - `src/integrations/supabase/client.ts` auf den normalen Supabase-Client zurückführen (Sitzung im Browser speichern), `auth-factory*.ts`, `realtime-auth.ts`, `cloud-audience.ts`, `previewAuthStorage.ts` entfernen.
   - Für serverseitiges Rendern die Sitzung per Cookie lesen (`@supabase/ssr`), damit `__root.tsx`, `_authenticated.tsx`, `access.functions.ts` und `api/media.$.ts` weiterhin wissen, wer angemeldet ist.
   - `routes/anmelden.tsx` zu einem eigenen Formular (Anmelden, Registrieren, Passwort vergessen) ausbauen; `UserMenu.tsx` auf `supabase.auth.signOut()` umstellen und eine eigene Konto-Seite ergänzen.
   - Profilanlage aus `auth.server.ts` in einen Trigger oder den Registrierungsablauf verlegen.
5. **Beibehalten:** das Rollenmodell. Neue Konten haben keine Rolle, bis eine Verwalterin sie unter **Verwaltung → Personen** freischaltet. Niemand darf sich selbst eine Rolle geben können.

### 3.8 Testen

- [ ] Startseite, Programm, Rückblick, Termine, Künstler, Mitmachen, Kontakt, Impressum zeigen ihre Inhalte
- [ ] Logo und Titelbild erscheinen
- [ ] Registrieren → Konto wartet auf Freischaltung → Verwaltung schaltet frei
- [ ] Mitglied: Aufgabe anlegen und verschieben, Termin anlegen, Erinnerung abhaken
- [ ] Künstler: Profil bearbeiten, Bild hochladen, veröffentlichen; unveröffentlichtes Bild ist ohne Anmeldung nicht abrufbar
- [ ] Verwaltung: Text ändern, Beitrag unter „Aktuelles“ anlegen
- [ ] Mitglieder- und Verwaltungsbereich sind ohne passende Rolle gesperrt
- [ ] `npm test` läuft fehlerfrei

### 3.9 Umschalten und Aufräumen

1. Kurz vor dem Umschalten Datenbank und Bilder **noch einmal frisch** übertragen.
2. Domain (z. B. heimwerts-festival.de) beim neuen Hosting eintragen und DNS umstellen.
3. Einige Wochen parallel beobachten.
4. **Erst dann** das Lovable-Projekt löschen. Das entfernt Datenbank, Sicherungen, Konten und Bilder endgültig.

---

## 4. Noch offene Punkte (unabhängig vom Umzug)

- Erinnerungen per E-Mail verschicken
- Foto-Rückblicke und Audio-Mitschnitte der alten Seite übernehmen (die Jahres-Karten verlinken derzeit auf heimwerts-festival.de)
- Datenschutzerklärung an die neue Seite anpassen

---

## 5. Entwicklung

```sh
git clone https://github.com/akidalinda/heimwerts-festival-hub.git
cd heimwerts-festival-hub
npm install
npm run dev      # lokale Vorschau
npm test         # Tests
npm run build    # Produktions-Build
```

Für den lokalen Start wird eine `.env` mit den Variablen aus Abschnitt 2.3 benötigt.

**Technik:** TanStack Start (React 19, serverseitiges Rendern), TypeScript, Tailwind CSS 4, Supabase (PostgreSQL, Storage), Vitest. Projektregeln für Entwickler stehen in `AGENTS.md`.

## 6. Quellen

- Lovable-Dokumentation: [Externes Hosting](https://docs.lovable.dev/tips-tricks/external-deployment-hosting)
- Lovable-Dokumentation: [Datenbank-Sicherungen und Export](https://docs.lovable.dev/features/database-backups)
