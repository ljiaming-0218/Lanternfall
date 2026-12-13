# Lanternfall — Keeper of the Drowned Light

[中文说明](README.zh-CN.md)

《溺光守塔人》— a deep-sea roguelike deckbuilder. You are the keeper of a
drowned lighthouse, climbing from the ocean floor toward the light.

## Play

Play the GitHub Pages build: https://ljiaming-0218.github.io/Lanternfall/

Or open `index.html` through a local server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How it plays

- Three-cabin graph map (27 nodes): each cabin is seed-generated from
  one of three asymmetric skeletons (left-climb / right-fork / zigzag)
  with randomized
  rooms, edges and layout — crossable branches, loop-back through
  cleared rooms, elites you can walk around, boss atop the third cabin
- Seed-randomized starter deck: a fixed core plus flex cards dealt
  by the run's light / dark / brine lean
- Bilingual (中文 / English), playable on desktop and mobile landscape;
  cards can be clicked or dragged onto their target
- The lantern's light window decides which cards in hand are lit: lit cards
  strike true, dark cards distort — weaker attacks that leave brine, sturdier
  skills that dim the light, cheaper powers — and a dark strike can interrupt
  certain elite wind-ups
- Shift the lamp once per turn to rotate your hand, or burn a card for oil,
  light, and a draw
- Relics, deep-dive difficulty tiers, a daily challenge, a collection /
  honours page, and local saves

Built with vanilla HTML/CSS/JS. No build step, no dependencies.

## License

MIT
