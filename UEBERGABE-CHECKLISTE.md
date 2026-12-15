# Übergabe-Checkliste: Umzug der Heimwerts-Webseite weg von Lovable

**Ziel:** Die Webseite läuft ohne Lovable, mit eigener Supabase-Datenbank und eigenem Hosting (Vercel oder Netlify).
**Code:** https://github.com/akidalinda/heimwerts-festival-hub. Alle Details stehen in der `README.md`, die Abschnittsnummern unten (z. B. §3.2) verweisen darauf.
**Geschätzter Aufwand:** 1–3 Arbeitstage. Den größten Teil macht die Umstellung der Anmeldung aus.
**Stand:** 15.12.2026

---

## Aufgaben

| # | Aufgabe | Wer | Hängt ab von | Erledigt |
|---|---|---|---|---|
| 1 | Konten bei Supabase (Region EU, PostgreSQL 16+) und Vercel/Netlify anlegen (§3.1) | Verein | – | ☐ |
| 2 | Entwickler*in Zugriff auf das GitHub-Repo, Supabase und das Hosting geben | Verein | 1 | ☐ |
| 3 | **Logo und Titelbild herunterladen** und im Code fest einbinden (§3.5) | Dev | 2 | ☐ |
| 4 | Datenbank-Export in Lovable anstoßen und die `.backup`-Datei übergeben (§3.2) | Verein | – | ☐ |
| 5 | Bilder aus dem Bucket `media` herunterladen (Ordner `site/`, `artists/`) und übergeben (§3.4) | Verein | – | ☐ |
| 6 | Datenbank mit `pg_restore` in Supabase einspielen und prüfen: Zeilenzahlen, `has_role`, `is_team`, RLS aktiv (§3.3) | Dev | 1, 4 | ☐ |
| 7 | Privaten Bucket `media` anlegen (8 MB, nur Bilder) und Bilder mit gleicher Ordnerstruktur hochladen (§3.4) | Dev | 1, 5 | ☐ |
| 8 | Supabase Auth einrichten: E-Mail + Passwort, Site-/Redirect-URLs, eigener SMTP-Versand (§3.7.1) | Dev | 1 | ☐ |
| 9 | Konten **mit den bisherigen Benutzer-IDs** aus `profiles` anlegen (§3.7.2) | Dev | 6, 8 | ☐ |
| 10 | Lovable Auth im Code durch Supabase Auth ersetzen (SSR-Sitzung per Cookie über `@supabase/ssr`), eigene Seiten für Anmelden, Registrieren, Passwort vergessen und Konto, Profil per Trigger anlegen (§3.7.4) | Dev | 8 | ☐ |
| 11 | Lovable-Reste entfernen: Fehlermeldungen an den Editor, Vorschau-Anmeldung, ungenutzte `LOVABLE_*`-Variablen (§2.1, §2.3) | Dev | 10 | ☐ |
| 12 | Hosting einrichten: Repo verbinden, `npm run build`, Node 20+, ggf. `NITRO_PRESET`, Umgebungsvariablen eintragen (§3.6, §2.3) | Dev | 3, 6, 7, 10 | ☐ |
| 13 | Testliste in §3.8 vollständig durchgehen, inkl. `npm test` | Dev + Verein | 9, 12 | ☐ |
| 14 | Kurz vor dem Umschalten Datenbank und Bilder frisch übertragen. Ab dann keine Änderungen mehr auf der alten Seite (§3.9) | Verein + Dev | 13 | ☐ |
| 15 | Allen Mitgliedern und Künstler*innen einen Link zum Festlegen des Passworts schicken (§3.7.3) | Dev | 14 | ☐ |
| 16 | Domain heimwerts-festival.de auf das neue Hosting umstellen (DNS) | Verein + Dev | 14 | ☐ |
| 17 | Einige Wochen parallel beobachten, **erst dann** das Lovable-Projekt löschen | Verein | 16 | ☐ |

**Kritischer Pfad:** 1 → 8 → 10 → 12 → 13 → 14 → 16 → 17. Die Schritte 3–7 laufen parallel dazu.

---

## Offene Risiken

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| **Passwörter kommen nicht mit**, weil die Konten bei Lovable Auth liegen | Alle müssen ein neues Passwort setzen. Manche verpassen die Mail oder melden sich beim Verein. | Mitglieder vorher ankündigen, eigenen SMTP-Versand testen, eine Ansprechperson benennen |
| **Benutzer-IDs lassen sich nicht übernehmen** | Aufgaben, Rollen und Künstlerbilder verlieren ihre Zuordnung, 34 Zugriffsregeln prüfen `auth.uid()` | Konten mit fester ID über die Admin-API anlegen und an einem Testkonto prüfen. Sonst alle `user_id`-Spalten und Bildordner umschreiben. |
| **Restore stößt auf Konflikte**: leere `auth.users`, vorhandene Supabase-Systemobjekte | Tabellen oder Verknüpfungen fehlen | Zuerst in einem Test-Supabase-Projekt einspielen, bei Bedarf `--schema=public` |
| **Logo- und Titelbild-Links funktionieren nur bei Lovable.** Die Seite ist noch nicht veröffentlicht, die Download-Adresse in §3.5 ist also eventuell nicht erreichbar. | Bilder fehlen auf der neuen Seite | Schritt 3 **zuerst** erledigen. Falls die Adresse nicht geht, die Dateien im Lovable-Editor herunterladen. |
| **Rückblick-Karten verlinken auf heimwerts-festival.de/rueckblick/…**, also auf die alte Seite | Nach der Domain-Umstellung zeigen die Links ins Leere | Vor Schritt 16 die Galerien in die neue Seite übernehmen oder die alte Seite unter einer anderen Adresse erhalten |
| **Änderungen während des Umzugs** auf der alten Seite | Sie fehlen auf der neuen Seite | Klaren Stichtag festlegen (Schritt 14) |
| **Rechte-Lücke bei der neuen Anmeldung** | Unberechtigte kommen in Mitglieder- oder Verwaltungsbereich | Rollenmodell beibehalten (§3.7.5) und Sperren in Schritt 13 ausdrücklich testen |
| **Service-Schlüssel gelangt in den Code** | Voller Datenbankzugriff für Fremde | `SUPABASE_SERVICE_ROLE_KEY` nur in den Hosting-Einstellungen eintragen |
| **Umzug wurde noch nicht durchgespielt.** Die Schritte beruhen auf Code und Dokumentation. | Unbekannte Stolpersteine | Erst einen vollständigen Probelauf auf einer Test-Adresse machen |
| **Lovable-Projekt zu früh gelöscht** | Datenbank, Bilder und Konten sind endgültig weg | Löschen erst nach Schritt 17 |

---

## Nicht Teil des Umzugs, aber noch offen
- Erinnerungen per E-Mail sind gespeichert, werden aber nicht verschickt. Dafür braucht es einen eigenen Dienst und einen Zeitplan.
- Foto-Rückblicke und Audio-Mitschnitte der alten Seite übernehmen
- Datenschutzerklärung anpassen
