// Histórico de cartas. Cada navegador guarda o seu: o mestre registra tudo,
// e cada jogador registra só o que ele mesmo pegou.
import type { Actor, Card, Round } from "./game";

export interface Entry {
  /** Rodada + posição na mesa: evita registrar a mesma carta duas vezes. */
  key: string;
  at: number;
  by: string;
  player: string;
  card: Card;
}

export const HISTORY_LIMIT = 300;
export const historyKey = (room: string, me: Actor) => `destino/history/${room}/${me.id}`;

/** Acrescenta (no começo) o que há de novo na rodada. */
export function merge(entries: Entry[], round: Round | null, me: Actor, now: number): Entry[] {
  if (!round) return entries;
  const known = new Set(entries.map((e) => e.key));
  const fresh = Object.entries(round.picks)
    .map(([slot, p]) => ({ key: `${round.id}:${slot}`, at: now, by: p.by, player: p.name, card: p.card }))
    .filter((e) => !known.has(e.key) && (me.role === "GM" || e.by === me.id));
  return fresh.length ? [...fresh, ...entries].slice(0, HISTORY_LIMIT) : entries;
}

export function loadHistory(room: string, me: Actor): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(historyKey(room, me)) ?? "[]");
  } catch {
    return [];
  }
}

export function record(room: string, me: Actor, round: Round | null): void {
  const before = loadHistory(room, me);
  const after = merge(before, round, me, Date.now());
  if (after !== before) localStorage.setItem(historyKey(room, me), JSON.stringify(after));
}

export const clearHistory = (room: string, me: Actor) => localStorage.removeItem(historyKey(room, me));
