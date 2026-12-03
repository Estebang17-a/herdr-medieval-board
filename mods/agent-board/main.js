import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { agents, terminals, panes, focused, spaces, run, theme, props, setAgentOrder, window as appWindow, knownAgents, shared, setShared, openOverlay, closeOverlay } from "herdr";
import { cardTheme, column as skinColumn, bar as skinBar, village as skinVillage } from "./skin.js";

const medieval = () => props()?.skin === "medieval";

const KNOWN = "agent-board.known";
const MENU_ROWS = 6;
const AGENT_KEYS = ["claude", "codex", "gemini", "opencode", "amp", "pi", "cursor", "kiro", "droid", "qwen", "goose", "aider", "copilot"];
const menuHeight = (rows) => 120 + rows * 32;

function menuRowsGuess() {
  const space = spaces().find((s) => s.active);
  const known = shared(KNOWN)?.[space?.machine ?? ""] ?? [];
  const count = known.filter((a) => a.installed).length + Math.min(2, known.filter((a) => !a.installed).length);
  return Math.min(MENU_ROWS, Math.max(4, count));
}

const RANK = { blocked: 3, working: 2, done: 1, idle: 1 };

const COLUMNS = [
  { id: "blocked", label: "Needs you", empty: "Nothing is waiting on you." },
  { id: "working", label: "Working", empty: "No agent is working." },
  { id: "done", label: "Done", empty: "Finished agents land here." },
];

const columnOf = (rank) => (rank >= 3 ? "blocked" : rank === 2 ? "working" : "done");

const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]️?(?=\s)|(?!(?:\p{Emoji}️|[#*]⃣))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

const kidStatus = (k, listed) => {
  if (listed.has(k.address)) return listed.get(k.address);
  const s = k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

function closeAgent(address, pane, tab) {
  const tabInfo = tab ? spaces().flatMap((s) => s.tabs).find((tb) => tb.id === tab) : null;
  if (pane && tabInfo && tabInfo.panes > 1) run("pane.close", { pane });
  else if (tabInfo) run("tab.close", { id: tab, confirmed: true });
  else run("terminal.kill", { terminal: address });
}

function openStarting(term) {
  openOverlay({
    kind: "window",
    key: `agent-board-${term.address}`,
    width: 820,
    height: 520,
    layout: {
      type: "column",
      children: [
        { type: "block", size: { px: 34 }, content: { mod: "agent-board", props: { window: term.address } } },
        { type: "block", content: { terminal: term.address } },
      ],
    },
  });
}

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

export default class AgentBoard extends View {
  init(_props, cx) {
    if (props()?.menu) return this.initMenu(cx);
    try { this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}"); } catch { this.changed = {}; }
    if (!this.changed || typeof this.changed !== "object" || Array.isArray(this.changed)) this.changed = {};
    this.agentKeys = new Set(AGENT_KEYS);
    for (const list of Object.values(shared(KNOWN) ?? {})) for (const a of list ?? []) this.agentKeys.add(a.key);
    if (props()?.bar) {
      this.refreshKnown(cx);
      cx.timer.every(60000, (cx) => this.refreshKnown(cx));
    }
    cx.timer.every(30000, (cx) => {
      if (appWindow()?.visible === false) return;
      cx.notify();
    });
  }

  refreshKnown(cx) {
    cx.spawn(async (cx) => {
      try {
        const list = await knownAgents();
        for (const a of list) this.agentKeys.add(a.key);
        const all = shared(KNOWN) ?? {};
        if (JSON.stringify(all[""]) !== JSON.stringify(list)) setShared(KNOWN, { ...all, "": list });
        cx.notify();
      } catch {}
    });
  }

  initMenu(cx) {
    const space = spaces().find((s) => s.active);
    this.space = space ?? null;
    const where = space?.machine ?? "";
    this.known = shared(KNOWN)?.[where] ?? [];
    this.pick = 0;
    this.task = "";
    this.input = InputState.new({ placeholder: "First message (optional)" });
    this.input.on("change", (_e, cx) => { this.task = this.input.value(); cx.notify(); });
    this.input.on("submit", () => this.start(this.installed()[this.pick]));
    this.input.focus();
    cx.timer.after(400, () => this.input.focus());
    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      try {
        this.known = await knownAgents({ on: space?.machine ?? null });
        setShared(KNOWN, { ...(shared(KNOWN) ?? {}), [where]: this.known });
      } catch {
        this.failed = true;
      }
      cx.notify();
    });
  }

  installed() {
    return (this.known ?? []).filter((a) => a.installed);
  }

  start(agent) {
    if (!agent) return;
    const task = this.task.trim();
    const latest = (shared(KNOWN)?.[this.space?.machine ?? ""] ?? []).find((a) => a.key === agent.key);
    closeOverlay(props().overlay);
    const args = { space: this.space?.id, argv: latest?.run ?? agent.run };
    if (task) {
      args.task = task;
      args.name = task.length > 40 ? `${task.slice(0, 39).trimEnd()}…` : task;
    }
    run("tab.new", args);
  }

  menuKey(e, cx) {
    const count = this.installed().length;
    if (e.key === "escape") {
      closeOverlay(props().overlay);
      cx.stop_propagation();
    } else if (e.key === "down" && count) {
      this.pick = (this.pick + 1) % count;
      cx.stop_propagation();
      cx.notify();
    } else if (e.key === "up" && count) {
      this.pick = (this.pick - 1 + count) % count;
      cx.stop_propagation();
      cx.notify();
    }
  }

  menu(t) {
    const choices = this.installed();
    const missing = (this.known ?? []).filter((a) => !a.installed).slice(0, 2);
    const where = this.space ? `in ${this.space.name}${this.space.machine ? ` · ${this.space.machine}` : ""}` : "in a new space";
    const row = (a, i, enabled) =>
      h_flex()
        .id(`start-${a.key}`)
        .h(32)
        .px(9)
        .gap(10)
        .flex_none()
        .rounded(7)
        .items_center()
        .text_color(enabled ? t.foreground : t.dim)
        .when(enabled && i === this.pick, (el) => el.bg(t.selected))
        .when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click(() => this.start(a)))
        .child(icon(a, 15, enabled ? t.foreground : t.dim) ?? div().w(15))
        .child(div().flex_1().min_w(0).truncate().child(a.name))
        .child(div().text_size(11).text_color(t.dim).child(enabled ? (i === this.pick ? "↵" : "") : "not installed"));
    const rows = Math.min(MENU_ROWS, Math.max(1, choices.length + (this.failed ? 0 : missing.length)));
    return v_flex()
      .id("new-agent-menu")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.menuKey(e, cx))
      .w_full()
      .h(menuHeight(rows))
      .flex_none()
      .p(8)
      .gap(8)
      .bg(t.popover)
      .text_size(12.8)
      .text_color(t.foreground)
      .child(
        h_flex()
          .px(4)
          .pt(2)
          .gap(6)
          .items_center()
          .child(div().text_size(13).font_semibold().child("New agent"))
          .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(where)),
      )
      .child(Input.new(this.input).h(34).px(10).rounded(8).border_1().border_color(t.accent).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(
        v_flex()
          .id("agent-choices")
          .h(rows * 32)
          .flex_none()
          .overflow_y_scrollbar()
          .children(choices.map((a, i) => row(a, i, true)))
          .children(this.failed ? [] : missing.map((a, i) => row(a, i, false)))
          .when(choices.length === 0, (el) =>
            el.child(div().px(9).py(6).text_color(t.dim).child(this.failed ? "Could not check installed agents." : "Checking installed agents…")),
          ),
      )
      .child(div().px(4).text_size(11).text_color(t.dim).child("↑↓ to choose · ↵ to start · Esc to close"));
  }

  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      if (this.changed[a.address]?.s === s) continue;
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    if (!dirty) return;
    const listed = new Set(list.map((a) => a.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    try { localStorage.setItem("changed", JSON.stringify(this.changed)); } catch {}
  }

  since(a) {
    return this.changed[a.address]?.at ?? 0;
  }

  helpers(all, addr) {
    return all.filter((k) => k.parent === addr && k.state === "live");
  }

  board() {
    const list = agents();
    const all = terminals();
    const listed = new Map(list.map((a) => [a.address, a.status]));
    const now = Date.now();
    this.track(list, now);

    const nested = new Set(list.flatMap((a) => this.helpers(all, a.address).map((k) => k.address)));
    const top = list.filter((a) => a.pinned || !nested.has(a.address));

    const cards = top.map((a) => {
      const kids = this.helpers(all, a.address);
      const kidRanks = kids.map((k) => {
        const s = kidStatus(k, listed);
        return RANK[s === "done" ? "idle" : s] ?? 0;
      });
      const rank = Math.max(RANK[a.status] ?? 1, ...kidRanks);
      return { a, kids, column: columnOf(rank) };
    });

    const byColumn = Object.fromEntries(COLUMNS.map((c) => [c.id, []]));
    for (const card of cards) byColumn[card.column].push(card);

    const oldestFirst = (x, y) => Number(y.a.pinned) - Number(x.a.pinned) || this.since(x.a) - this.since(y.a) || x.a.seq - y.a.seq;
    const newestFirst = (x, y) =>
      Number(y.a.pinned) - Number(x.a.pinned) ||
      Number(y.a.status === "done") - Number(x.a.status === "done") ||
      this.since(y.a) - this.since(x.a) ||
      y.a.seq - x.a.seq;
    byColumn.blocked.sort(oldestFirst);
    byColumn.working.sort(oldestFirst);
    byColumn.done.sort(newestFirst);

    for (const list of Object.values(shared(KNOWN) ?? {})) for (const a of list ?? []) this.agentKeys.add(a.key);
    const starting = all
      .filter((term) => term.state === "live" && !listed.has(term.address) && !term.parent && term.labels?.["herdr.space"] && !term.program?.shell && (term.program?.agent || this.agentKeys.has(term.program?.key)))
      .sort((x, y) => (x.created_ms ?? 0) - (y.created_ms ?? 0));

    setAgentOrder(COLUMNS.flatMap((c) => byColumn[c.id].map((card) => card.a.address)));
    const counts = Object.fromEntries(COLUMNS.map((c) => [c.id, byColumn[c.id].length + (c.id === "blocked" ? starting.length : 0)]));
    return { byColumn, starting, counts, listed, now, total: cards.length + starting.length };
  }

  statusMark(t, status) {
    if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900);
    if (status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    if (status === "done") return div().flex_none().px(6).h(18).rounded(5).bg(t.done + "26").text_size(10.5).font_semibold().text_color(t.done).flex().items_center().child("New");
    return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
  }

  dot(t, status) {
    if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(10).flex_none().text_color(t.working).spin(900);
    if (status === "idle") return div().size(7).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).flex_none().rounded(4).bg(t[status] ?? t.dim);
  }

  helperRow(t, k, listed) {
    const st = kidStatus(k, listed);
    const pic = icon(k.program, 12, t.muted);
    const kept = listed.has(k.address);
    return h_flex()
      .id(`helper-${k.address}`)
      .h(22)
      .px(6)
      .gap(6)
      .items_center()
      .rounded(6)
      .text_size(11.5)
      .text_color(t.muted)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(kept ? "agent.focus" : "terminal.peek", { terminal: k.address });
      })
      .child(div().text_color(t.dim).child("↳"))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_1().min_w(0).truncate().child(k.name || k.template || k.program?.name || k.address))
      .child(this.dot(t, st));
  }

  card(t, { a, kids }, ctx) {
    const pane = ctx.panes.get(a.pane);
    const selected = a.address === ctx.shown;
    const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
    const title = clean(a.title);
    const tab = /^\d+$/.test(a.tab_name ?? "") ? null : a.tab_name;
    const headline = a.pane_name || tab || a.space_name || a.program?.name || a.address;
    const context = headline === a.space_name ? null : a.space_name;
    const body = title && title !== headline && title !== a.program?.name && title.toLowerCase() !== a.program?.key ? title : null;
    const when = this.since(a);
    const quiet = a.status === "idle";
    const edge = selected ? t.accent : a.status === "blocked" ? t.blocked + "80" : t.border;
    const pic = icon(a.program, 16, t.foreground);

    return v_flex()
      .id(`card-${a.address}`)
      .w_full()
      .flex_none()
      .p(10)
      .gap(6)
      .rounded(10)
      .bg(selected ? t.raised : t.surface)
      .border(1)
      .border_color(edge)
      .cursor_pointer()
      .hover((s) => s.bg(t.raised))
      .on_hover((on, cx) => this.hoverCard(a.address, on, cx))
      .on_click(() => run("agent.focus", { terminal: a.address }))
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .when(Boolean(pic), (el) => el.child(pic))
          .child(div().flex_1().min_w(0).truncate().text_size(13).font_medium().text_color(quiet ? t.muted : t.foreground).child(headline))
          .when(a.pinned, (el) => el.child(svg("mods/workspace-chrome/pin.svg").size(11).flex_none().text_color(t.dim)))
          .when(Boolean(when), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(ctx.now - when))))
          .child(this.statusMark(t, a.status))
          .when(this.hovered === a.address || this.confirming === a.address, (el) => el.child(this.closeButton(t, a.address, a.pane, a.tab))),
      )
      .when(Boolean(body), (el) =>
        el.child(div().w_full().max_h(36).overflow_hidden().whitespace_normal().text_size(12.5).text_color(quiet ? t.dim : t.muted).child(body)),
      )
      .child(
        h_flex()
          .gap(6)
          .items_center()
          .text_size(11)
          .text_color(t.dim)
          .when(Boolean(context), (el) => el.child(div().flex_none().max_w(140).truncate().child(context)))
          .when(Boolean(pane?.branch), (el) =>
            el
              .child(svg("mods/workspace-chrome/git-branch.svg").size(11).flex_none())
              .child(div().flex_1().min_w(0).truncate().child(pane.branch)),
          )
          .when(!pane?.branch, (el) => el.child(div().flex_1()))
          .when(Boolean(machine), (el) => el.child(div().flex_none().child(machine))),
      )
      .when(kids.length > 0, (el) =>
        el.child(v_flex().pt(2).gap(1).children(kids.slice(0, 4).map((k) => this.helperRow(t, k, ctx.listed))))
          .when(kids.length > 4, (el) => el.child(div().px(6).text_size(11).text_color(t.dim).child(`+${kids.length - 4} more`))),
      );
  }

  hoverCard(address, on, cx) {
    if (on) this.hovered = address;
    else if (this.hovered === address) {
      this.hovered = null;
      if (this.confirming === address) this.confirming = null;
    }
    cx.notify();
  }

  closeButton(t, address, pane, tab) {
    const confirming = this.confirming === address;
    return div()
      .id(`close-${address}`)
      .flex_none()
      .h(20)
      .px(confirming ? 7 : 3)
      .flex()
      .items_center()
      .rounded(5)
      .cursor_pointer()
      .when(confirming, (el) => el.bg(t.blocked).text_color("#ffffff").text_size(11).font_semibold().child("Close?"))
      .when(!confirming, (el) => el.text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.blocked)).child(svg("mods/workspace-chrome/x.svg").size(13)))
      .tooltip(confirming ? "Click again to end this agent" : "Close agent")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => {
        cx.stop_propagation();
        if (!confirming) {
          this.confirming = address;
          cx.notify();
          return;
        }
        this.confirming = null;
        this.hovered = null;
        closeAgent(address, pane, tab);
        cx.notify();
      });
  }

  startingCard(t, term, ctx) {
    const space = ctx.spaces.find((s) => s.id === term.labels?.["herdr.space"]);
    const tab = space?.tabs.find((tb) => tb.id === term.labels?.["herdr.tab"]);
    const tabName = tab && !/^\d+$/.test(tab.name) ? tab.name : null;
    const headline = tabName || term.program?.name || term.address;
    const pic = icon(term.program, 16, t.foreground);
    return v_flex()
      .id(`starting-${term.address}`)
      .w_full()
      .flex_none()
      .p(10)
      .gap(6)
      .rounded(10)
      .bg(t.surface)
      .border(1)
      .border_color(t.blocked + "80")
      .cursor_pointer()
      .hover((s) => s.bg(t.raised))
      .on_hover((on, cx) => this.hoverCard(term.address, on, cx))
      .on_click(() => openStarting(term))
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .when(Boolean(pic), (el) => el.child(pic))
          .child(div().flex_1().min_w(0).truncate().text_size(13).font_medium().text_color(t.foreground).child(headline))
          .when(Boolean(term.created_ms), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(ctx.now - term.created_ms))))
          .child(div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Starting"))
          .when(this.hovered === term.address || this.confirming === term.address, (el) =>
            el.child(this.closeButton(t, term.address, ctx.paneOf.get(term.address)?.pane ?? null, term.labels?.["herdr.tab"] ?? null)),
          ),
      )
      .child(div().w_full().whitespace_normal().text_size(12.5).text_color(t.muted).child(`${term.program?.name ?? "This agent"} hasn't reported a status yet. It may be waiting on a startup prompt: click to open it.`))
      .when(Boolean(space), (el) => el.child(div().text_size(11).text_color(t.dim).child(space.name)));
  }

  windowBar(t) {
    const term = terminals().find((x) => x.address === props().window);
    const pic = icon(term?.program, 14, t.foreground);
    return h_flex()
      .size_full()
      .px(12)
      .gap(8)
      .items_center()
      .bg(t.chrome)
      .border_b(1)
      .border_color(t.border)
      .text_size(12.5)
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_1().min_w(0).truncate().font_medium().text_color(t.foreground).child(`${term?.program?.name ?? "Terminal"} · ${props().window}`))
      .child(
        div()
          .id("window-close")
          .p(3)
          .rounded(5)
          .text_color(t.dim)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(() => closeOverlay(props().overlay))
          .child(svg("mods/workspace-chrome/x.svg").size(13)),
      );
  }

  column(t, col, cards, ctx, extra = []) {
    const color = t[col.id] ?? t.dim;
    if (medieval()) {
      const ct = cardTheme(t);
      const body = v_flex()
        .id(`col-${col.id}`)
        .flex_1()
        .min_h(0)
        .px(8)
        .pb(8)
        .gap(8)
        .overflow_y_scrollbar()
        .when(cards.length + extra.length === 0, (el) => el.child(div().px(6).pt(4).text_size(12.5).text_color("#cdb88f").child(col.empty)))
        .children(extra.map((term) => this.startingCard(ct, term, ctx)))
        .children(cards.map((c) => this.card(ct, c, ctx)));
      return skinColumn(col, cards.length + extra.length, body);
    }
    return v_flex()
      .flex_1()
      .min_w(0)
      .h_full()
      .rounded(12)
      .bg(t.chrome)
      .border(1)
      .border_color(t.border)
      .child(
        h_flex()
          .h(40)
          .flex_none()
          .px(14)
          .gap(8)
          .items_center()
          .child(div().size(8).flex_none().rounded(4).bg(color))
          .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child(col.label))
          .child(div().text_size(12).text_color(t.dim).child(String(cards.length + extra.length))),
      )
      .child(
        v_flex()
          .id(`col-${col.id}`)
          .flex_1()
          .min_h(0)
          .px(8)
          .pb(8)
          .gap(8)
          .overflow_y_scrollbar()
          .when(cards.length + extra.length === 0, (el) => el.child(div().px(6).pt(4).text_size(12).text_color(t.dim).child(col.empty)))
          .children(extra.map((term) => this.startingCard(t, term, ctx)))
          .children(cards.map((c) => this.card(t, c, ctx))),
      );
  }

  village(data) {
    const label = (a) => {
      const tab = /^\d+$/.test(a.tab_name ?? "") ? null : a.tab_name;
      return a.pane_name || tab || clean(a.title) || a.space_name || a.address;
    };
    const fromAgent = (card) => ({ address: card.a.address, key: card.a.program?.key, name: card.a.program?.name ?? "Agent", label: label(card.a), status: card.a.status, starting: false });
    const fromStarting = (term) => ({ address: term.address, key: term.program?.key, name: term.program?.name ?? "Agent", label: "starting", status: "blocked", starting: true, term });
    const groups = [
      { id: "blocked", members: [...data.starting.map(fromStarting), ...data.byColumn.blocked.map(fromAgent)] },
      { id: "working", members: data.byColumn.working.map(fromAgent) },
      { id: "done", members: data.byColumn.done.map(fromAgent) },
    ];
    return skinVillage({
      groups,
      shown: focused()?.agent ?? null,
      onPick: (v) => (v.starting ? openStarting(v.term) : run("agent.focus", { terminal: v.address })),
    });
  }

  bar(t, data) {
    const mac = appWindow()?.platform === "macos";
    const onNew = () => openOverlay({ mod: "agent-board", kind: "popup", width: 320, height: menuHeight(menuRowsGuess()), props: { menu: true, skin: props()?.skin ?? null } });
    if (medieval()) return skinBar({ mac, counts: data.counts, columns: COLUMNS, onNew });
    return h_flex()
      .size_full()
      .pl(mac ? 84 : 16)
      .pr(16)
      .gap(16)
      .items_center()
      .bg(t.chrome)
      .border_b(1)
      .border_color(t.border)
      .child(div().text_size(13).font_semibold().text_color(t.foreground).child("Agents"))
      .children(
        COLUMNS.map((c) =>
          h_flex()
            .gap(6)
            .items_center()
            .text_size(12)
            .child(div().size(7).rounded(4).bg(t[c.id] ?? t.dim))
            .child(div().text_color(t.muted).child(c.label))
            .child(div().text_color(t.dim).child(String(data.counts[c.id]))),
        ),
      )
      .child(div().flex_1())
      .child(div().text_size(11).text_color(t.dim).child("⌘⇧L switches layout"))
      .child(
        h_flex()
          .id("new-agent")
          .h(28)
          .px(11)
          .gap(6)
          .items_center()
          .rounded(7)
          .bg(t.solid)
          .text_color(t.solid_foreground)
          .text_size(12.5)
          .font_medium()
          .cursor_pointer()
          .hover((s) => s.opacity(0.88))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(onNew)
          .child(svg("mods/workspace-chrome/plus.svg").size(13).flex_none())
          .child("New agent"),
      );
  }

  render() {
    const t = theme();
    if (props()?.menu) return this.menu(t);
    if (props()?.window) return this.windowBar(t);
    const data = this.board();
    if (props()?.bar) return this.bar(t, data);
    if (props()?.village) return this.village(data);

    const paneList = panes();
    const ctx = {
      now: data.now,
      listed: data.listed,
      shown: focused()?.agent ?? null,
      panes: new Map(paneList.map((p) => [p.pane, p])),
      paneOf: new Map(paneList.filter((p) => p.terminal).map((p) => [p.terminal, p])),
      spaces: spaces(),
    };

    if (data.total === 0) {
      return v_flex()
        .size_full()
        .items_center()
        .justify_center()
        .gap(6)
        .child(div().text_size(14).font_medium().text_color(t.foreground).child("No agents yet"))
        .child(div().text_size(12).text_color(t.dim).child("Start one with New agent, top right."));
    }

    return h_flex()
      .size_full()
      .gap(medieval() ? 12 : 10)
      .children(COLUMNS.map((c) => this.column(t, c, data.byColumn[c.id], ctx, c.id === "blocked" ? data.starting : [])));
  }
}
