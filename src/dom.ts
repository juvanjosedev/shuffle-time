import { type Card, KINDS } from "./game";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function face(card: Card): HTMLElement {
  return el(
    "div",
    { className: `face front ${card.kind}`, title: card.text },
    el("strong", { textContent: card.name, className: card.name.length > 28 ? "long" : "" }),
    el("p", { textContent: card.text, className: card.text.length > 95 ? "longer" : card.text.length > 50 ? "long" : "" }),
    el("small", { textContent: `${KINDS[card.kind].symbol} ${KINDS[card.kind].short}` }),
  );
}

/** Lista "Quem escolhe": todos ou um jogador da sala. */
export function chooserSelect(
  players: { id: string; name: string }[],
  current: string,
  onchange: (id: string) => void,
): HTMLElement {
  const select = el("select", {}, el("option", { value: "", textContent: "Todos os jogadores" }));
  select.append(...players.map((p) => el("option", { value: p.id, textContent: p.name })));
  select.value = players.some((p) => p.id === current) ? current : "";
  select.onchange = () => onchange(select.value);
  return el("label", { className: "row chooser" }, "Quem escolhe", select);
}

/** Lista "Quantas cartas" que cada jogador pode pegar. */
export function picksSelect(max: number, current: number, onchange: (count: number) => void): HTMLElement {
  const select = el("select", {});
  for (let n = 1; n <= max; n++) select.append(el("option", { value: String(n), textContent: String(n) }));
  select.value = String(Math.min(current, max));
  select.onchange = () => onchange(Number(select.value));
  return el("label", { className: "row chooser" }, "Quantas cartas", select);
}
