import { describe, expect, it } from "vitest";
import { DEFAULT_DECK, DEFAULT_SETTINGS } from "../src/deck";
import { type Actor, type Card, type Game, applySwaps, createGame, finish, openPicks, pick, picksLeft, setChooser, setPicks, startShuffle } from "../src/game";

const gm: Actor = { id: "gm", name: "Mestre", role: "GM" };
const ana: Actor = { id: "a", name: "Ana", role: "PLAYER" };
const beto: Actor = { id: "b", name: "Beto", role: "PLAYER" };
const all = [gm, ana, beto];
const card = (name: string, kind: Card["kind"] = "recompensa"): Card => ({ name, kind, text: "" });

function ready(secret: Card[]): Game {
  const game = openPicks(startShuffle(createGame(secret, { ...DEFAULT_SETTINGS, cards: secret.length })));
  return { ...game, secret };
}

describe("rodada", () => {
  it("sorteia a quantidade pedida sem revelar as posições no estado público", () => {
    const game = createGame(DEFAULT_DECK, { ...DEFAULT_SETTINGS, cards: 4 });
    expect(game.round.shown).toHaveLength(4);
    expect(game.round.layout).toBeUndefined();
    expect([...game.secret].sort((a, b) => a.name.localeCompare(b.name))).toEqual(
      [...game.round.shown].sort((a, b) => a.name.localeCompare(b.name)),
    );
  });

  it("o resultado é exatamente o das trocas mostradas", () => {
    const game = startShuffle(createGame(DEFAULT_DECK, { ...DEFAULT_SETTINGS, cards: 6 }));
    expect(game.round.swaps?.length).toBeGreaterThan(0);
    expect(applySwaps(game.round.shown, game.round.swaps!)).toEqual(game.secret);
    expect(openPicks(game).round.swaps).toBeUndefined();
  });

  it("mantém entre 2 e 6 cartas e inclui as marcadas pelo mestre", () => {
    const deck = DEFAULT_DECK.map((c, i) => ({ ...c, pinned: i === 7 || i === 8 }));
    for (let i = 0; i < 30; i++) {
      const names = createGame(deck, { ...DEFAULT_SETTINGS, cards: 3 }).round.shown.map((c) => c.name);
      expect(names).toEqual(expect.arrayContaining([deck[7].name, deck[8].name]));
    }
    expect(createGame(deck, { ...DEFAULT_SETTINGS, cards: 20 }).round.shown).toHaveLength(6);
    expect(createGame(deck, { ...DEFAULT_SETTINGS, cards: 0 }).round.shown).toHaveLength(2);
  });

  it("só aceita escolhas depois de embaralhar", () => {
    const game = createGame(DEFAULT_DECK, DEFAULT_SETTINGS);
    expect(pick(game, 0, ana, all)).toBe(game);
  });

  it("limita escolhas, posições repetidas e o mestre", () => {
    const first = pick(ready([card("1"), card("2"), card("3")]), 0, ana, all);
    expect(first.round.picks[0].name).toBe("Ana");
    expect(pick(first, 1, ana, all)).toBe(first);
    expect(pick(first, 0, beto, all)).toBe(first);
    expect(pick(first, 1, gm, all)).toBe(first);
    expect(pick(first, 9, beto, all)).toBe(first);
  });

  it("termina quando ninguém mais pode escolher e revela o resto", () => {
    const secret = [card("1"), card("2"), card("3")];
    const done = pick(pick(ready(secret), 0, ana, all), 1, beto, all);
    expect(done.round.phase).toBe("done");
    expect(done.round.layout).toEqual(secret);
  });

  it("carta de sorte dá mais uma escolha", () => {
    const game = pick(ready([card("s", "sorte"), card("2"), card("3")]), 0, ana, all);
    expect(picksLeft(game.round, ana)).toBe(1);
  });

  it("só o jogador escolhido pega, e o mestre pode passar a vez", () => {
    const only = setChooser(ready([card("1"), card("2"), card("3")]), ana);
    expect(pick(only, 0, beto, all)).toBe(only);
    const first = pick(only, 0, ana, all);
    expect(first.round.phase).toBe("pick");
    const second = pick(setChooser(first, beto), 1, beto, all);
    expect(Object.values(second.round.picks).map((p) => p.name)).toEqual(["Ana", "Beto"]);
    expect(setChooser(first, null).round.chooser).toBeUndefined();
  });

  it("o mestre define quantas cartas cada um pega", () => {
    const two = setPicks(ready([card("1"), card("2"), card("3"), card("4")]), 2);
    const first = pick(two, 0, ana, all);
    expect(picksLeft(first.round, ana)).toBe(1);
    const second = pick(first, 1, ana, all);
    expect(picksLeft(second.round, ana)).toBe(0);
    expect(pick(second, 2, ana, all)).toBe(second);
    expect(setPicks(two, 99).round.settings.picks).toBe(4);
    expect(setPicks(two, 0).round.settings.picks).toBe(1);
  });

  it("o mestre pode encerrar antes", () => {
    expect(finish(ready([card("1"), card("2")])).round.phase).toBe("done");
  });
});
