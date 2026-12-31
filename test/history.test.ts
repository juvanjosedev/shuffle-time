import { describe, expect, it } from "vitest";
import type { Actor, Round } from "../src/game";
import { HISTORY_LIMIT, merge } from "../src/history";

const gm: Actor = { id: "gm", name: "Mestre", role: "GM" };
const ana: Actor = { id: "a", name: "Ana", role: "PLAYER" };
const card = (name: string) => ({ name, text: "", kind: "recompensa" as const });
const round = (id: string) =>
  ({ id, picks: { 0: { by: "a", name: "Ana", card: card("Poção") }, 1: { by: "b", name: "Beto", card: card("Ouro") } } }) as unknown as Round;

describe("histórico", () => {
  it("o mestre vê todos e o jogador só o que é dele", () => {
    expect(merge([], round("r1"), gm, 1).map((e) => e.player)).toEqual(["Ana", "Beto"]);
    expect(merge([], round("r1"), ana, 1).map((e) => e.card.name)).toEqual(["Poção"]);
  });

  it("não repete a mesma carta e põe as novas na frente", () => {
    const first = merge([], round("r1"), ana, 1);
    expect(merge(first, round("r1"), ana, 2)).toBe(first);
    expect(merge(first, null, ana, 2)).toBe(first);
    expect(merge(first, round("r2"), ana, 3).map((e) => e.at)).toEqual([3, 1]);
  });

  it("tem um limite de tamanho", () => {
    let entries = merge([], round("r0"), ana, 0);
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) entries = merge(entries, round(`r${i}`), ana, i);
    expect(entries).toHaveLength(HISTORY_LIMIT);
  });
});
