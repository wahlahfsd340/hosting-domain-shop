Run locally:
1) Install Node.js (v18+)
2) In this folder run: npm install
3) Then run: npm run dev
4) Open the link shown (usually http://localhost:5173)
Files to edit: src/App.jsx (content), src/index.css (colors and layout)

Intro animation (added):
- Plays on every full page load (~3.9s): laser line + 00-100% counter -> NEXT INNOVATION letters rise -> shimmer sweep -> curtain split reveal.
- New files: src/components/IntroPreloader.jsx, src/styles/intro-preloader.css, src/styles/intro-fonts.css (embedded fonts, no network needed).
- Edited: src/App.jsx (renders <IntroPreloader /> once, before <AppShell />), index.html (ni-loading classes + noscript scroll-lock fallback).
- The old logo splash (.brand-splash) markup/timeline in App.jsx was removed so only one intro plays; its CSS in src/index.css is untouched. No other page, component, data or style was changed.
- After ~3.88s the preloader hides itself (hidden + display: none), scroll unlocks, and it never blocks clicks.
- Replay from the browser console: NextInnovationIntro.play()  (also .skip(), .isPlaying(), .timeline)
- Optional: <IntroPreloader oncePerSession /> shows it only once per browser session.
- dist/ was rebuilt with the intro included (npm run build).
