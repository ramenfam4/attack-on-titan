# GOATED Snake

Browser-Spiel aus reinem HTML, CSS und JavaScript, ohne Server und ohne Bibliotheken.

## Regel: Nach jeder geprüften Änderung die Webseite aktualisieren

Das Spiel ist unter https://ramenfam4.github.io/attack-on-titan/ online. GitHub Pages
veröffentlicht den Branch `main` (Ordner `/`). Eine Änderung ist erst fertig, wenn sie dort läuft:

1. Änderung testen. Schlägt ein Test fehl oder wurde nicht getestet: nicht veröffentlichen, sondern Bescheid geben.
2. Nur die eigenen Änderungen auf `main` committen und nach `origin` pushen, ohne `--force`.
   Der Nutzer hat das dauerhaft erlaubt, eine Rückfrage ist nicht nötig.
3. Warten, bis der Pages-Build für genau diesen Commit `built` meldet:
   `gh api repos/ramenfam4/attack-on-titan/pages/builds/latest`
4. Prüfen, ob die Dateien auf der Webseite mit den lokalen übereinstimmen (Zeilenenden ignorieren).
5. Dem Nutzer den Link nennen und sagen, ob die neue Version wirklich online ist.

Das Repository ist öffentlich: keine Passwörter, Schlüssel, E-Mail-Adressen oder andere persönliche Daten
committen. Commits nur mit der noreply-Adresse von GitHub.
