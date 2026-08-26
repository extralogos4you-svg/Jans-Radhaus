# Jans Radhaus — Scroll-Cinema Website

Statische Website (kein Build, kein Framework) nach dem Prinzip aus "Jonah's Web Strategy":
ein Hero-Objekt, das den Bildschirm nie verlässt und Frame-für-Frame am Scrollbalken hängt.

## Lokal starten

```bash
cd jans-radhaus
python3 -m http.server 8123
# http://localhost:8123
```

## Struktur

| Datei | Zweck |
| --- | --- |
| `index.html` | Seite: Scroll-Track mit Copy-Beats + Sektionen (Werkstatt, Räder, Preise, Über Jan, Kontakt) |
| `styles.css` | Theme (Signal-Orange `#ff5a1f`, Anton/Inter), Scrims, Mobile-Pass |
| `components/frame-stage.js` | Engine: Frame-Capture, IndexedDB-Cache, Canvas-Scrub, Foto-Kamerafahrt als Fallback |
| `lib/radhaus-assets.js` | Asset-Slots der Timeline (`{ url, url4K, reverse, span }`) |
| `assets/hero-00..03.jpg` | Echte Studioaufnahmen: Einzelteile → komplettes Rad → Dreiviertelansicht → Antrieb-Makro |
| `assets/werkstatt.jpg` | Hintergrund der Werkstatt-Sektion |

Die Engine folgt der Regel aus dem PDF: **nie `video.currentTime` scrubben.** Clips werden
einmal unsichtbar abgespielt, jeder Frame per `requestVideoFrameCallback` als WebP gecaptured,
in IndexedDB gecacht und danach nur noch aufs Canvas gemalt. Desktop nimmt `url4K`,
Mobile (< 900px) die 1080p-Quelle.

## Echte Footage einsetzen

Solange alle `url`-Slots leer sind, fährt die Engine eine Kamerafahrt über die Fotos in
`assets/` (Einzelteile → komplettes Rad → Orbit → Push-in auf den Antrieb), inklusive Zoom,
Schwenk und kurzer Blende — ebenfalls komplett vom Scroll getrieben. Sobald echte Clips
vorliegen, nur die URLs in `lib/radhaus-assets.js` eintragen; die Fotos werden dann automatisch
nicht mehr benutzt.

Empfohlene Recipes (Higgsfield, Enhance OFF, Audio OFF, 1080p zuerst, Keeper auf 4K upscalen):

1. **Hero-Still** — Nano Banana, 16:9, Count 4: Komplettes Rennrad seitlich, klein und mittig im
   Bild, dunkles Studio, viel Negativraum, ein weiches Streiflicht von links.
2. **Second Still** — Nano Banana, ref = Hero: dasselbe Rad in Einzelteile zerlegt, Teile driften
   auseinander, gleiche Kamera und gleiches Licht.
3. **Transform-Clip** — Kling 3.0, Start = Hero, Ende = Second Still, 5s:
   "The bicycle smoothly deconstructs into its components and they drift apart. Zero camera
   movement, lighting stays exactly the same. Rigid, undistorted, holds its exact shape, no warping."
   Negatives: no text, no logos, no people, no hands, no warping, no new lights.
4. **Camera-Move** — Kling 3.0, nur Startframe, 5–10s: "Smooth cinematic slow orbit around the
   bicycle. Slow, steady, locked radius, lighting stays consistent, no warping."
5. **Makro** — Kling 3.0, Start = Hero, langsamer Push-in auf Kettenblatt und Schaltwerk.
   Das Rückwärts-Segment (`reverse: true`) zoomt kostenlos wieder heraus.

## Noch offen

Adresse, Telefonnummer, Öffnungszeiten und Preise sind Platzhalter und müssen durch die echten
Daten des Ladens ersetzt werden. Die Fotos sind generierte Studioaufnahmen — sie sollten später
durch echte Bilder des Ladens und der Räder ersetzt werden.
