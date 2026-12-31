// Roda só no cliente do mestre: guarda o segredo e é o único que altera a rodada.
import type { Bridge, Command } from "./bridge";
import { type Actor, type Card, type Game, type Swap, finish, openPicks, pick, setChooser, setPicks, shuffleDuration, startShuffle } from "./game";

const secretKey = (room: string) => `destino/secret/${room}`;

export async function saveGame(bridge: Bridge, game: Game): Promise<void> {
  localStorage.setItem(secretKey(bridge.room), JSON.stringify({ id: game.round.id, secret: game.secret, swaps: game.swaps }));
  await bridge.setRound(game.round);
}

async function loadGame(bridge: Bridge): Promise<Game | null> {
  const round = await bridge.getRound();
  const saved = JSON.parse(localStorage.getItem(secretKey(bridge.room)) ?? "null") as { id: string; secret: Card[]; swaps: Swap[] } | null;
  return round && saved?.id === round.id ? { round, secret: saved.secret, swaps: saved.swaps } : null;
}

export function runHost(bridge: Bridge): void {
  // Uma fila evita que dois cliques simultâneos sobrescrevam um ao outro.
  let queue = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => void (queue = queue.then(task).catch(console.error));

  const openWhenShuffled = async () => {
    const round = await bridge.getRound();
    if (round?.phase !== "shuffle") return;
    setTimeout(
      () =>
        enqueue(async () => {
          const game = await loadGame(bridge);
          if (game?.round.id === round.id && game.round.phase === "shuffle") await saveGame(bridge, openPicks(game));
        }),
      shuffleDuration(round),
    );
  };

  async function handle(command: Command, sender: Actor) {
    if (command.type !== "pick" && sender.role !== "GM") return;
    if (command.type === "clear") return bridge.setRound(null);
    const game = await loadGame(bridge);
    if (!game) return;
    if (command.type === "shuffle" && game.round.phase === "reveal") {
      await saveGame(bridge, startShuffle(game));
      await openWhenShuffled();
    } else if (command.type === "chooser") {
      const player = (await bridge.everyone()).find((a) => a.id === command.player && a.role === "PLAYER") ?? null;
      // Se o jogador saiu da sala, não libera para todos sem querer.
      if (command.player && !player) return;
      await saveGame(bridge, setChooser(game, player));
    } else if (command.type === "picks") {
      await saveGame(bridge, setPicks(game, command.count));
    } else if (command.type === "finish" && game.round.phase !== "done") {
      await saveGame(bridge, finish(game));
    } else if (command.type === "pick" && command.round === game.round.id) {
      const next = pick(game, command.slot, sender, await bridge.everyone());
      if (next !== game) await saveGame(bridge, next);
    }
  }

  bridge.onCommand((command, sender) => enqueue(() => handle(command, sender)));
  enqueue(openWhenShuffled); // retoma caso a página tenha recarregado no meio do embaralhamento
}
