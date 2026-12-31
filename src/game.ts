// Regras do jogo, sem nada de Owlbear ou DOM.

export const KINDS = {
  recompensa: { label: "Recompensa", short: "Recompensa", symbol: "◆" },
  bencao: { label: "Bênção", short: "Bênção", symbol: "✦" },
  maldicao: { label: "Maldição", short: "Maldição", symbol: "☾" },
  sorte: { label: "Sorte (+1 escolha)", short: "Sorte +1", symbol: "❂" },
} as const;

export type Kind = keyof typeof KINDS;

export interface Card {
  name: string;
  text: string;
  kind: Kind;
  /** O mestre quer esta recompensa garantida na próxima rodada. */
  pinned?: boolean;
}

export const SPEEDS = {
  facil: { label: "Fácil", swaps: 5, ms: 700 },
  normal: { label: "Normal", swaps: 9, ms: 470 },
  dificil: { label: "Difícil", swaps: 15, ms: 300 },
} as const;

/** Tempo para as cartas virarem antes de começarem a andar. */
export const FLIP_MS = 700;

export type Swap = [number, number];

export interface Settings {
  cards: number;
  speed: keyof typeof SPEEDS;
  /** Quantas cartas cada jogador pode pegar (a carta de sorte soma mais). */
  picks: number;
  gmPicks: boolean;
}

export interface Pick {
  card: Card;
  by: string;
  name: string;
}

export type Phase = "reveal" | "shuffle" | "pick" | "done";

/** Estado público: é o que todos os clientes enxergam. */
export interface Round {
  id: string;
  phase: Phase;
  settings: Settings;
  /** Cartas na posição em que aparecem abertas, antes de embaralhar. */
  shown: Card[];
  /** Cartas já viradas, por posição na mesa. */
  picks: Record<number, Pick>;
  /** Se definido, só este jogador pode pegar carta agora. */
  chooser?: { id: string; name: string };
  /** Trocas de lugar, publicadas só enquanto as cartas se movem. */
  swaps?: Swap[];
  /** Preenchido só no fim: o que havia em cada posição. */
  layout?: Card[];
}

/** `secret` e `swaps` ficam no navegador do mestre até a hora de usar. */
export interface Game {
  round: Round;
  secret: Card[];
  swaps: Swap[];
}

export interface Actor {
  id: string;
  name: string;
  role: "GM" | "PLAYER";
}

export const LIMITS = { minCards: 2, maxCards: 6, name: 90, text: 140 };

type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n) || min));

export function makeSwaps(cards: number, total: number, random: Random = Math.random): Swap[] {
  const swaps: Swap[] = [];
  let previous = "";
  while (swaps.length < total) {
    const a = Math.floor(random() * cards);
    const b = (a + 1 + Math.floor(random() * (cards - 1))) % cards;
    // Repetir a mesma troca só desfaz a anterior (inevitável com 2 cartas).
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
    if (cards > 2 && key === previous) continue;
    previous = key;
    swaps.push([a, b]);
  }
  return swaps;
}

export function applySwaps<T>(items: readonly T[], swaps: readonly Swap[]): T[] {
  const out = [...items];
  for (const [a, b] of swaps) [out[a], out[b]] = [out[b], out[a]];
  return out;
}

export const shuffleDuration = (round: Round) => FLIP_MS + SPEEDS[round.settings.speed].swaps * SPEEDS[round.settings.speed].ms;

export function createGame(deck: readonly Card[], settings: Settings, random: Random = Math.random): Game {
  if (deck.length < LIMITS.minCards) throw new Error("O baralho precisa de pelo menos 2 cartas.");
  const count = clamp(settings.cards, LIMITS.minCards, Math.min(LIMITS.maxCards, deck.length));
  const speed = SPEEDS[settings.speed] ? settings.speed : "normal";
  // As fixadas entram primeiro; o resto das vagas é sorteado.
  const chosen = [...shuffle(deck.filter((c) => c.pinned), random), ...shuffle(deck.filter((c) => !c.pinned), random)];
  const shown = shuffle(chosen.slice(0, count), random).map((c) => ({
    kind: c.kind,
    name: c.name.slice(0, LIMITS.name),
    text: c.text.slice(0, LIMITS.text),
  }));
  const swaps = makeSwaps(count, SPEEDS[speed].swaps, random);
  return {
    round: {
      id: `${Date.now().toString(36)}-${Math.floor(random() * 1e6).toString(36)}`,
      phase: "reveal",
      settings: { ...settings, cards: count, speed, picks: clamp(settings.picks ?? 1, 1, count) },
      shown,
      picks: {},
    },
    secret: applySwaps(shown, swaps),
    swaps,
  };
}

export function picksLeft(round: Round, actor: Actor): number {
  if (round.chooser) {
    if (actor.id !== round.chooser.id) return 0;
  } else if (actor.role === "GM" && !round.settings.gmPicks) return 0;
  const mine = Object.values(round.picks).filter((p) => p.by === actor.id);
  const bonus = mine.filter((p) => p.card.kind === "sorte").length;
  return Math.max(0, (round.settings.picks ?? 1) + bonus - mine.length);
}

export function startShuffle(game: Game): Game {
  if (game.round.phase !== "reveal") return game;
  return { ...game, round: { ...game.round, phase: "shuffle", swaps: game.swaps } };
}

export function openPicks(game: Game): Game {
  if (game.round.phase !== "shuffle") return game;
  const { swaps: _, ...round } = game.round;
  return { ...game, round: { ...round, phase: "pick" } };
}

export function finish(game: Game): Game {
  const { swaps: _, ...round } = game.round;
  return { ...game, round: { ...round, phase: "done", layout: game.secret } };
}

/** O mestre passa a vez para um jogador; `null` libera para todos. */
export function setChooser(game: Game, player: Actor | null): Game {
  if (game.round.phase === "done") return game;
  const { chooser: _, ...round } = game.round;
  return { ...game, round: player ? { ...round, chooser: { id: player.id, name: player.name } } : round };
}

export function setPicks(game: Game, picks: number): Game {
  if (game.round.phase === "done") return game;
  const settings = { ...game.round.settings, picks: clamp(picks, 1, game.secret.length) };
  return { ...game, round: { ...game.round, settings } };
}

/** Vira a carta da posição `slot`. Pedidos inválidos são ignorados. */
export function pick(game: Game, slot: number, actor: Actor, everyone: readonly Actor[]): Game {
  const { round, secret, swaps } = game;
  if (round.phase !== "pick" || !Number.isInteger(slot) || !secret[slot] || round.picks[slot]) return game;
  if (picksLeft(round, actor) === 0) return game;
  const picks = { ...round.picks, [slot]: { card: secret[slot], by: actor.id, name: actor.name } };
  const next = { round: { ...round, picks }, secret, swaps };
  const tableEmpty = Object.keys(picks).length === secret.length;
  const nobodyLeft = everyone.every((a) => picksLeft(next.round, a) === 0);
  // Com um jogador escolhido, a rodada fica aberta para o mestre passar a vez.
  return tableEmpty || (!round.chooser && nobodyLeft) ? finish(next) : next;
}
