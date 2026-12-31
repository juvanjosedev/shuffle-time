import "./style.css";
import { connect } from "./bridge";
import { record } from "./history";
import { chooserSelect, el, face, picksSelect } from "./dom";
import { type Round, type Swap, FLIP_MS, SPEEDS, picksLeft } from "./game";

const bridge = await connect();
const $ = (id: string) => document.getElementById(id)!;
const table = $("cards");
let roundId = "";
let phase = "";
let slots: HTMLButtonElement[] = [];

function build(round: Round) {
  slots = round.shown.map((card, slot) => {
    const node = el("button", { type: "button", className: "card" });
    node.append(el("div", { className: "inner" }, face(card), el("div", { className: "face back" })));
    node.onclick = () => void bridge.send({ type: "pick", slot, round: roundId });
    return node;
  });
  table.replaceChildren(...slots);
}

/**
 * Mostra cada troca de verdade, para quem quiser seguir uma carta com os olhos.
 * Os botões representam posições; como viradas são idênticas, ao fim voltam ao lugar sem salto.
 */
function animateShuffle(swaps: Swap[], ms: number) {
  const spots = slots.map((s) => ({ x: s.offsetLeft, y: s.offsetTop }));
  const lift = slots[0].offsetHeight * 0.22;
  const at = slots.map((_, i) => i); // at[posição] = qual botão está ali agora
  swaps.forEach(([a, b], step) => {
    const move = (from: number, to: number, arc: number) => {
      const node = slots[at[from]];
      const origin = spots[at[from]];
      const point = (x: number, y: number) => ({ transform: `translate(${x - origin.x}px, ${y - origin.y}px)` });
      const middle = point((spots[from].x + spots[to].x) / 2, (spots[from].y + spots[to].y) / 2 + arc);
      node.animate([point(spots[from].x, spots[from].y), middle, point(spots[to].x, spots[to].y)], {
        duration: ms * 0.9,
        delay: FLIP_MS + step * ms,
        easing: "ease-in-out",
        fill: "forwards",
      });
    };
    move(a, b, -lift);
    move(b, a, lift);
    [at[a], at[b]] = [at[b], at[a]];
  });
}

function hintFor(round: Round, left: number): string {
  const { chooser } = round;
  const mine = chooser?.id === bridge.me.id;
  if (round.phase === "reveal") {
    if (chooser && !mine) return `${chooser.name} vai escolher desta vez.`;
    return "Escolha com os olhos a carta que você quer e não a perca de vista.";
  }
  if (round.phase === "shuffle") return "Siga a sua carta…";
  if (round.phase === "done") return "O destino foi selado.";
  if (left > 0) return left === 1 ? "Escolha uma carta." : `Escolha ${left} cartas.`;
  if (chooser) {
    const missing = picksLeft(round, { ...chooser, role: "PLAYER" });
    if (missing > 0) {
      const taken = Object.values(round.picks).some((p) => p.by === chooser.id);
      return taken ? `${chooser.name} ainda pode pegar ${missing}.` : `Vez de ${chooser.name} escolher.`;
    }
    return bridge.me.role === "GM" ? `${chooser.name} já pegou. Passe a vez ou encerre a rodada.` : `${chooser.name} já pegou.`;
  }
  return "Aguardando as outras escolhas…";
}

let players: { id: string; name: string }[] = [];
let current: Round | null = null;

function render(round: Round | null) {
  current = round;
  record(bridge.room, bridge.me, round);
  if (!round) {
    table.replaceChildren();
    slots = [];
    roundId = phase = "";
    $("title").textContent = "Destino Embaralhado";
    $("hint").textContent = "Aguardando o mestre…";
    $("actions").replaceChildren();
    return;
  }
  if (round.id !== roundId) {
    roundId = round.id;
    phase = "";
    build(round);
  }
  const left = picksLeft(round, bridge.me);
  slots.forEach((node, slot) => {
    const picked = round.picks[slot];
    // Antes de embaralhar mostra as cartas sorteadas; depois, só o que foi revelado.
    const card = picked?.card ?? round.layout?.[slot] ?? (round.phase === "reveal" ? round.shown[slot] : undefined);
    const inner = node.firstElementChild!;
    if (card) inner.firstElementChild!.replaceWith(face(card));
    node.classList.toggle("open", !!card);
    node.classList.toggle("leftover", round.phase === "done" && !picked);
    node.disabled = round.phase !== "pick" || !!picked || left === 0;
    node.setAttribute("aria-label", card ? `${card.name}: ${card.text}` : `Carta virada ${slot + 1}`);
    node.querySelector(".owner")?.remove();
    if (picked) node.append(el("span", { className: "owner", textContent: picked.name }));
  });
  if (round.phase === "shuffle" && phase !== "shuffle" && round.swaps) animateShuffle(round.swaps, SPEEDS[round.settings.speed].ms);
  if (round.phase !== "shuffle") slots.forEach((node) => node.getAnimations().forEach((a) => a.cancel()));
  phase = round.phase;

  $("title").textContent = "Destino Embaralhado";
  $("hint").textContent = hintFor(round, left);

  const actions: HTMLElement[] = [];
  const action = (text: string, onclick: () => void, className = "") =>
    actions.push(el("button", { type: "button", textContent: text, onclick, className }));
  if (bridge.me.role === "GM") {
    if (round.phase !== "done")
      actions.push(
        chooserSelect(players, round.chooser?.id ?? "", (id) => void bridge.send({ type: "chooser", player: id || null })),
        picksSelect(round.shown.length, round.settings.picks ?? 1, (count) => void bridge.send({ type: "picks", count })),
      );
    if (round.phase === "reveal") action("Embaralhar", () => void bridge.send({ type: "shuffle" }), "primary");
    if (round.phase === "pick") action("Encerrar rodada", () => void bridge.send({ type: "finish" }));
    if (round.phase === "done") action("Fechar para todos", () => void bridge.send({ type: "clear" }), "primary");
    else action("Cancelar", () => void bridge.send({ type: "clear" }), "ghost");
  }
  if (!bridge.demo) action("Minimizar", () => void bridge.closeTable(), "ghost");
  $("actions").replaceChildren(...actions);
}

async function loadPlayers() {
  players = (await bridge.everyone()).filter((a) => a.role === "PLAYER");
}
await loadPlayers();
bridge.onParty(async () => (await loadPlayers(), render(current)));
bridge.onRound(render);
render(await bridge.getRound());
