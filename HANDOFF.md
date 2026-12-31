# Handoff (updated Dec 30, 2026)

For a second AI helper. This is a summary of where things stand. Only Claude edits this file.

## Project
A personal two-player browser game, planned as cozy and casual in the style of Stardew Valley. Each player is on their own computer, sharing one world. The game itself is not designed yet.

## What works now
A connection test, checked with two windows on one computer:
- Each window gets its own square, and movement shows in both (about 70 ms round trip).
- A shared tile changes color in both and stays saved after closing.
- A closed window's square is removed.

Not tested yet: two separate computers.

Live page: https://jhershko.github.io/connection-test/

## Files that matter
- `game.js`: movement, joining, syncing, drawing
- `settings.json`: speed, send rate, smoothing, colors
- `database.rules.json`: Firebase Realtime Database rules
- `index.html`, `style.css`: page and placeholder look

## Tech
Plain HTML, CSS and JavaScript. Firebase Realtime Database (free Spark plan). GitHub Pages. No game library yet.

## Next
Two-computer test, then plan the game. Open question: can one player play while the other is offline?

## Rules
- Desktop and laptop browsers only, keyboard and mouse. Runs from a web link.
- Adjustable things (maps, items, prices, speeds, dialogue, music) go in data files, separate from code.
- Don't add features that weren't asked for.
- Free services only unless cost and limits are explained first. No passwords or secret keys in files.
- Look: the current one is a placeholder. Three different directions get proposed before one is picked.
- Avoid: Inter, Roboto, Arial, Space Grotesk, system fonts, purple gradients, cream with serif and terracotta, black with neon accents, grids of identical rounded cards, all-caps mini labels, emoji as art.

## What helps from you
Ideas, lists and drafts (dialogue, items, prices, look and music directions), not edits to the code.
