-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'member', 'artist');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
-- Team = members and admins (the people who may use the members' area)
CREATE OR REPLACE FUNCTION public.is_team(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin', 'member'))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_team(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_team(uuid) TO authenticated, service_role;

CREATE POLICY "Read own roles or all as admin" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins grant roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins revoke roles" ON public.user_roles FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  display_name text,
  email text,
  avatar_url text,
  email_reminders boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own profile, team reads all" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_team((select auth.uid()))));
CREATE POLICY "Insert own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- Tasks (board)
CREATE TYPE public.task_status AS ENUM ('todo', 'doing', 'done');
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status public.task_status NOT NULL DEFAULT 'todo',
  due_date date,
  assignee_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_assignee_idx ON public.tasks (assignee_id);
CREATE INDEX tasks_status_idx ON public.tasks (status, due_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT ALL ON public.tasks TO service_role;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team reads tasks" ON public.tasks FOR SELECT TO authenticated
  USING ((select public.is_team((select auth.uid()))));
CREATE POLICY "Team creates tasks" ON public.tasks FOR INSERT TO authenticated
  WITH CHECK ((select public.is_team((select auth.uid()))) AND created_by = (select auth.uid()));
CREATE POLICY "Team updates tasks" ON public.tasks FOR UPDATE TO authenticated
  USING ((select public.is_team((select auth.uid())))) WITH CHECK ((select public.is_team((select auth.uid()))));
CREATE POLICY "Team deletes tasks" ON public.tasks FOR DELETE TO authenticated
  USING ((select public.is_team((select auth.uid()))));

-- Calendar events
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  is_public boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_starts_idx ON public.events (starts_at);
GRANT SELECT ON public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads public events" ON public.events FOR SELECT TO anon USING (is_public);
CREATE POLICY "Signed-in read public events, team all" ON public.events FOR SELECT TO authenticated
  USING (is_public OR (select public.is_team((select auth.uid()))));
CREATE POLICY "Team creates events" ON public.events FOR INSERT TO authenticated
  WITH CHECK ((select public.is_team((select auth.uid()))) AND created_by = (select auth.uid()));
CREATE POLICY "Team updates events" ON public.events FOR UPDATE TO authenticated
  USING ((select public.is_team((select auth.uid())))) WITH CHECK ((select public.is_team((select auth.uid()))));
CREATE POLICY "Team deletes events" ON public.events FOR DELETE TO authenticated
  USING ((select public.is_team((select auth.uid()))));

-- Reminders
CREATE TYPE public.reminder_repeat AS ENUM ('none', 'monthly', 'yearly');
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  due_date date NOT NULL,
  repeat public.reminder_repeat NOT NULL DEFAULT 'none',
  recipient_id uuid, -- null = all members
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reminders_recipient_idx ON public.reminders (recipient_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminders TO authenticated;
GRANT ALL ON public.reminders TO service_role;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team reads own and general reminders" ON public.reminders FOR SELECT TO authenticated
  USING ((select public.is_team((select auth.uid()))) AND (recipient_id IS NULL OR recipient_id = (select auth.uid()) OR created_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'))));
CREATE POLICY "Members remind themselves, admins anyone" ON public.reminders FOR INSERT TO authenticated
  WITH CHECK ((select public.is_team((select auth.uid()))) AND created_by = (select auth.uid()) AND (recipient_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'))));
CREATE POLICY "Creator or admin updates reminders" ON public.reminders FOR UPDATE TO authenticated
  USING ((select public.is_team((select auth.uid()))) AND (created_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'))))
  WITH CHECK ((recipient_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'))));
CREATE POLICY "Creator or admin deletes reminders" ON public.reminders FOR DELETE TO authenticated
  USING ((select public.is_team((select auth.uid()))) AND (created_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'))));

CREATE TABLE public.reminder_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_id uuid NOT NULL REFERENCES public.reminders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  occurrence_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reminder_id, user_id, occurrence_date)
);
CREATE INDEX reminder_completions_user_idx ON public.reminder_completions (user_id);
GRANT SELECT, INSERT, DELETE ON public.reminder_completions TO authenticated;
GRANT ALL ON public.reminder_completions TO service_role;
ALTER TABLE public.reminder_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own completions, admin all" ON public.reminder_completions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Tick own reminders" ON public.reminder_completions FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_team((select auth.uid()))));
CREATE POLICY "Untick own reminders" ON public.reminder_completions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Artists
CREATE TABLE public.artist_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  name text NOT NULL DEFAULT '',
  genre text NOT NULL DEFAULT '',
  tagline text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  instagram text NOT NULL DEFAULT '',
  photo_credit text NOT NULL DEFAULT '',
  images text[] NOT NULL DEFAULT '{}',
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX artist_profiles_published_idx ON public.artist_profiles (published, name);
GRANT SELECT ON public.artist_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.artist_profiles TO authenticated;
GRANT ALL ON public.artist_profiles TO service_role;
ALTER TABLE public.artist_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads published artists" ON public.artist_profiles FOR SELECT TO anon USING (published);
CREATE POLICY "Read published, own, or all as admin" ON public.artist_profiles FOR SELECT TO authenticated
  USING (published OR user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Artists create own profile, admins any" ON public.artist_profiles FOR INSERT TO authenticated
  WITH CHECK ((user_id = (select auth.uid()) AND (select public.has_role((select auth.uid()), 'artist'))) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Artists update own profile, admins any" ON public.artist_profiles FOR UPDATE TO authenticated
  USING ((user_id = (select auth.uid()) AND (select public.has_role((select auth.uid()), 'artist'))) OR (select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((user_id = (select auth.uid()) AND (select public.has_role((select auth.uid()), 'artist'))) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete artist profiles" ON public.artist_profiles FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Editable site content
CREATE TABLE public.site_content (
  key text PRIMARY KEY,
  grp text NOT NULL,
  label text NOT NULL,
  type text NOT NULL DEFAULT 'text',
  value text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_content_grp_idx ON public.site_content (grp, sort);
GRANT SELECT ON public.site_content TO anon;
GRANT SELECT, UPDATE ON public.site_content TO authenticated;
GRANT ALL ON public.site_content TO service_role;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads content" ON public.site_content FOR SELECT TO anon USING (true);
CREATE POLICY "Signed-in read content" ON public.site_content FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins edit content" ON public.site_content FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

-- News
CREATE TABLE public.news_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX news_posts_published_idx ON public.news_posts (published, published_at DESC);
GRANT SELECT ON public.news_posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.news_posts TO authenticated;
GRANT ALL ON public.news_posts TO service_role;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads published news" ON public.news_posts FOR SELECT TO anon USING (published);
CREATE POLICY "Read published news, admin all" ON public.news_posts FOR SELECT TO authenticated
  USING (published OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins create news" ON public.news_posts FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update news" ON public.news_posts FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete news" ON public.news_posts FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- Image uploads: bucket "media"; artists/<user id>/... for artists, site/... for admins
CREATE POLICY "Upload media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'media' AND (
    (select public.has_role((select auth.uid()), 'admin'))
    OR ((storage.foldername(name))[1] = 'artists' AND (storage.foldername(name))[2] = (select auth.uid())::text AND (select public.has_role((select auth.uid()), 'artist')))
  ));
CREATE POLICY "Delete media" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'media' AND (
    (select public.has_role((select auth.uid()), 'admin'))
    OR ((storage.foldername(name))[1] = 'artists' AND (storage.foldername(name))[2] = (select auth.uid())::text)
  ));
CREATE POLICY "List own media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'media' AND (
    (select public.has_role((select auth.uid()), 'admin'))
    OR ((storage.foldername(name))[1] = 'artists' AND (storage.foldername(name))[2] = (select auth.uid())::text)
  ));

-- First admin: the association's site owner
INSERT INTO public.user_roles (user_id, role) VALUES
  ('ba8dc213-99a6-424d-ba62-71b470851b62', 'admin'),
  ('ba8dc213-99a6-424d-ba62-71b470851b62', 'member');
INSERT INTO public.profiles (user_id, display_name, email) VALUES
  ('ba8dc213-99a6-424d-ba62-71b470851b62', 'Stephanie Drömer', 'stephanie.droemer@fh-potsdam.de');

INSERT INTO public.site_content (grp, key, label, type, value, sort) VALUES
($hw$home$hw$, $hw$home.hero_kicker$hw$, $hw$Startseite – kleine Zeile über der Überschrift$hw$, $hw$text$hw$, $hw$Kleinkunstfestival · Brandenburg an der Havel$hw$, 0),
($hw$home$hw$, $hw$home.hero_title$hw$, $hw$Startseite – große Überschrift$hw$, $hw$text$hw$, $hw$Wenn der Sommer leiser wird, fangen wir erst richtig an.$hw$, 1),
($hw$home$hw$, $hw$home.hero_text$hw$, $hw$Startseite – Einleitung$hw$, $hw$longtext$hw$, $hw$Ein Wochenende, an dem unsere Region nochmal aufdreht, bevor der Herbst kommt. Musik, Menschen, Begegnungen – mitten im Spätsommer, eintrittsfrei und ehrenamtlich organisiert.$hw$, 2),
($hw$home$hw$, $hw$home.hero_image$hw$, $hw$Startseite – großes Bild$hw$, $hw$image$hw$, $hw$$hw$, 3),
($hw$home$hw$, $hw$home.intro_title$hw$, $hw$Abschnitt „Das Festival“ – Überschrift$hw$, $hw$text$hw$, $hw$Kein Event. Ein fester Punkt im Jahr.$hw$, 4),
($hw$home$hw$, $hw$home.intro_text$hw$, $hw$Abschnitt „Das Festival“ – Text$hw$, $hw$longtext$hw$, $hw$Wenn die großen Festivals vorbei sind und der Sommer sich langsam verabschiedet, passiert bei uns etwas Besonderes: Dann wird es Zeit fürs Heimwerts Festival.

Viele kennen es längst. Viele kommen genau deshalb jedes Jahr wieder. Weil es sich nicht anfühlt wie ein Event – sondern wie ein fester Punkt im Jahr.$hw$, 5),
($hw$home$hw$, $hw$home.about_title$hw$, $hw$Abschnitt „Wer sind wir?“ – Überschrift$hw$, $hw$text$hw$, $hw$Wer sind wir?$hw$, 6),
($hw$home$hw$, $hw$home.about_text$hw$, $hw$Abschnitt „Wer sind wir?“ – Text$hw$, $hw$longtext$hw$, $hw$Seit 2012 schafft der gemeinnützige **Kleinkunst Brandenburg e.V.** eine offene Bühne für regionale Künstler\*innen, Musiker\*innen und kreative Initiativen. Mit Musik, Theater, Workshops, Ausstellungen und soziokulturellen Projekten verbinden wir Menschen generationsübergreifend und niedrigschwellig.

Unser Festival steht für Vielfalt, Teilhabe, Nachhaltigkeit und demokratische Werte – ehrenamtlich organisiert und für alle kostenfrei zugänglich. Wir beleben besondere Orte der Stadt und machen Kultur dort erlebbar, wo Begegnung entsteht.

Wir sind Mitglied bei **ImPuls Brandenburg e.V.** – dem Landesverband für Soziokultur, Popularmusik und Festivals.$hw$, 7),
($hw$home$hw$, $hw$home.what_title$hw$, $hw$Abschnitt „Was machen wir?“ – Überschrift$hw$, $hw$text$hw$, $hw$Was machen wir?$hw$, 8),
($hw$home$hw$, $hw$home.what_text$hw$, $hw$Abschnitt „Was machen wir?“ – Text$hw$, $hw$longtext$hw$, $hw$Wir vernetzen uns ganzjährig mit den Bürgern der Stadt, sozialen Einrichtungen und anderen Vereinen. Seit 2012 organisieren wir das jährlich stattfindende hEimWeRTs-Festival in der Stadt Brandenburg. Regionale Künstler, Schauspieler, Filmemacher und Akteure aller Genre können ihre Kunst während dieser 2tägigen Veranstaltung auf die Bühne bringen.

Besonders liegt uns am Herzen, dass wir das Festival weiterhin eintrittsfrei anbieten können, um allen Menschen die Teilhabe an Kunst und Kultur zu ermöglichen.$hw$, 9),
($hw$home$hw$, $hw$home.expect_title$hw$, $hw$Abschnitt „Was erwartet euch?“ – Überschrift$hw$, $hw$text$hw$, $hw$Was erwartet euch?$hw$, 10),
($hw$home$hw$, $hw$home.expect_text$hw$, $hw$Abschnitt „Was erwartet euch?“ – Text$hw$, $hw$longtext$hw$, $hw$Ein buntes und vielseitiges Programm: Musik, Lesungen, Schauspiel/Theater, Workshops, Kinder-Farblabor, Fahrradkino, Akrobatik, Zirkus/Artistik, Kabarett, kulturelle Bildung, Schnippel-Disco, Stille Disco, Schwarzlicht-Räume und Nachwuchs-Förderung.

Programmpunkte, die sich mit Nachhaltigkeit, Integration und Inklusion beschäftigen, sollen die Vielfalt unserer gesellschaftlichen Aufgaben abbilden.$hw$, 11),
($hw$home$hw$, $hw$home.expect_tags$hw$, $hw$Programm-Stichworte (mit Komma getrennt)$hw$, $hw$text$hw$, $hw$Musik, Theater, Lesungen, Workshops, Zirkus, Kabarett, Fahrradkino, Stille Disco, Kinder-Farblabor$hw$, 12),
($hw$home$hw$, $hw$home.engage_title$hw$, $hw$Abschnitt „Mitmachen“ – Überschrift$hw$, $hw$text$hw$, $hw$Du willst dich engagieren?$hw$, 13),
($hw$home$hw$, $hw$home.engage_text$hw$, $hw$Abschnitt „Mitmachen“ – Text$hw$, $hw$longtext$hw$, $hw$Du hast Zeit und Lust, dich in die Organisation des Festivals einzubringen? Du bist neu in der Stadt und suchst Anschluss zu Gleichgesinnten? Dann sei herzlich willkommen!

Wir sind eine offene Gruppe aus Vereinsmitgliedern und Nicht-Mitgliedern, aus Zugezogenen, Rückkehrern und schon immer Hiergebliebenen.$hw$, 14),
($hw$home$hw$, $hw$home.english_text$hw$, $hw$Kurztext auf Englisch$hw$, $hw$longtext$hw$, $hw$**Our Festival** – We are a festival with a colorful program of music, artistry/circus, cabaret, theatre, readings and workshops. Admission is free for all visitors.$hw$, 15),
($hw$mitmachen$hw$, $hw$mitmachen.title$hw$, $hw$Mitmachen – Überschrift$hw$, $hw$text$hw$, $hw$Dabei sein$hw$, 16),
($hw$mitmachen$hw$, $hw$mitmachen.intro$hw$, $hw$Mitmachen – Einleitung$hw$, $hw$longtext$hw$, $hw$Das hEimWeRTs-Festival lebt von Menschen, die mitmachen – auf der Bühne, hinter der Bar und im Orga-Team.$hw$, 17),
($hw$mitmachen$hw$, $hw$mitmachen.akteur_text$hw$, $hw$Als Akteur – Text$hw$, $hw$longtext$hw$, $hw$Liebe Musiker:innen, Künstler:innen und Akteure,

für das hEimWeRTs-Festival 2026 nehmen wir aktuell keine Bewerbungen mehr an.

Inhaltlich möchten wir vorrangig lokale Musiker und Künstler fördern. Ergänzt wird das Festivalprogramm durch auswärtige Akteure, zumeist aus dem direkten Umland oder auch mit Bezügen zur Stadt Brandenburg. Nachwuchsmusiker möchten wir besonders unterstützen.

Fragen zur Anmeldung: [anmeldung@heimwerts-festival.de](mailto:anmeldung@heimwerts-festival.de)$hw$, 18),
($hw$mitmachen$hw$, $hw$mitmachen.helfer_text$hw$, $hw$Als Helfer – Text$hw$, $hw$longtext$hw$, $hw$Wenn ihr uns während des hEimWeRTs-Festivals unterstützen möchtet, meldet euch gern per E-Mail über [helfer@heimwerts-festival.de](mailto:helfer@heimwerts-festival.de).

In den folgenden Bereichen können wir eure Hilfe gebrauchen: Auf- und Abbau, Standbetreuung, Moderation, Deko, Bardienst, Materialtransport. Auch Leihgaben von Technik und Mobiliar nehmen wir dankend an.$hw$, 19),
($hw$mitmachen$hw$, $hw$mitmachen.orga_text$hw$, $hw$Im Orga-Team – Text$hw$, $hw$longtext$hw$, $hw$Wenn du Lust hast, dich in der Festival-Organisation einzubringen, eigene Ideen mit einfließen zu lassen oder dich um einzelne Bereiche zu kümmern, dann melde dich gern über [heimwerts@heimwerts-festival.de](mailto:heimwerts@heimwerts-festival.de)!

Wir treffen uns ganzjährig alle zwei Wochen, um das Festival vorzubereiten.$hw$, 20),
($hw$entdecken$hw$, $hw$entdecken.title$hw$, $hw$Entdecken – Überschrift$hw$, $hw$text$hw$, $hw$Interviews & mehr$hw$, 21),
($hw$entdecken$hw$, $hw$entdecken.body$hw$, $hw$Entdecken – Inhalt$hw$, $hw$longtext$hw$, $hw$Foto: Antonia Wünschmann

## Die Meetingpoint-Reportage: „Es geht hEimWeRTs!“ von Antonia Wünschmann

Mit großer Freude und Tränen in den Augen haben wir die Meetingpoint-Reportage von Antonia Wünschmann gelesen. Sie besuchte unser hEimWeRTs-Festival im September 2024 und hielt ihre Eindrücke [hier](https://www.meetingpoint-brandenburg.de/neuigkeiten/artikel/174206-die-meetingpoint-reportage-es-geht-heimwerts) fest.

Herzlichen Dank dafür! Wir freuen uns, wenn unser Festival-Konzept gut ankommt und für jeden etwas dabei ist.

Foto: Steffen Drobusch

## Radio PAX befragte die Festival-Besucher im Jahr 2024: „Ist Brandenburg eine schöne Stadt? Wo sollte Brandenburg schöner werden?“

Die vielfältigen Antworten präsentierten die Radiomacher in ihrer September-Sendung bei Radio PAX.

In ihrem Podcast könnt ihr diese Folge nachhören, zum Beispiel direkt auf ihrer [Webseite](https://creators.spotify.com/pod/show/radio-pax-brb/episodes/Brgerbefragung-auf-dem-Heimwerts-Festival-2024-e2oigbr) oder zum Beispiel bei [Spotify](https://open.spotify.com/episode/6i6hSCkuSd09F7ViDsj31B).

Schön, dass ihr euch wieder an unserem hEimWeRTs-Kleinkunstfestival mit so einer interessanten Idee beteiligt habt, liebes Team von Radio PAX.

Durchgeführt wurde die Befragung übrigens von Nora Schlecht.

Unbedingt anhören!

Foto: Alla Basai

## Radio PAX Interview: 7 Fragen zum Thema ZEIT

Eure Antworten bringen uns zum Schmunzeln, Staunen, Lachen und regen zum Nachdenken an. Ihr habt euch während des hEimWeRTs-Festivals 2023 in die Slawendorf-Hütte zu Nora Schlecht begeben und euch 7 Fragen zum Thema ZEIT gestellt. Dieses Interview fand im Rahmen der Brandenburger Themenwoche ZEIT statt. Das Radio PAX-Team ließ es sich nicht nehmen, eure interessanten Antworten zu diesem wundervollen Mitschnitt zusammenzuschneiden und uns zur Verfügung zu stellen. Wir sagen herzlichen Dank und empfehlen: Unbedingt anhören!

[/wp-content/uploads/2023-09-radio-pax-heimwerts-zeit-fragen-und-antworten-192-pc.mp3](https://heimwerts-festival.de/wp-content/uploads/2023-09-radio-pax-heimwerts-zeit-fragen-und-antworten-192-pc.mp3)

Tonrechte: Radio PAX

Mehr Infos zu [Radio PAX](http://radio-pax.de/)

Foto: Kleinkunst Brandenburg e.V.

## Das etwas andere Radio-Interview: Zu Gast bei Radio PAX

Was machen 4 unerfahrene Radiomenschen im Wohnzimmer von Nora Schlecht? Sie versuchen, das Mikrofon nicht zu nah an sich heran zu lassen und gleichzeitig halbwegs souverän für das hEimWeRTs-Festival 2023 die Trommeln zu wirbeln (oder wie man sagt). Zu hören war das Interview in der August-Sendung von Radio PAX. Worauf können sich die Besucher dieses Jahr freuen? Was macht das hEimWeRTs-Festival für uns so besonders? Melli, Gerd, Konstantin und Bine beleuchteten diese und weitere Fragen. Unser jüngstes Vereinsmitglied verriet außerdem, um welche Brandenburger Institutionen man seiner Meinung nach als Zugezogener nicht drum herum kommt.

Wir danken Radio PAX für diesen Mitschnitt.

[/wp-content/uploads/2023-08-heimwerts-a-capella.mp3](https://heimwerts-festival.de/wp-content/uploads/2023-08-heimwerts-a-capella.mp3)

14:50

Tonrechte: Radio PAX

Mehr Infos zu [Radio PAX](http://radio-pax.de/)

10 Jahre hEimWeRTs – Interviews zum Festival

Wie entstand das Kleinkunstfestival in Brandenburg an der Havel? Die Vereinsmitglieder und Freunde des Vereins erzählen von den Anfängen, Herausforderungen und schönsten Erinnerungen aus 10 Jahren Heimwerts.

Kamera und Schnitt: [Robert Weißbach](https://www.youtube.com/redirect?event=video_description&redir_token=QUFFLUhqbG9GRy0tZEtVYmc2SGJfQlV4aFJxanlGeUhHZ3xBQ3Jtc0tteFdIZWNmNng5SGhWOG5pYUNsYmpuTUptemhyN0R1dlBnWWs4X3NTRUprdTJoQzRIa3c3MmNPNmN4TU5qaXQyZVM0c29DWjQ4QkFxcGZyZVFIN3Z6RGNtQWFLQzJYclY3SlI1cG1pVF9tT3dSM1NnVQ&q=https%3A%2F%2Fwww.instagram.com%2Frw_media_design%2F&v=so7v1WHFoTw)

## Video hEimWeRTs

## \#kulturschnuppe

Hier ist das Abschluss-Filmchen zum 9. hEimWeRTs Kleinkunstfestival in Brandenburg vom 4.-5. September 2021.

Kamera & Schnitt: Robert Weißbach von rw media design. Vielen Dank!!

## Radio PAX Mitschnitte der gesammelten Geschichten hEimWeRTs-Kleinkunstfestival 2021

Radio Pax hat während des hEimWeRTs Festivals im Slawendorf mit den Besuchern eine Geschichte gesponnen, die gibt es hier zum nachhören:

[/wp-content/uploads/5-geschichten-1-schmetterlinge-das-linke-bein.mp3](https://heimwerts-festival.de/wp-content/uploads/5-geschichten-1-schmetterlinge-das-linke-bein.mp3)

05:06

[/wp-content/uploads/5-geschichten-2-schlechtigkeit-die-pferde.mp3](https://heimwerts-festival.de/wp-content/uploads/5-geschichten-2-schlechtigkeit-die-pferde.mp3)

[/wp-content/uploads/5-geschichten-3-das-schluesselloch.mp3](https://heimwerts-festival.de/wp-content/uploads/5-geschichten-3-das-schluesselloch.mp3)

03:02

## Mitschnitt hEimWeRTs-Kleinkunstfestival 2019

Durch einen akustischen [Rückblick](https://soundcloud.com/bine-eszeha/ruckblick-heimwerts-kleinkunstfestival-2019) des hEimWeRTs-Kleinlunstfestivals 2019 führen euch unsere Vereinsmitglieder Anja und Dirk. Ihr hört Beiträge von Levin Strehlow, Günther Stolarz, MaTara mit ihrer Schwester Mareike, Christopher Schuh, Blendend, Yazzkimo, Mystery Art Orchestra und Moritz Ecker.

Auf weitere Programmpunkte der Spielorte Slawendorf, Bürgerhaus Altstadt, Interkulturelles Zentrum und Industriemuseum gehen die beiden mit einem glücklich-wohligem Gefühl im Bauch ein und geben zudem Ausblicke auf das nächste Jahr. Mit freundlicher Unterstützung von Radio PAX! Wir sagen herzlichen Dank für die tolle Unterstützung!

## Making of – Mann auf Stelzen

Seit Freitagmorgen den 28.09.2018 ist die Stadt Brandenburg um ein neun Meter großes Kunststück reicher. Aus der Altstadt über die Jahrtausendbrücke kommend, werden sich die Brandenburger wundern was hier über Nacht entstanden ist. In der Hauptstraße schmückt ein Graffiti die Hauswand. Inspiriert von internationalen Metropolen setzte die Brandenburger Künstlercrew hEimWeRTs eine Idee, frei nach dem Gedanken: Schöner unsere Städte und Gemeinden um.

Auf dem Motiv ist ein Wanderer auf Stelzen zu sehen. Auf grazile Art reicht er eine Sonnenblume. Warum? Egal wie kompliziert es scheint – versuch es, beweg Dich! und zeig und was #bewegtdich.

Macht Kunst Stadt Vernunft

[Making of – Mann auf Stelzen](https://vimeo.com/292375239) from [Kleinkunst Brandenburg e.V.](https://vimeo.com/user89991276) on [Vimeo](https://vimeo.com/).

## \#buntevögel

entstanden im August 2021 auf dem Packhof. Wir haben einen schönen Nachmittag verbracht.

Schaut euch das Video dazu an!

## \#platznehmen

Im Sommer 2019 haben wir ein interaktives Picknick auf dem Packhof in Brandenburg an der Havel erlebt, wo wir gemeinsam einen schönen Tag verbrachten, uns kreativ auslebten, tanzten und lachten. Hieraus ist dieses schöne, bunte Video entstanden. Wir sagen herzlichen Dank!

Gemeinsam #platznehmen hier in Brandenburg an der Havel Kultur erleben, sich vernetzen und die Stadt beleben und die Menschen bewegen. Es ist möglich.

## Interview mit Radio Potsdam

Anja und Sabine waren bei Radio Potsdam zu Gast und haben darüber gesprochen, worauf die Menschen sich beim 9. hEimWeRTs-Festival 2021 freuen können und wie es für den Verein war, in diesen Zeiten ein Festival zu planen.

[/wp-content/uploads/210901-talk-nach-9-kleinkunstfestival.mp3](https://heimwerts-festival.de/wp-content/uploads/210901-talk-nach-9-kleinkunstfestival.mp3)

## Interviews mit Radio PAX

Sophie und Anja waren bei Radio PAX zu Gast, um darüber zu sprechen, worauf sich die Besucher beim 9. hEimWeRTs-Festival **2021** freuen können.

[/wp-content/uploads/2021-08-16-ankuendigung-zum-heimwerts-festival-2021-mit-anja-und-sophie.mp3](https://heimwerts-festival.de/wp-content/uploads/2021-08-16-ankuendigung-zum-heimwerts-festival-2021-mit-anja-und-sophie.mp3)

Wir erklommen den Marienberg am **16\. September 20** **19** erneut, um mit Christian von **Radio PAX** auf der Friedenswarte ein interessantes Interview zu führen. Wir sagen herzlichen Dank für die Einladung und dass wir die Mitschnitte auf unsere Webseite veröffentlichen dürfen! Anja und Sabine verraten, was sich hinter dem hEimWeRTs-Konzept verbirgt und picken sich einige Programmpunkte heraus, die es in diesem Jahr geben wird.

[/wp-content/uploads/interview-sabine-anja-zum-kkf-160919.mp3](https://heimwerts-festival.de/wp-content/uploads/interview-sabine-anja-zum-kkf-160919.mp3)

Interview mit **Radio PAX** vom **19\. August 2019** auf der Friedenswarte in Brandenburg an der Havel. Wir sprachen über das Picknick auf dem Packhofgelände, unser diesjähriges Motto #platznehmen und darüber, was die hEimWeRTs-Festivalbesucher beim 7. Kleinkunstfestival im Oktober erwarten wird.

[/wp-content/uploads/interview-bei-radio-pax-zum-kkf-christian-anja-sabine-2019-08-19.mp3](https://heimwerts-festival.de/wp-content/uploads/interview-bei-radio-pax-zum-kkf-christian-anja-sabine-2019-08-19.mp3)

Interview mit **Radio PAX** von **2018** mit den Machern des hEimWeRTs-Festivals in Brandenburg an der Havel. Von den Anfängen des Festivals bis zur heutigen kulturellen Situation in der Stadt Brandenburg.

[Anhören auf SOUNDCLOUD](https://soundcloud.com/user-743882003/interview-auf-radio-pax-uber-kunst-und-kultur-am-19-09-2018)

## Interview MAZ

Im Interview mit der MAZ erzählen die Macher des hEimWeRTs-Kleinkunstfestivals was die Besucher 2019 erwartet und welche Motivation sie antreibt, sich mit viel ehrenamtlichem Engagement diesem Projekt zu widmen.

[Kleinkunstfestival: 30 Akteure präsentieren Kunst und Kultur an vier Orten](https://www.maz-online.de/Lokales/Brandenburg-Havel/Kleinkunstfestival-30-Akteure-praesentieren-Kunst-und-Kultur-an-vier-Orten?fbclid=IwAR0UTdh-Isb-G4TzpQmOJ3GjoEQrkC6znQ7abGjSNhfLuwt8xSjsukReQls)

## Instagram

Bewegt euch mit uns auf unserem Instagram Account auf eine Reise durch unsere Heimat. Erfahrt, was uns antreibt, was wir gerade so treiben oder wo wir uns befinden. Was macht uns happy, wobei benötigen wir eure Unterstützung und wie laufen die Vorbereitungen – all das könnt ihr hier erfahren. Auch wollen wir uns mit euch an dieser Stelle aktiv austauschen.

[hEimWeRTs](https://www.instagram.com/heimwerts_kleinkunstfestival/)

## Facebook

Schaut mal auf unsere Facebook-Seite und seht dort alle aktuellen Programmänderungen und was uns sonst so umtreibt.

[Facebook](https://www.facebook.com/KleinkunstBrandenburg/)$hw$, 22),
($hw$kontakt$hw$, $hw$kontakt.title$hw$, $hw$Kontakt – Überschrift$hw$, $hw$text$hw$, $hw$Kontakt$hw$, 23),
($hw$kontakt$hw$, $hw$kontakt.body$hw$, $hw$Kontakt – Inhalt$hw$, $hw$longtext$hw$, $hw$Kleinkunst Brandenburg e.V.

c/o Sophie Degner

Neuendorfer Straße 3b

14770 Brandenburg an der Havel

Sophie Degner – Vorsitzende

Direkter Kontakt zum Verein:

E-Mail: [heimwerts@heimwerts-festival.de](mailto:heimwerts@heimwerts-festival.de)

Wenn du Künstler bist und Fragen zur Festival-Anmeldung oder deinem Auftritt hast:

Anmeldungen: [anmeldung@heimwerts-festival.de](mailto:anmeldung@heimwerts-festival.de)$hw$, 24),
($hw$impressum$hw$, $hw$impressum.title$hw$, $hw$Impressum – Überschrift$hw$, $hw$text$hw$, $hw$Impressum & Datenschutz$hw$, 25),
($hw$impressum$hw$, $hw$impressum.body$hw$, $hw$Impressum – Inhalt$hw$, $hw$longtext$hw$, $hw$## IMPRESSUM

**Angaben gemäß § 5 TMG und**

**verantwortlich für den Inhalt nach § 55 Abs. 2 RStV:**

Kleinkunst Brandenburg e.V.

Neuendorfer Straße 3b

14770 Brandenburg an der Havel

**Kontakt:** Sophie Degner – Vorsitzende

Tel.: 0162 7724992

E-Mail: [heimwerts@heimwerts-festival.de](mailto:heimwerts@heimwerts-festival.de)

Festival-Anmeldungen: [anmeldung@heimwerts-festival.de](mailto:anmeldung@heimwerts-festival.de)

#### Haftung für Inhalte

Die Inhalte unserer Seiten wurden mit größter Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte können wir jedoch keine Gewähr übernehmen. Als Dienstanbieter sind wir gemäß § 7 Abs.1 TMG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 TMG sind wir als Dienstanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen. Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.

#### Haftung für Links

Unser Angebot enthält Links zu externen Webseiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich. Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße überprüft. Rechtswidrige Inhalte waren zum Zeitpunkt der Verlinkung nicht erkennbar. Eine permanente inhaltliche Kontrolle der verlinkten Seiten ist jedoch ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Links umgehend entfernen.

#### Urheberrecht

Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers. Downloads und Kopien dieser Seite sind nur für den privaten, nicht kommerziellen Gebrauch gestattet. Soweit die Inhalte auf dieser Seite nicht vom Betreiber erstellt wurden, werden die Urheberrechte Dritter beachtet. Insbesondere werden Inhalte Dritter als solche gekennzeichnet. Sollten Sie trotzdem auf eine Urheberrechtsverletzung aufmerksam werden, bitten wir um einen entsprechenden Hinweis. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Inhalte umgehend entfernen.

Quelle: _Impressumgenerator, [http://www.e-recht24.de](http://www.e-recht24.de/)_

## DATENSCHUTZ

## 1\. Datenschutz auf einen Blick

### Allgemeine Hinweise

Die folgenden Hinweise geben einen einfachen Überblick darüber, was mit Ihren personenbezogenen Daten passiert, wenn Sie unsere Website besuchen. Personenbezogene Daten sind alle Daten, mit denen Sie persönlich identifiziert werden können. Ausführliche Informationen zum Thema Datenschutz entnehmen Sie unserer unter diesem Text aufgeführten Datenschutzerklärung.

### Datenerfassung auf unserer Website

**Wer ist verantwortlich für die Datenerfassung auf dieser Website?**

Die Datenverarbeitung auf dieser Website erfolgt durch den Websitebetreiber. Dessen Kontaktdaten können Sie dem Impressum dieser Website entnehmen.

**Wie erfassen wir Ihre Daten?**

Ihre Daten werden zum einen dadurch erhoben, dass Sie uns diese mitteilen. Hierbei kann es sich z.B. um Daten handeln, die Sie in ein Kontaktformular eingeben.

Andere Daten werden automatisch beim Besuch der Website durch unsere IT-Systeme erfasst. Das sind vor allem technische Daten (z.B. Internetbrowser, Betriebssystem oder Uhrzeit des Seitenaufrufs). Die Erfassung dieser Daten erfolgt automatisch, sobald Sie unsere Website betreten.

**Wofür nutzen wir Ihre Daten?**

Ein Teil der Daten wird erhoben, um eine fehlerfreie Bereitstellung der Website zu gewährleisten. Andere Daten können zur Analyse Ihres Nutzerverhaltens verwendet werden.

**Welche Rechte haben Sie bezüglich Ihrer Daten?**

Sie haben jederzeit das Recht unentgeltlich Auskunft über Herkunft, Empfänger und Zweck Ihrer gespeicherten personenbezogenen Daten zu erhalten. Sie haben außerdem ein Recht, die Berichtigung, Sperrung oder Löschung dieser Daten zu verlangen. Hierzu sowie zu weiteren Fragen zum Thema Datenschutz können Sie sich jederzeit unter der im Impressum angegebenen Adresse an uns wenden. Des Weiteren steht Ihnen ein Beschwerderecht bei der zuständigen Aufsichtsbehörde zu.

Außerdem haben Sie das Recht, unter bestimmten Umständen die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen. Details hierzu entnehmen Sie der Datenschutzerklärung unter „Recht auf Einschränkung der Verarbeitung“.

### Analyse-Tools und Tools von Drittanbietern

Beim Besuch unserer Website kann Ihr Surf-Verhalten statistisch ausgewertet werden. Das geschieht vor allem mit Cookies und mit sogenannten Analyseprogrammen. Die Analyse Ihres Surf-Verhaltens erfolgt in der Regel anonym; das Surf-Verhalten kann nicht zu Ihnen zurückverfolgt werden. Sie können dieser Analyse widersprechen oder sie durch die Nichtbenutzung bestimmter Tools verhindern. Detaillierte Informationen dazu finden Sie in der folgenden Datenschutzerklärung.

Sie können dieser Analyse widersprechen. Über die Widerspruchsmöglichkeiten werden wir Sie in dieser Datenschutzerklärung informieren.

## 2\. Allgemeine Hinweise und Pflichtinformationen

### Datenschutz

Die Betreiber dieser Seiten nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend der gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.

Wenn Sie diese Website benutzen, werden verschiedene personenbezogene Daten erhoben. Personenbezogene Daten sind Daten, mit denen Sie persönlich identifiziert werden können. Die vorliegende Datenschutzerklärung erläutert, welche Daten wir erheben und wofür wir sie nutzen. Sie erläutert auch, wie und zu welchem Zweck das geschieht.

Wir weisen darauf hin, dass die Datenübertragung im Internet (z.B. bei der Kommunikation per E-Mail) Sicherheitslücken aufweisen kann. Ein lückenloser Schutz der Daten vor dem Zugriff durch Dritte ist nicht möglich.

### Hinweis zur verantwortlichen Stelle

Die verantwortliche Stelle für die Datenverarbeitung auf dieser Website ist:

Kleinkunst Brandenburg e.V.

Schillerstra´ße 5

14776 Brandenburg an der Havel

Tel.: 0177 3068510

E-Mail: [heimwerts@heimwerts-festival.de](mailto:heimwerts@heimwerts-festival.de)

Verantwortliche Stelle ist die natürliche oder juristische Person, die allein oder gemeinsam mit anderen über die Zwecke und Mittel der Verarbeitung von personenbezogenen Daten (z.B. Namen, E-Mail-Adressen o. Ä.) entscheidet.

### Widerruf Ihrer Einwilligung zur Datenverarbeitung

Viele Datenverarbeitungsvorgänge sind nur mit Ihrer ausdrücklichen Einwilligung möglich. Sie können eine bereits erteilte Einwilligung jederzeit widerrufen. Dazu reicht eine formlose Mitteilung per E-Mail an uns. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Datenverarbeitung bleibt vom Widerruf unberührt.

### Widerspruchsrecht gegen die Datenerhebung in besonderen Fällen sowie gegen Direktwerbung (Art. 21 DSGVO)

**Wenn die Datenverarbeitung auf Grundlage von Art. 6 Abs. 1 lit. e oder f DSGVO erfolgt, haben Sie jederzeit das Recht, aus Gründen, die sich aus Ihrer besonderen Situation ergeben, gegen die Verarbeitung Ihrer personenbezogenen Daten Widerspruch einzulegen; dies gilt auch für ein auf diese Bestimmungen gestütztes Profiling. Die jeweilige Rechtsgrundlage, auf denen eine Verarbeitung beruht, entnehmen Sie dieser Datenschutzerklärung. Wenn Sie Widerspruch einlegen, werden wir Ihre betroffenen personenbezogenen Daten nicht mehr verarbeiten, es sei denn, wir können zwingende schutzwürdige Gründe für die Verarbeitung nachweisen, die Ihre Interessen, Rechte und Freiheiten überwiegen oder die Verarbeitung dient der Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen (Widerspruch nach Art. 21 Abs. 1 DSGVO).**

**Werden Ihre personenbezogenen Daten verarbeitet, um Direktwerbung zu betreiben, so haben Sie das Recht, jederzeit Widerspruch gegen die Verarbeitung Sie betreffender personenbezogener Daten zum Zwecke derartiger Werbung einzulegen; dies gilt auch für das Profiling, soweit es mit solcher Direktwerbung in Verbindung steht. Wenn Sie widersprechen, werden Ihre personenbezogenen Daten anschließend nicht mehr zum Zwecke der Direktwerbung verwendet (Widerspruch nach Art. 21 Abs. 2 DSGVO).**

### Beschwerderecht bei der zuständigen Aufsichtsbehörde

Im Falle von Verstößen gegen die DSGVO steht den Betroffenen ein Beschwerderecht bei einer Aufsichtsbehörde, insbesondere in dem Mitgliedstaat ihres gewöhnlichen Aufenthalts, ihres Arbeitsplatzes oder des Orts des mutmaßlichen Verstoßes zu. Das Beschwerderecht besteht unbeschadet anderweitiger verwaltungsrechtlicher oder gerichtlicher Rechtsbehelfe.

### Recht auf Datenübertragbarkeit

Sie haben das Recht, Daten, die wir auf Grundlage Ihrer Einwilligung oder in Erfüllung eines Vertrags automatisiert verarbeiten, an sich oder an einen Dritten in einem gängigen, maschinenlesbaren Format aushändigen zu lassen. Sofern Sie die direkte Übertragung der Daten an einen anderen Verantwortlichen verlangen, erfolgt dies nur, soweit es technisch machbar ist.

### SSL- bzw. TLS-Verschlüsselung

Diese Seite nutzt aus Sicherheitsgründen und zum Schutz der Übertragung vertraulicher Inhalte, wie zum Beispiel Bestellungen oder Anfragen, die Sie an uns als Seitenbetreiber senden, eine SSL-bzw. TLS- Verschlüsselung. Eine verschlüsselte Verbindung erkennen Sie daran, dass die Adresszeile des Browsers von “http://” auf “https://” wechselt und an dem Schloss-Symbol in Ihrer Browserzeile.

Wenn die SSL- bzw. TLS-Verschlüsselung aktiviert ist, können die Daten, die Sie an uns übermitteln, nicht von Dritten mitgelesen werden.

### Auskunft, Sperrung, Löschung und Berichtigung

Sie haben im Rahmen der geltenden gesetzlichen Bestimmungen jederzeit das Recht auf unentgeltliche Auskunft über Ihre gespeicherten personenbezogenen Daten, deren Herkunft und Empfänger und den Zweck der Datenverarbeitung und ggf. ein Recht auf Berichtigung, Sperrung oder Löschung dieser Daten. Hierzu sowie zu weiteren Fragen zum Thema personenbezogene Daten können Sie sich jederzeit unter der im Impressum angegebenen Adresse an uns wenden.

### Recht auf Einschränkung der Verarbeitung

Sie haben das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen. Hierzu können Sie sich jederzeit unter der im Impressum angegebenen Adresse an uns wenden. Das Recht auf Einschränkung der Verarbeitung besteht in folgenden Fällen:

- Wenn Sie die Richtigkeit Ihrer bei uns gespeicherten personenbezogenen Daten bestreiten, benötigen wir in der Regel Zeit, um dies zu überprüfen. Für die Dauer der Prüfung haben Sie das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.
- Wenn die Verarbeitung Ihrer personenbezogenen Daten unrechtmäßig geschah / geschieht, können Sie statt der Löschung die Einschränkung der Datenverarbeitung verlangen.
- Wenn wir Ihre personenbezogenen Daten nicht mehr benötigen, Sie sie jedoch zur Ausübung, Verteidigung oder Geltendmachung von Rechtsansprüchen benötigen, haben Sie das Recht, statt der Löschung die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.
- Wenn Sie einen Widerspruch nach Art. 21 Abs. 1 DSGVO eingelegt haben, muss eine Abwägung zwischen Ihren und unseren Interessen vorgenommen werden. Solange noch nicht feststeht, wessen Interessen überwiegen, haben Sie das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.

Wenn Sie die Verarbeitung Ihrer personenbezogenen Daten eingeschränkt haben, dürfen diese Daten – von ihrer Speicherung abgesehen – nur mit Ihrer Einwilligung oder zur Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen oder zum Schutz der Rechte einer anderen natürlichen oder juristischen Person oder aus Gründen eines wichtigen öffentlichen Interesses der Europäischen Union oder eines Mitgliedstaats verarbeitet werden.

## 3\. Datenerfassung auf unserer Website

### Cookies

Unsere Internetseiten verwenden keine Cookies.

### Server-Log-Dateien

Der Provider der Seiten erhebt und speichert automatisch Informationen in so genannten Server-Log-Dateien, die Ihr Browser automatisch an uns übermittelt. Dies sind:

- Browsertyp und Browserversion
- verwendetes Betriebssystem
- Referrer URL
- Hostname des zugreifenden Rechners
- Uhrzeit der Serveranfrage
- IP-Adresse

Eine Zusammenführung dieser Daten mit anderen Datenquellen wird nicht vorgenommen.

Die Erfassung dieser Daten erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Der Websitebetreiber hat ein berechtigtes Interesse an der technisch fehlerfreien Darstellung und der Optimierung seiner Website – hierzu müssen die Server-Log-Files erfasst werden.

### Kontaktformular

Wenn Sie uns per Kontaktformular Anfragen zukommen lassen, werden Ihre Angaben aus dem Anfrageformular inklusive der von Ihnen dort angegebenen Kontaktdaten zwecks Bearbeitung der Anfrage und für den Fall von Anschlussfragen bei uns gespeichert. Diese Daten geben wir nicht ohne Ihre Einwilligung weiter.

Die Verarbeitung der in das Kontaktformular eingegebenen Daten erfolgt somit ausschließlich auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sie können diese Einwilligung jederzeit widerrufen. Dazu reicht eine formlose Mitteilung per E-Mail an uns. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Datenverarbeitungsvorgänge bleibt vom Widerruf unberührt.

Die von Ihnen im Kontaktformular eingegebenen Daten verbleiben bei uns, bis Sie uns zur Löschung auffordern, Ihre Einwilligung zur Speicherung widerrufen oder der Zweck für die Datenspeicherung entfällt (z.B. nach abgeschlossener Bearbeitung Ihrer Anfrage). Zwingende gesetzliche Bestimmungen – insbesondere Aufbewahrungsfristen – bleiben unberührt.

### Anfrage per E-Mail, Telefon oder Telefax

Wenn Sie uns per E-Mail, Telefon oder Telefax kontaktieren, wird Ihre Anfrage inklusive aller daraus hervorgehenden personenbezogenen Daten (Name, Anfrage) zum Zwecke der Bearbeitung Ihres Anliegens bei uns gespeichert und verarbeitet. Diese Daten geben wir nicht ohne Ihre Einwilligung weiter.

Die Verarbeitung dieser Daten erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO, sofern Ihre Anfrage mit der Erfüllung eines Vertrags zusammenhängt oder zur Durchführung vorvertraglicher Maßnahmen erforderlich ist. In allen übrigen Fällen beruht die Verarbeitung auf Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) und / oder auf unseren berechtigten Interessen (Art. 6 Abs. 1 lit. f DSGVO), da wir ein berechtigtes Interesse an der effektiven Bearbeitung der an uns gerichteten Anfragen haben.

Die von Ihnen an uns per Kontaktanfragen übersandten Daten verbleiben bei uns, bis Sie uns zur Löschung auffordern, Ihre Einwilligung zur Speicherung widerrufen oder der Zweck für die Datenspeicherung entfällt (z. B. nach abgeschlossener Bearbeitung Ihres Anliegens). Zwingende gesetzliche Bestimmungen – insbesondere gesetzliche Aufbewahrungsfristen – bleiben unberührt.

Quelle: [eRecht24](https://www.e-recht24.de/)$hw$, 26),
($hw$allgemein$hw$, $hw$footer.tagline$hw$, $hw$Fußzeile – Leitsatz$hw$, $hw$text$hw$, $hw$Durch Kunst und Kultur entsteht ein besseres Zusammenleben.$hw$, 27),
($hw$allgemein$hw$, $hw$social.instagram$hw$, $hw$Instagram-Link$hw$, $hw$text$hw$, $hw$https://www.instagram.com/heimwerts_kleinkunstfestival/$hw$, 28),
($hw$allgemein$hw$, $hw$social.facebook$hw$, $hw$Facebook-Link$hw$, $hw$text$hw$, $hw$https://www.facebook.com/KleinkunstBrandenburg/$hw$, 29),
($hw$allgemein$hw$, $hw$social.youtube$hw$, $hw$YouTube-Link$hw$, $hw$text$hw$, $hw$https://www.youtube.com/watch?v=P0IJMWWsD28$hw$, 30);

INSERT INTO public.news_posts (title, body, published, published_at) VALUES
($hw$PLOPP Ideenwerkstatt – Netzwerkabend für Macher & Träumer$hw$, $hw$Für Kreativschaffende mit Visionen, unfertigen Gedanken, verrückten Ideen – oder einer noch leeren Schublade.

Du bist Künstler\*in, kreativ unterwegs oder hast eine Idee, die schon viel zu lange in deiner Schublade schlummert? Dann bist du bei uns genau richtig!

Mit unserem jährlichen hEiMWeRTs-Festival möchten wir vielfältige Kunst und kreative Ideen aus Brandenburg an der Havel und Umgebung auf die Bühne bringen. Dafür suchen wir Menschen wie dich! Ganz egal, ob du Musik machst, Theater spielst, schreibst, jonglierst, zauberst, fotografierst, malst, tanzt, performst, Geschichten erzählst oder eine ganz andere Form von Kleinkunst mitbringst: Wir möchten dich kennenlernen!

Wir laden dich ein zu einem kreativen Begegnungsabend am **28.1. in den Energiehöfen in der Steinstraße 66/67**.

Ein Abend, an dem aus Ideen Möglichkeiten werden, aus Begegnungen Kooperationen entstehen und aus ersten Gedanken vielleicht schon die nächsten kleinen oder großen Kunstprojekte wachsen. **Du hast eine Idee, weißt aber nicht, wie du sie umsetzt?** Bring sie mit und finde Mitstreiter\*innen, die sie gemeinsam mit dir verwirklichen.

**Du steckst in einem Projekt fest?**

Hol dir im Austausch neue Impulse und frische Energie.

**Du hast noch keine konkrete Idee, aber Lust auf Kunst und Kontakte?**

Komm vorbei und lass dich inspirieren!

Bei entspannter Musik und Getränken wollen wir gemeinsam spinnen, ausprobieren und Projekte entwickeln. Das Beste daran: Deine Ergebnisse verschwinden nicht in der Schublade, sondern werden auf unserem nächsten hEiMWeRTs-Festival für alle erlebbar.

Bring deine Idee mit, deine Kunst – oder einfach dich selbst. Lasst uns gemeinsam Kunst möglich machen!

**Ort: Energiehöfe, Steinstraße 66/67, Brandenburg an der Havel**

**Start: 16:30 Uhr** (Dauer: ca. 3–4 Stunden)

Für wen: Künstler\*innen, Kreativ- und Kulturschaffende, Ideengeber\*innen und alle mit Lust auf gemeinsames Gestalten

Komm einfach vorbei! Eine Anmeldung ist erwünscht: [heimwerts@heimwerts-festival.de](mailto:heimwerts@heimwerts-festival.de)$hw$, true, now() - interval '0 days'),
($hw$Festival-Pause 2025$hw$, $hw$Das ehrenamtliche Engagement vieler Menschen im sozialen und kulturellen Bereich ist wichtig für unsere Gesellschaft und doch ist es nicht selbstverständlich.

Wir haben uns dazu entschieden, 2025 eine Festival-Pause einzulegen.

Wir nutzen die Zeit, um unsere Stärken und Ressourcen zu bündeln und mehr Raum für Kreativität, Gestaltung und Struktur innerhalb unseres Vereins zu schaffen.

Wir verstehen diese Pause als Chance, persönliche, vereinsinterne aber auch gesellschaftliche Veränderungsprozesse in unser ehrenamtliches Wirken und Miteinander einfließen zu lassen.

Ehrenamt lebt von Menschen, die mitmachen. Daher werben wir an dieser Stelle ganz offiziell für neue Mitglieder.

Interessierte, die uns kennenlernen und unsere Vereinsarbeit unterstützen wollen, sind jederzeit herzlich willkommen.

Unsere ehrenamtliche Arbeit ist vielfältig und bietet Möglichkeiten, sich in den Bereichen einzubringen, die einem Spaß machen oder in denen man sich ausprobieren möchte.

Mit Herzblut und Tatendrang realisieren wir nun schon in der 2. Generation das hEimWeRTs-Kleinkunstfestival.

Soziokulturell, in einem großen Netzwerk an engagierten, ehrenamtlichen Helferinnen und Helfern, sowie Kulturschaffenden hier vor Ort zu wirken, bedeutet uns viel.

Beeindruckend ist für uns, wie viele Menschen hier in Brandenburg an der Havel aus eigenem Antrieb heraus etwas bewegen und so unsere Kulturlandschaft beleben.

Mit unserem Festival aber auch anderen Kooperationen schaffen wir Orte der Begegnung und Teilhabe, welche unsere vielfältige, demokratische Gesellschaft nachhaltig belebt und stärkt.

Gerade in diesen Zeiten, in denen es sowohl die Kultur, als auch die Demokratie schwerer zu haben scheinen, werden wir nicht aufhören, uns hier vor Ort aktiv einzubringen. Aus dem kulturellen Stadtbild verschwinden wir also nicht. Ideen für kleinere Veranstaltungen und Kooperationen liegen bereits auf dem Tisch.

Über alles weitere informieren wir euch zu gegebener Zeit.

Wir freuen uns auf euch und auf alles, was noch kommt.

Eure hEimWeRTs-Bande,

Der Kleinkunst Brandenburg e.V.$hw$, true, now() - interval '1 days'),
($hw$Fête de la musique 2025$hw$, $hw$Am 21. Juni 2025 feiern wir mit Euch zum 3. Mal die Fête de la musique in der Bollmannpassage in Brandenburg an der Havel.

Los geht es um 16 Uhr. Der Eintritt ist frei. Für das leibliche Wohl ist gesorgt.

Auf der Bühne spielen 4 regionale Musikacts. Kommt vorbei und feiert mit uns.

**Die Havel Chorifeen**

Frauenstimmen mit Herz & Entdeckerfreude

16:00 – 16:20 Uhr

2022 gegründet an der Freien Musikschule, ist der Frauenchor unter Leitung von Margarida Pinheiro ein kreativer Raum für sangfreudige Frauen. Das Repertoire reicht von internationalen Volksliedern über jazzige Klänge bis zu modernen Popsongs – immer kreativ und voller Begeisterung. Neue Stimmen sind jederzeit herzlich willkommen!

**Broken Tones**

16:30 – 17:30 Uhr

Die erst im April 2024 gegründete fünfköpfige Rock-Coverband hat immer gute Laune und tanzbare Rockmusik im Gepäck. Den Liedern setzen sie unverkennbar ihren eigenen Stempel auf. Zur Fête de la musique werden sie das Publikum in akustischer Besetzung mit Gitarre, Cajon, Gesang verzaubern.

**Der Kolibri & Zac Bronski**

18:00 – 19:00 Uhr

Zwischen reflektierten Texten und facettenreichen Produktionen bewegen sich Der Kolibri und Zac Bronski wie selbstverständlich durch die Hiphop-Landschaft. Egal ob mit Band, befreundeten Musikern wie Blizzy Izzy oder The Nash Circle oder in Zweierkonstellation – beide sind auf den Bühnen der Stadt zu Hause und tief mit der lokalen Musikszene verwurzelt. Der Kolibri hat sich nach Stationen beim VBT, MOT und auf dem Splash! Festivallängst von reinen Battle-Formaten emanzipiert und schreibt heute Songs, die zum intensiven Zuhören einladen – getrieben und eindringlich. Zac Bronski schafft dazu den passenden Rahmen – von handgemachten Boom-Bap-Rhythmen bis zu elektronisch angehauchten Beats. Neben Klassikern präsentieren sie ein seltenes Zac Bronski-Solo-Set und gewähren erste Einblicke in ihr brandneues Projekt.

**Herr Jensch, alias „Kurt“**

19:30 – 22:00 Uhr

Herr Jensch, der nebenher als Berufsschullehrer arbeitet, ist hauptberuflich Plastikscheibenhörer und – Sammler. Mixen, Faden, Scratchen – kann er alles nicht. Dafür hat er aber jede Menge brachial gute Scheibchen im Gepäck, deren Inhalt aus Indie, Funk, Rap und House für starken Sohlenabrieb garantiert.

Die Fête de la musique findet bereits seit 1981 statt und immer mehr Städte schließen sich dieser schönen Tradition an.

Amateur- und Berufsmusiker sind auf Plätzen, Brücken, in Parks, Cafés, Kneipen und Clubs zu hören, die größte musikalische Vielfalt ist garantiert.

Der Eintritt ist für alle frei, so dass wirklich jeder und jede, unabhängig vom Einkommen, in den Genuss der Konzerte kommen kann.

Wir bedanken uns bei dem Haus der Offiziere und deren Orga-Team der Fête de la musique, bei Aaron Boldt und der Denkmanufaktur e.V. und bei allen teilnehmenden Musikerinnen und Musikern, die ohne Gage auftreten.$hw$, true, now() - interval '2 days'),
($hw$Rückblick auf das Vereinsjahr 2024$hw$, $hw$2024 war ein aufregendes hEimWeRTs-Jahr.

Am 21. Juni haben wir mit euch die Fête de la musique in der Bollmannpassage gefeiert. Einen Foto-Rückblick dazu findet ihr hier auf unserer Startseite unter der Rubrik „Fête de la musique“.

Im September feierten wir mit euch gleich doppelt. Im Slawendorf fand das hEimWeRTs-Kleinkunstfestival mit einem vielfältigen Programm statt und eine Woche zuvor eröffnete die Kunstausstellung „Frauzonen“ im Gotischen Haus, welche wir in Kooperation mit Melanie Ballerstein vom Atelier BareMünze realisierten.

Gern könnt ihr euch unter [Rückblick](http://www.heimwerts-festival.de/rueckblick/) die Fotos aus den vergangenen Jahren anschauen.$hw$, true, now() - interval '3 days');
