# Medieval Board for Herdr

A [Herdr](https://herdr.dev) layout that turns your coding agents into a medieval war table. Agents are parchment cards in three columns: **Needs you**, **Working** and **Done**. The focused agent's terminal sits on the right, and a village of pixel villagers along the bottom acts out each agent's status.

![Medieval Board](preview.png)

## Install

Ask an agent running in Herdr:

> Add the layout at github.com/Estebang17-a/herdr-medieval-board

It copies `layouts/`, `themes/` and `mods/agent-board/` into `~/.config/herdr-app`, checks the mod and switches to the `board` layout. ⌘⇧L switches back.

To install by hand, copy those three folders into `~/.config/herdr-app`, then pick **board** with ⌘⇧L.

## What's in it

- `layouts/board.json`: the window layout, with a preview at `layouts/board.svg`.
- `themes/board.json`: dark wood and gold colors.
- `mods/agent-board/`: the board, the Recruit agent menu and the village. `skin.js` draws the medieval look, and `px/` holds the pixel art.
- `RECIPE.md`: the full brief for rebuilding it from scratch.

It doesn't call the network, run programs or read files outside its own folder.

All art is original and drawn for this layout. It is inspired by classic real-time strategy games but contains no game assets.

## License

MIT. See [LICENSE](LICENSE).
