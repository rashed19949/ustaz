# Ustaz (أستاذ) – KI-Mathelehrer für das syrische Abitur

**Live:** [ustaz.datensteg.de](https://ustaz.datensteg.de) · Arabisch (RTL) · Web-App / PWA

<p align="center">
  <img src="docs/lessons.png" width="190" alt="Lektionsübersicht">
  <img src="docs/lesson-tree.png" width="190" alt="Lektion mit Wahrscheinlichkeitsbaum">
  <img src="docs/lesson-geo.png" width="190" alt="Interaktive Geometrie mit komplexen Zahlen">
  <img src="docs/practice.png" width="190" alt="Aufgabengenerator">
</p>

[English version below](#english)

## Deutsch

Ustaz ist eine Lernplattform für Mathematik im syrischen Bakkalaureat (wissenschaftlicher Zweig). Referenz ist das offizielle Schulbuch des Bildungsministeriums: Jede Erklärung und jede Aufgabe hat eine geschriebene, geprüfte Lösung. Die KI (Google Gemini) ist nur Helfer – beim Knopf „Hängst du fest?“ und auf der Fragen-Seite. Fällt die API aus, läuft die Plattform trotzdem weiter.

### Funktionen

- **Lehrplan komplett:** 64 Lektionen in 14 Einheiten (beide Schulbuchbände). Jede Lektion hat fünf Schritte: Kurzfassung, Erklärung in Ebenen, Beispiele mit aufdeckbaren Schritten, Aufgaben in drei Stufen und ein Beherrschungstest.
- **Interaktive Visualisierungen** mit eigener SVG-Engine, ohne externe Chart-Bibliothek: Funktionsgraphen, Geometrie in Ebene und Raum, komplexe Zahlen und Abbildungen, Folgen (Spinnweb-Diagramm), Wahrscheinlichkeitsbäume, Verteilungen und Kombinatorik. Schüler lernen über Zeichnungen und Schieberegler.
- **Unendlich viele Übungsaufgaben:** 72 Vorlagen mit Zufallszahlen. Jede Antwort wird mit SymPy nachgerechnet; 21.600 generierte Aufgaben liefen ohne Fehler durch. Jede falsche Antwortoption ist mit dem typischen Denkfehler verknüpft, der zu ihr führt.
- **Prüfungen:** Durchblättern mit Lösungen, Prüfung mit Countdown, Bewertungsschema für offene Aufgaben.
- **Tagesplan und Wiederholung:** Prüfungsdatum eintragen, Aufgaben pro Tag in Minuten; falsch gelöste Aufgaben kommen nach 1, 3, 7 und 16 Tagen wieder (Spaced Repetition).
- **KI-Chat mit Kontext:** Der Server schickt dem Modell die Referenzlösung aus den Inhaltsdateien mit. Der Chat beginnt mit einem Hinweis statt mit der ganzen Lösung. Antworten werden zwischengespeichert, um API-Kosten zu sparen.
- **Offline-fähig:** PWA mit Service Worker (network-first). Der Lernfortschritt bleibt auf dem Gerät.
- **Premium-Inhalte serverseitig geschützt:** Teile mit der Markierung `premium` entfernt der Server, bevor er die Datei ausliefert. Dazu gibt es ein Admin-Panel für Freischaltcodes und Statistik.

### Technik

| Bereich | Eingesetzt |
|---|---|
| Backend | PHP 8.3, SQLite, Google Gemini API (mit Modell-Fallback) |
| Frontend | Vanilla JavaScript (ES-Module), eigene SVG-Visualisierungen, KaTeX, marked, Service Worker |
| Inhalte & Qualität | Python-Build-Skripte, SymPy-Prüfung aller Lösungen und Generatoren, KaTeX-Prüfung aller Formeln, Playwright-Rendertests |
| Betrieb | Docker / docker-compose, Hosting bei Hostinger mit CDN |

### Aufbau

```
public_html/
  api/            PHP-Endpunkte: Inhalte, Chat (Gemini), Freischaltung, Status
  assets/js/      SPA: Ansichten, Fragen, Generator, Visualisierungen
  content/        Lehrplan, Lektionen, Prüfungen (JSON)
  private/        Konfiguration und Datenbank (per .htaccess gesperrt)
tools/            Index-Build, statische Testversion, Generator-Prüfung
```

### Lokal starten

```bash
cp public_html/private/config.sample.php public_html/private/config.php
# ohne Gemini-Schlüssel testen: 'mock' => true
docker compose up -d --build      # danach http://localhost:8090
```

Ohne Docker: `cd public_html && php -S 0.0.0.0:8090`

### Hinweis zu den Inhalten

Dieses öffentliche Repository enthält den vollständigen Code, aber nur **drei Demo-Lektionen** und **zwei Beispielprüfungen**. Die übrigen Inhalte (Schulbuchtexte, über 900 gelöste Schulbuchaufgaben, die vier allgemeinen Tests aus dem Schulbuch) sind nicht öffentlich. Auf der Live-Version sind sie vollständig.

---

## English

Ustaz is a math learning platform for the Syrian baccalaureate (science track). The official Ministry of Education textbook is the reference: every explanation and every exercise comes with a written, verified solution. AI (Google Gemini) only assists, through a "Stuck?" button and an Ask page. If the API goes down, the platform keeps working.

### Features

- **Full curriculum:** 64 lessons in 14 units across both textbook volumes. Each lesson has five steps: summary, layered explanation, worked examples with step-by-step reveal, exercises at three levels and a mastery check.
- **Interactive visuals** built on a custom SVG engine with no chart library: function graphs, plane and space geometry, complex numbers and transformations, sequences (cobweb), probability trees, distributions and combinatorics.
- **Endless practice:** 72 randomized templates. Every answer is re-computed with SymPy; 21,600 generated questions passed with zero errors. Each wrong option is linked to the typical mistake behind it.
- **Exams:** browse with solutions, timed mock exams, marking schemes for written answers.
- **Daily plan and spaced repetition:** missed questions come back after 1, 3, 7 and 16 days.
- **Context-aware AI chat:** the server sends the reference solution to the model. The chat starts with a hint, not the full answer. Replies are cached to cut API costs.
- **Works offline:** PWA with a network-first service worker. Progress stays on the device.
- **Server-side premium gating** and an admin panel for unlock codes and statistics.

**Stack:** PHP 8.3 · SQLite · Gemini API · vanilla JS (ES modules) · custom SVG visuals · KaTeX · Python/SymPy content pipeline · Playwright render tests · Docker · Hostinger + CDN.

**Run locally:** see [Lokal starten](#lokal-starten) above.

This public repository contains the full code but only three demo lessons and two sample exams. The textbook material and the 900+ solved textbook exercises are not public; the live version has everything.

---

© 2026 Rached Almahila. Alle Rechte vorbehalten / All rights reserved.
