# Medieval Board

Your agents as cards on a wooden war table, in three columns: **Needs you**, **Working** and **Done**. The focused agent's terminal sits on the right. Along the bottom, a strip of grass holds one pixel-art villager per agent: they hammer at a building site while working, raise a "!" when they need you, wander off with a flag when done, and doze when idle. Everything is drawn natively, with no game assets: the palette is dark wood, parchment and gold, set in Baskerville and Copperplate.

![Medieval Board](preview.png)

## What you see

Top to bottom:

1. **Bar, 48px.** A wood gradient (`#5c3e25` → `#24180e`) with a 2px `#8f6f37` bottom border. It is the window's drag area, and on macOS it leaves 84px on the left for the traffic lights (placed at 16,17).
   - "AGENTS" in Copperplate 17 semibold, `#f2d98f`, then a 1×22 `#8f6f37` divider.
   - Three count boxes, one per column. Each is 28px tall, with a `#00000059` fill, a 1px `#8f6f37` border and radius 3. Inside: the column's emblem at 15px in its bright color (shield `#e8674f`, hammer `#e9ad4c`, banner `#a3cc6d`), the count in Copperplate 15 `#efe1bd`, and the label at 11.5 `#cdb88f`.
   - On the right, "⌘⇧L switches layout" at 11px, then a **Recruit agent** button: 30px tall, a gold gradient `#f2d98f` → `#a8782c`, a 1px `#f2d98f` border, radius 3, a plus icon and Copperplate 13.5 semibold `#2e2215`.
2. **Body row.** Padding 12 and gap 12. The dividers are transparent and show the accent color on hover.
   - **Board** (weight 3, min 560): three columns 12px apart.
   - **Agent pane** (weight 2, min 320): the focused agent's terminal, with radius 4 and a 2px `#8f6f37` border that turns `#f2d98f` when focused.
3. **Village, 74px.** A grass gradient (`#5f7a3a` → `#3d5226`) with a 2px `#8f6f37` top border and an 8px dirt strip (`#4a3a22`) at the bottom.
   - From the left: a keep (30×35), then for each column a parchment signpost (its emblem at 11px and the count, on a 2×10 `#7a5230` post) followed by that column's villagers.
   - Three trees (20, 26, 20px) at the far right.

The window background is a stone gradient (`#4a443b` → `#1f1b16`, 160°), the terminal padding is 14×12, and the UI font is Baskerville.

**Columns.** Each column is a wood panel (`#5c3e25` → `#24180e`) with a 2px `#8f6f37` border and radius 4.
- **Header, 44px:** a status gradient, its emblem at 17px in `#f2d98f`, the label in uppercase Copperplate 15 semibold `#f2d98f`, and a count pill on the right. The gradients are:

  | Column | Gradient |
  |---|---|
  | Needs you | `#6b2117` → `#3c120c` |
  | Working | `#6a4816` → `#3b280c` |
  | Done | `#35552a` → `#1e3317` |

- **Body:** scrolls, with cards 8px apart. An empty column shows one line at 12.5px in `#cdb88f`: "Nothing is waiting on you.", "No agent is working." or "Finished agents land here."

**Cards.** Parchment `#efe1bd`, or `#f8eed6` for the agent in the right pane. Radius 10, padding 10. The border is `#a88a55`: gold `#b07d1e` when the card is shown, and translucent red when it needs you.
- **Headline row:** the program icon (16px), then a name in 13px medium ink `#2e2215` (pane name, else tab name, else space). After it come a pin if pinned, the time in this state (`now`, `11m`, `2h`, `3d`) and a status mark.
- **Body:** the agent's title (its current task), at most two lines, 12.5px in `#5c4a33`.
- **Footer:** at 11px `#8a7454`, the space name (if the headline isn't it), a git-branch icon with the branch, and the machine (for remote agents).
- **Helpers:** sub-agents started by this agent, at most 4 rows: `↳`, icon, name, status dot. More than four adds "+N more".

The **Recruit agent** popup is 320px wide.
- The title "New agent", with "in ‹space› · ‹machine›" dimmed beside it.
- A gold-bordered input with the placeholder "First message (optional)".
- The installed agents, 32px rows, with ↵ on the chosen one. Up to two not-installed agents appear dimmed, marked "not installed".
- The hint "↑↓ to choose · ↵ to start · Esc to close".

## How it behaves

**Which column an agent goes in:**

| Status | Column | Card mark | Villager |
|---|---|---|---|
| blocked | Needs you | red "Needs you" pill | a parchment "!" bubble in `#a8322a` bounces above its head |
| working | Working | spinning ring | swings a hammer at a building site beside it |
| done (finished, not yet looked at) | Done | green "New" pill | carries a flag and walks back and forth |
| idle | Done, quieter text | hollow ring | faded to 72% with a "z → zZ → zZz" loop |

- **Sub-agents:** an agent with helpers takes the most urgent status among itself and its helpers. A helper in error counts as blocked. Helpers show inside the parent's card, not as their own cards, unless they are pinned.
- **Order:**
  - Pinned agents come first in every column.
  - Needs you and Working: whoever has waited longest in that state comes first.
  - Done: unseen finished agents first, then the newest.
  - The board publishes this order with `setAgentOrder`, so Herdr's next- and previous-agent keys follow it.
- **Starting:** an agent terminal that hasn't reported any status yet (for example Codex waiting on its hook-trust prompt) shows in Needs you as a **Starting** card. It says it may be waiting on a startup prompt. Clicking it opens an 820×520 window with a 34px title bar (program · address, ×) above that terminal. Its villager shows "?" in `#a8701f`.
- **Clicks:**
  - Clicking a card focuses that agent in the right pane.
  - Clicking a helper row focuses the helper, or peeks at it if it isn't a listed agent.
  - Clicking a villager does the same as clicking its card. The shown agent's villager stands on a gold ring.
  - Hovering a villager shows "Program · task".
- **Closing:** hovering a card shows ×. The first click turns it into a red "Close?", and a second click ends the agent: it closes the pane if the tab has other panes, otherwise the tab (no extra dialog), otherwise it kills the terminal. Moving off the card cancels.
- **Recruit agent:** ↑/↓ chooses, ↵ or click starts the agent in a new tab in the active space, on that space's machine. If there is a first message, it is sent as the task and used as the tab name, cut to 40 characters. Esc closes.
- **Movement:** villagers bob gently (1px every 420ms while working, 1.5px every 760ms otherwise). The hammer swings every 420ms. Done villagers walk 26px and back over 3.4–5.4s, staggered. All of this is native looping animation, not timers.
- **Updates:** times refresh every 30s while the window is visible. The board redraws on every agent change.

## Built from

- **Layout:** `layouts/board.json`.
  - Root column: `titlebar: none`, `traffic_lights: [16, 17]`, gradient background, `theme: "board"`, `ui_font: "Baskerville"`, `preview: layouts/board.svg`.
  - `board-bar` block: 48px, `window_drag`.
  - `board-main` column (not resizable):
    - `board-body` row: `board` block and `agent` block `{agent: "focused"}`.
    - `village` block: 74px.
- **Theme:** `themes/board.json`. Dark wood terminal colors (background `#1e1610`, foreground `#ecdcb8`, an earthy ANSI set), accent `#d8b25a`, and status colors working `#e9ad4c`, blocked `#e8674f`, done `#a3cc6d`, idle `#9d8762`.
- **Mod:** `mods/agent-board`, used four times with different `props`:
  - `{bar: true, skin: "medieval"}` is the bar.
  - `{skin: "medieval"}` is the columns.
  - `{village: true, skin: "medieval"}` is the strip.
  - `{menu: true}` is the Recruit popup (`openOverlay` kind `popup`).
  - `{window: address}` is the Starting window's title bar.
  - Without `skin: "medieval"`, the same mod draws a plain flat board in the theme's own colors.
- **Files in the mod:** `main.js` holds the data and behavior. `skin.js` draws the medieval look:
  - `layer()` paints gradients with `window.paint_path(rect, Background.linear_gradient(...))`.
  - `column()`, `bar()` and `village()` draw those three areas.
  - `cardTheme()` turns the theme into parchment colors.
- **`herdr` functions:** `agents`, `terminals`, `panes`, `focused`, `spaces`, `theme`, `props`, `window`, `knownAgents`, `shared` / `setShared` (key `agent-board.known`, the known agents per machine), `setAgentOrder`, `openOverlay`, `closeOverlay` and `run`. `localStorage` remembers when each agent entered its current state, for 30 days.
- **Commands:** `agent.focus`, `terminal.peek`, `tab.new {space, argv, task, name}`, `pane.close`, `tab.close {confirmed: true}`, `terminal.kill`.
- **Art:**
  - `shield.svg`, `hammer.svg` and `banner.svg`: 24px stroke emblems, tinted.
  - `px/`: pixel art with `shape-rendering="crispEdges"` at 2× scale. Villagers are a 10×14 grid in tunic colors by program: Claude terracotta `#d97757`, Codex blue `#4f7bd6`, everyone else green `#6f9b4a`. Also in `px/`: hammer, flag, building site, tree and keep.
  - The spinner, pin, git-branch, × and plus icons come from Herdr's shipped `workspace-chrome` mod.
- **Programs:** none. It reads no network and no files outside its folder.

## Watch out

- **Popup height:** a popup sizes to its content, so a `flex_1` list inside it collapses to zero height. The menu uses explicit heights: `120 + rows × 32`, with 4–6 rows guessed from the cached agent list before it opens.
- **Gradients:** these need gpui's global `window`. Import Herdr's `window` under another name (`window as appWindow`), or the gradient layer breaks.
- **Bar button:** it stops `mouse_down` from propagating. Otherwise the bar's `window_drag` swallows the click.
- **Starting agents:**
  - `agents()` lists a terminal only after it reports a status, and `program.agent` stays false until then.
  - Starting cards therefore match a list of agent keys (`claude`, `codex`, `gemini`, `opencode`, `amp`, `pi`, `cursor`, `kiro`, `droid`, `qwen`, `goose`, `aider`, `copilot`) plus every key `knownAgents()` returns.
  - They skip shells, helpers (terminals with a parent) and terminals without a `herdr.space` label.
- **Launch commands:**
  - The bar copy refreshes `knownAgents()` at start and every 60s, and the menu looks up the agent's `run` again at click time.
  - A refresh started inside the popup is cancelled when the popup closes. Without the bar's refresh, a changed launch command (a `programs.json` override) would be missed.
- **Codex colors:** Codex picks its input-box colors from the terminal background once, at startup. Codex sessions started before switching to this theme keep light-theme boxes until restarted.
- **Fonts:** Baskerville and Copperplate ship with macOS. Elsewhere they fall back to the default fonts.
- **Village size:** the village doesn't scroll. Each villager takes 25–55px, so with a few dozen agents the rightmost ones are clipped at the window's edge.
- **New tabs:** ⌘T still opens Herdr's normal new-tab menu. Only the Recruit agent button opens this popup.

## Done when

- `herdr-app check mods/agent-board` passes, and `layout.switch {name: "board"}` shows the bar, three columns, the agent pane and the village with no errors in `herdr-app status`.
- Recruit agent lists your installed agents. ↑/↓ moves the choice, and ↵ with a first message opens a tab named after it.
- That agent shows up as a card under Working with a spinning ring, and its villager hammers beside a building site.
- When the agent asks for permission, the card moves to Needs you and the villager's "!" bubble bounces.
- When it finishes, the card moves to Done with a "New" pill, and the villager carries a flag and walks.
- Clicking a card or a villager shows that agent in the right pane, and the villager stands on a gold ring.
- × then "Close?" ends the agent, and its card and villager disappear.
- A Codex terminal stuck on its hook-trust prompt shows as a Starting card with a "?" villager, and clicking it opens a window with that terminal.
