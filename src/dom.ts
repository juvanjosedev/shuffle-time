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
