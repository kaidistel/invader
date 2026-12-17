# NÄHEN · Darts-WM 2027

Eigenständiges, kostenloses Freundes-Tippspiel unter `/naehen/darts/`.
Einstieg über **Profil → Darts-WM 2027**. Bestehende NÄHEN-Sitzungen werden auf
derselben Origin übernommen. Es gibt keine zweite Registrierung, Einsätze,
Quoten, Preise oder Zahlungen. Das Design nutzt eine selbst gezeichnete
Dartscheibe und ist kein offizieller Auftritt der PDC.

## Betrieb und Veröffentlichung

1. Die Migration `supabase/migrations/*_darts_wm_2027.sql` nach Freigabe auf
   das **bestehende NÄHEN-Projekt** anwenden. Sie legt nur neue
   `darts27_*`-Objekte an. Keine bestehenden Tabellen werden verändert.
2. Nach Anwenden der Migration öffentlich nur den Spielplan per Data API
   abrufen. Mit zwei Testkonten Teilnahme, Tipp1/Tippänderung und Rangliste
   prüfen. Unangemeldet dürfen weder Tipp- noch Profiltabellen lesbar sein.
3. Frontend auf Main veröffentlichen. Ohne Migration zeigt der Einstieg
   eine klar gekennzeichnete statische Spielplan-Vorschau ohne Tippabgabe.
4. Der GitHub-Pages-Workflow gleicht an den Turniertagen automatisch mit
   dem offiziellen PDC-Fixture-Feed ab. Die bereits vorhandenen
   Supabase-Workflow-Secrets bleiben auf dem Runner. Im Browser werden
   PDC-Zwischenstände beim geöffneten Spielplan separat angezeigt.
   Die Rangliste nutzt ausschließlich bestätigte, in der Datenbank
   gespeicherte Endstände. Abweichende bereits gespeicherte Endstände werden
   zur Prüfung gemeldet, nicht automatisch überschrieben.
5. Die PDC-Termine werden nur zum Tippen freigegeben, wenn die ganze
   Runde zur veröffentlichten Session-Verteilung passt. Platzhalter oder
   nicht zuordenbare Spiele bleiben bis zur Bestätigung gesperrt. Die
   Administration kann bestätigte Termine und nötige Korrekturen auch
   manuell eintragen. Der Seed umfasst 40 Endstände bis 16. Dezember.

Spielplan und Turnierbaum: [Alexandra Palace / offizieller Spielplan](https://www.alexandrapalace.com/blog/all-you-need-to-know-world-darts-championship/).
Runde-1-Endstände: [LiveDarts Ergebnisliste](https://www.live-darts.com/pdc-darts-news/pdc-world-championship/world-championship-2027-tournament-schedule-of-play/),
u. a. [PDC-Ergebnisse vom 16. Dezember](https://www.pdc.tv/news/2026/december/16/Humphries-eases-through-on-Day-Six).

### Ergebnisse und Sessions nachpflegen

Eine JSON-Liste mit Match-ID und den verifizierten Änderungen anlegen, z. B.:

```json
[
  { "id": 65, "starts_at": "2026-12-20T19:00:00Z", "session_order": 3 },
  { "id": 65, "home_score": 3, "away_score": 1 }
]
```

Die Zeilen sind **nur ein Formatbeispiel, keine echten Ansetzungen oder
Ergebnisse**. Tatsächliche Werte aus offiziellen Quellen einsetzen. IDs und
Heim-/Auswärts-Reihenfolge stehen im Turnierbaum. Für neue Sessions die
tatsächliche Startzeit in **UTC (London im Dezember)** und Reihenfolge
eintragen. Setz den Start nicht später, nur weil die Partie verspätet
beginnt: Die Tippfrist gilt für die gesamte Session.

```sh
node naehen/darts/fixture-update.cjs /path/to/changes.json > /tmp/darts-update.sql
```

Ausgabe prüfen, dann als Projektadmin in Supabase ausführen und UI
aktualisieren. Das Tippspiel löst die folgenden Paarungen aus den
offiziell eingetragenen Siegern auf. Drei Punkte für exakt, sonst einen
für den richtigen Sieger. Bei Gleichstand entscheidet die Zahl exakter Tipps,
danach wird der Rang geteilt. Nur registrierte Mitspieler erscheinen. Vor Sessionstart sieht man ausschließlich eigene Tipps. Ab Sessionstart können
angemeldete NÄHEN-Nutzer im Spielplan unter **Alle Tipps** alle abgegebenen
Tipps samt Spitznamen sehen. Die separate Reveal-Migration ändert nur den
Lesezeitpunkt; Schreibsperre und Wertung bleiben unverändert.

## Tests

`node naehen/test-darts-pdc.mjs` (PDC-Abgleich und Fristen) und `node naehen/test-darts-wm.cjs` (PGlite installieren oder `PGLITE_PATH` setzen).
`node naehen/test-darts-wm-browser.cjs` (Playwright und Chromium; UMD-Supabase-
Bundle passend zu index.html herunterladen und `SUPABASE_BUNDLE` setzen).
Der Browsertest ruft **keine Produktionsauthentifizierung** auf, sondern
ersetzt diese durch eine nachgebildete API.

## Spielerprofile und Match-Details

`players.json` hält den WM-Kader unter stabilen PDC-Spieler-IDs fest. Flaggen
und alle 128 überprüften Porträts werden lokal ausgeliefert; das Spiel lädt keine
fremden Porträtdateien mehr. `build-portrait-sheets.py` packt Porträts nach fester
Spieler-ID in WebP-Sheets. Die Bildnachweise
stehen in `art/CREDITS.txt`.

Match-Details unterscheiden feste Tippfrist (Sessionstart) und ungefähren
Einzelanwurf. Der PDC-Spielerfeed liefert die Weltrangliste und Senior-Titel.
Die Detailansicht lädt nur für das gewählte Match aktuelle Vorform,
Direktvergleich und die letzten verfügbaren Matchwerte. Fehlende PDC-Daten
bleiben leer; ein Ergebnis aus der besuchten Session wird nicht als
Vormatch-Statistik für dieselbe Session eingerechnet.
