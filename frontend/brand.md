# Design rules

One idea runs through everything: **printed money and legal paper, with a clock on it.** If a screen could belong to any other product, it is not finished.

- **Colour.** Black ink on warm paper, nothing else. The PRD asks for a monochrome interface. Paper is `#f4f4f0` rather than white or stock gray. Ink on paper is about 17:1 and muted text about 6:1.
- **Type.** Three faces, one job each.
  - Redaction for titles and names. It is based on the faces used in legal documents.
  - Archivo for everything you read or press.
  - IBM Plex Mono only for amounts, clocks, addresses and hashes.
- **Ghosting.** Redaction comes in seven cuts, from whole to broken. Use `<Ghost level>` only for a person going silent, never as decoration.
- **Seals.** `<Rosette of="...">` draws banknote line work from a text, so the same text always gives the same seal. People get one from their name, wallets from their address, agreements from their terms.
- **Stamps.** `<Stamp>` marks something final: paid, split, refused. Nothing else.
- **Status.** Never by colour. Filled means settled, hatched means frozen, dashed means in review, outlined means returned.
- **Shape.** Square corners and ink borders. A double rule marks the one thing to act on. Lists share their borders. No soft shadows, gradients, pills or floating cards.
- **Width.** Every section uses `max-w-page` and `px-gutter`. The page takes 80% of a desktop screen and 85% of a laptop, centred. Phones keep 20px on each side. Service and job cards use `.cards`: four across on a laptop, with gaps. Long text still stops at about 65 characters a line.
- **Forms.** Fields are a line to write on. Facts use dotted leaders.
- **Motion.** Only when something happened: a seal is engraved, a stamp lands, a clock moves. The one exception is the two big seals on the home page, which spin slowly all the time. Everything stops for reduced motion.
- **Money.** Always `<Money>`: the number, then USDC. Never a dollar sign.
- **Size.** Text is 12px or larger, and anything you can press is at least 44px tall.
- **Words.** Say who acts and what happens. No invented people or activity. Example jobs are ours, say so on every card, and are counted apart from real ones.

Tokens live at the top of `src/app/globals.css`. Use them through Tailwind (`bg-paper`, `text-muted`, `border-line`) or the shared classes (`.btn`, `.card`, `.chip`, `.split`, `.index`). Do not use Tailwind's stock palette.
