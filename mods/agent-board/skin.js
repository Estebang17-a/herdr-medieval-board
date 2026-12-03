import { div, svg, image, PathBuilder, Background } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";

export const M = {
  woodDark: "#24180e",
  wood: "#3f2a19",
  woodLight: "#5c3e25",
  gold: "#d8b25a",
  goldDim: "#8f6f37",
  goldBright: "#f2d98f",
  parch: "#efe1bd",
  parchDim: "#cdb88f",
  ink: "#2e2215",
  heading: "Copperplate",
};

const STATUS = {
  blocked: { emblem: "shield", bright: "#e8674f", banner: ["#6b2117", "#3c120c"] },
  working: { emblem: "hammer", bright: "#e9ad4c", banner: ["#6a4816", "#3b280c"] },
  done: { emblem: "banner", bright: "#a3cc6d", banner: ["#35552a", "#1e3317"] },
};

const RECT = () => PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build();

export function layer(from, to, angle = 180) {
  return window.paint_path(RECT(), Background.linear_gradient(angle, from, to)).absolute().top(0).left(0).size_full();
}

export function emblem(id, size, color) {
  return svg(`mods/agent-board/${STATUS[id].emblem}.svg`).size(size).flex_none().text_color(color);
}

export function cardTheme(t) {
  return {
    ...t,
    surface: M.parch,
    raised: "#f8eed6",
    hover: "#2e22150f",
    foreground: M.ink,
    muted: "#5c4a33",
    dim: "#8a7454",
    border: "#a88a55",
    input: "#a88a55",
    accent: "#b07d1e",
    blocked: "#a8322a",
    working: "#a8701f",
    done: "#4e7a3a",
    idle: "#8a7454",
  };
}

export function column(col, count, body) {
  const s = STATUS[col.id];
  return v_flex()
    .relative()
    .flex_1()
    .min_w(0)
    .h_full()
    .rounded(4)
    .border(2)
    .border_color(M.goldDim)
    .overflow_hidden()
    .child(layer(M.woodLight, M.woodDark))
    .child(
      h_flex()
        .relative()
        .h(44)
        .flex_none()
        .px(12)
        .gap(9)
        .items_center()
        .border_b(1)
        .border_color(M.goldDim)
        .child(layer(s.banner[0], s.banner[1]))
        .child(emblem(col.id, 17, M.goldBright))
        .child(div().font_family(M.heading).text_size(15).font_semibold().text_color(M.goldBright).child(col.label.toUpperCase()))
        .child(div().flex_1())
        .child(
          div()
            .px(8)
            .h(20)
            .flex()
            .items_center()
            .rounded(3)
            .bg("#00000059")
            .border(1)
            .border_color(M.goldDim)
            .font_family(M.heading)
            .text_size(13)
            .text_color(M.parch)
            .child(String(count)),
        ),
    )
    .child(body.relative().pt(10));
}

export function bar({ mac, counts, columns, onNew }) {
  return h_flex()
    .relative()
    .size_full()
    .pl(mac ? 84 : 16)
    .pr(14)
    .gap(12)
    .items_center()
    .border_b(2)
    .border_color(M.goldDim)
    .child(layer(M.woodLight, M.woodDark))
    .child(div().font_family(M.heading).text_size(17).font_semibold().text_color(M.goldBright).child("AGENTS"))
    .child(div().w(1).h(22).bg(M.goldDim))
    .children(
      columns.map((c) =>
        h_flex()
          .h(28)
          .px(9)
          .gap(7)
          .items_center()
          .rounded(3)
          .bg("#00000059")
          .border(1)
          .border_color(M.goldDim)
          .child(emblem(c.id, 15, STATUS[c.id].bright))
          .child(div().font_family(M.heading).text_size(15).text_color(M.parch).child(String(counts[c.id])))
          .child(div().text_size(11.5).text_color(M.parchDim).child(c.label)),
      ),
    )
    .child(div().flex_1())
    .child(div().text_size(11).text_color(M.parchDim).child("⌘⇧L switches layout"))
    .child(
      h_flex()
        .id("new-agent")
        .relative()
        .h(30)
        .px(13)
        .gap(7)
        .items_center()
        .rounded(3)
        .border(1)
        .border_color(M.goldBright)
        .overflow_hidden()
        .cursor_pointer()
        .hover((s) => s.opacity(0.9))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(onNew)
        .child(layer(M.goldBright, "#a8782c"))
        .child(svg("mods/workspace-chrome/plus.svg").size(13).flex_none().text_color(M.ink))
        .child(div().font_family(M.heading).text_size(13.5).font_semibold().text_color(M.ink).child("Recruit agent")),
    );
}

const PX = "mods/agent-board/px";
const SPRITES = new Set(["claude", "codex"]);

function bubble(text, color, from, to) {
  return div()
    .absolute()
    .left(4)
    .w(13)
    .h(14)
    .flex()
    .items_center()
    .justify_center()
    .rounded(3)
    .bg(M.parch)
    .border(1)
    .border_color(color)
    .text_size(10.5)
    .font_bold()
    .text_color(color)
    .loop("top", { from, to, period: 640 })
    .child(text);
}

function villager(v, i, selected, onPick) {
  const sprite = `${PX}/villager-${SPRITES.has(v.key) ? v.key : "other"}.svg`;
  const working = v.status === "working";
  const fresh = v.status === "done";
  const idle = v.status === "idle";
  const asking = v.status === "blocked" || v.starting;

  const body = div()
    .relative()
    .w(20)
    .h(28)
    .when(idle, (el) => el.opacity(0.72))
    .loop("top", { from: 0, to: working ? -1 : -1.5, period: working ? 420 : 760 })
    .child(image(sprite).w(20).h(28))
    .when(working, (el) => el.child(image(`${PX}/hammer.svg`).absolute().left(15).w(10).h(14).loop("top", { from: 4, to: 10, period: 420, easing: "ease-in" })))
    .when(fresh, (el) => el.child(image(`${PX}/flag.svg`).absolute().left(17).top(-4).w(10).h(20)))
    .when(asking, (el) => el.child(bubble(v.starting ? "?" : "!", v.starting ? "#a8701f" : "#a8322a", -19, -23)))
    .when(idle, (el) => el.child(div().absolute().left(14).top(-14).text_size(10).font_semibold().text_color(M.parchDim).frames(["z", "zZ", "zZz", ""], 520)));

  const walker = div()
    .relative()
    .flex_none()
    .when(fresh, (el) => el.loop("left", { from: 0, to: 26, period: 3400 + (i % 4) * 650 }))
    .when(selected, (el) => el.child(div().absolute().left(-4).top(24).w(28).h(8).rounded(14).border(1.5).border_color(M.goldBright)))
    .child(body);

  return h_flex()
    .id(`villager-${v.address}`)
    .flex_none()
    .h_full()
    .gap(2)
    .items_end()
    .pb(6)
    .cursor_pointer()
    .tooltip(`${v.name} · ${v.label}`)
    .on_click(() => onPick(v))
    .child(walker)
    .when(working, (el) => el.child(image(`${PX}/site.svg`).w(24).h(24).flex_none().ml(3)))
    .when(fresh, (el) => el.child(div().w(26).flex_none()));
}

function signpost(id, count) {
  return v_flex()
    .flex_none()
    .h_full()
    .justify_end()
    .items_center()
    .pb(6)
    .child(
      h_flex()
        .h(17)
        .px(5)
        .gap(4)
        .items_center()
        .rounded(2)
        .bg(M.parch)
        .border(1)
        .border_color(M.goldDim)
        .child(emblem(id, 11, M.ink))
        .child(div().font_family(M.heading).text_size(11).text_color(M.ink).child(String(count))),
    )
    .child(div().w(2).h(10).bg("#7a5230"));
}

export function village({ groups, shown, onPick }) {
  let n = 0;
  return h_flex()
    .relative()
    .size_full()
    .overflow_hidden()
    .border_t(2)
    .border_color(M.goldDim)
    .child(layer("#5f7a3a", "#3d5226"))
    .child(div().absolute().left(0).bottom(0).w_full().h(8).bg("#4a3a22"))
    .child(
      h_flex()
        .relative()
        .size_full()
        .px(16)
        .gap(14)
        .items_end()
        .child(v_flex().flex_none().h_full().justify_end().pb(5).child(image(`${PX}/keep.svg`).w(30).h(35)))
        .children(
          groups.flatMap((g) => [
            signpost(g.id, g.members.length),
            ...g.members.map((v) => villager(v, n++, v.address === shown, onPick)),
          ]),
        )
        .child(div().flex_1())
        .children([0, 1, 2].map((k) => v_flex().flex_none().h_full().justify_end().pb(6).child(image(`${PX}/tree.svg`).w(k === 1 ? 26 : 20).h(k === 1 ? 26 : 20)))),
    );
}
