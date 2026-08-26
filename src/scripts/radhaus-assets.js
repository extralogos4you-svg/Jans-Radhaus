/**
 * Asset-Slots fuer die Scroll-Cinema-Timeline von Jans Radhaus.
 *
 * Jedes Segment: { url, url4K, reverse, span }
 *  url    - 1080p Quelle (Mobile scrubbt diese)
 *  url4K  - 4K Master (nur Desktop)
 *  reverse- spielt die Frames eines bereits geladenen Clips rueckwaerts (kostenlos)
 *  span   - Gewicht im Scroll-Verlauf 0..1
 *
 * Leere Slots werden uebersprungen. Ist die komplette Timeline leer,
 * rendert die Engine die prozedurale Fahrrad-Sequenz als Fallback,
 * damit die Seite in jedem Zustand praesentabel ist.
 */
export const RADHAUS_ASSETS = {
  timeline: [
    // Clip 1 - Transform: Rad baut sich aus seinen Teilen zusammen
    { url: '', url4K: '', reverse: false, span: 1.6 },
    // Clip 2 - Camera move: langsamer Orbit um das fertige Rad
    { url: '', url4K: '', reverse: false, span: 1.2 },
    // Clip 3 - Macro: Push-in auf Antrieb / Schaltwerk
    { url: '', url4K: '', reverse: false, span: 1.0 },
    // Clip 4 - Zoom-back-out: Clip 3 rueckwaerts (kostenlos)
    { url: '', url4K: '', reverse: true, span: 1.0 },
  ],
  poster: '',
  cacheKey: 'radhaus-frames-v1',
};
