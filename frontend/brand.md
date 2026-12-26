# Design rules

One idea runs through everything: **a contract on paper, with a clock on it.**

- **Colour.** Black ink on warm paper, nothing else. The PRD asks for a monochrome interface. Paper is `#f4f4f0` rather than white or stock gray, so white cards stand out without shadows. Ink on paper is about 17:1 and muted text about 6:1.
- **Status.** Never by colour. Filled means settled, hatched means frozen, dashed means in review, outlined means returned.
- **Type.** Manrope for words. IBM Plex Mono only for amounts, clocks, addresses and hashes.
- **Shape.** 6px corners. Ink borders and a hard offset shadow mark the one thing to look at. No soft shadows and no gradients.
- **Money.** Always `<Money>`: the number, then USDC. Never a dollar sign.
- **Size.** Text is 12px or larger, and anything you can press is at least 44px tall.
- **Words.** Say who acts and what happens. No invented people, listings or activity.

Tokens live at the top of `src/app/globals.css`. Use them through Tailwind (`bg-paper`, `text-muted`, `border-line`) or the shared classes (`.btn`, `.card`, `.chip`, `.split`). Do not use Tailwind's stock palette.
