// Única parte que conversa com o Owlbear. Fora dele, simula a sala no navegador
// (mesma origem: localStorage + BroadcastChannel) para testar sem o site.
import OBR from "@owlbear-rodeo/sdk";
import type { Actor, Round } from "./game";

const KEY = "com.juvanjosedev.destino-embaralhado/round";
const CHANNEL = "com.juvanjosedev.destino-embaralhado/command";
const MODAL = "com.juvanjosedev.destino-embaralhado/table";

export type Command =
  | { type: "shuffle" }
  | { type: "pick"; slot: number; round: string }
  | { type: "chooser"; player: string | null }
  | { type: "picks"; count: number }
  | { type: "finish" }
  | { type: "clear" };

export interface Bridge {
  demo: boolean;
  me: Actor;
  /** Identifica a sala, para o segredo de uma não vazar para outra. */
  room: string;
  everyone(): Promise<Actor[]>;
  /** Alguém entrou ou saiu da sala. */
  onParty(callback: () => void): void;
  getRound(): Promise<Round | null>;
  setRound(round: Round | null): Promise<void>;
  onRound(callback: (round: Round | null) => void): void;
  send(command: Command): Promise<void>;
  /** O remetente é identificado pela conexão, nunca pelo conteúdo da mensagem. */
  onCommand(callback: (command: Command, sender: Actor) => void): void;
  openTable(): Promise<void>;
  closeTable(): Promise<void>;
}

const read = (metadata: Record<string, unknown>) => (metadata[KEY] as Round | undefined) ?? null;

async function owlbear(): Promise<Bridge> {
  await new Promise<void>((done) => OBR.onReady(() => done()));
  const me: Actor = { id: OBR.player.id, name: await OBR.player.getName(), role: await OBR.player.getRole() };
  const connectionId = await OBR.player.getConnectionId();
  const party = async () => (await OBR.party.getPlayers()).map((p) => ({ id: p.id, name: p.name, role: p.role, connectionId: p.connectionId }));
  return {
    demo: false,
    me,
    room: OBR.room.id,
    everyone: async () => [me, ...(await party())],
    onParty: (callback) => void OBR.party.onChange(() => callback()),
    getRound: async () => read(await OBR.room.getMetadata()),
    setRound: (round) => OBR.room.setMetadata({ [KEY]: round ?? undefined }),
    onRound: (callback) => void OBR.room.onMetadataChange((m) => callback(read(m))),
    send: (command) => OBR.broadcast.sendMessage(CHANNEL, command, { destination: "ALL" }),
    onCommand: (callback) =>
      void OBR.broadcast.onMessage(CHANNEL, async (event) => {
        const sender = event.connectionId === connectionId ? me : (await party()).find((p) => p.connectionId === event.connectionId);
        if (sender) callback(event.data as Command, sender);
      }),
    openTable: () => OBR.modal.open({ id: MODAL, url: `${import.meta.env.BASE_URL}table.html`, fullScreen: true, hidePaper: true }),
    closeTable: () => OBR.modal.close(MODAL),
  };
}

function demo(): Bridge {
  const query = new URLSearchParams(location.search);
  const role = query.get("role") === "player" ? "PLAYER" : "GM";
  const name = query.get("name") ?? (role === "GM" ? "Mestre" : "Jogador");
  const me: Actor = { id: role === "GM" ? "gm" : `p-${name}`, name, role };
  const players = (query.get("party") ?? "Ana,Beto").split(",").map((n): Actor => ({ id: `p-${n}`, name: n, role: "PLAYER" }));
  const everyone: Actor[] = [{ id: "gm", name: "Mestre", role: "GM" }, ...players];
  const channel = new BroadcastChannel(CHANNEL);
  const get = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as Round | null;
  const listeners: ((round: Round | null) => void)[] = [];
  window.addEventListener("storage", (e) => e.key === KEY && listeners.forEach((l) => l(get())));
  return {
    demo: true,
    me,
    room: "demo",
    everyone: async () => everyone,
    onParty: () => {},
    getRound: async () => get(),
    setRound: async (round) => {
      localStorage.setItem(KEY, JSON.stringify(round));
      listeners.forEach((l) => l(round));
    },
    onRound: (callback) => void listeners.push(callback),
    send: async (command) => channel.postMessage({ command, sender: me }),
    onCommand: (callback) => channel.addEventListener("message", (e) => callback(e.data.command, e.data.sender)),
    openTable: async () => {},
    closeTable: async () => {},
  };
}

export const connect = async (): Promise<Bridge> => (OBR.isAvailable ? owlbear() : demo());
