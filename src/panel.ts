import "./style.css";
import { connect } from "./bridge";
import { clearHistory, historyKey, loadHistory, record } from "./history";
import { DEFAULT_DECK, DEFAULT_SETTINGS } from "./deck";
import { chooserSelect, el, face, picksSelect } from "./dom";
import { type Card, type Kind, type Round, type Settings, KINDS, LIMITS, SPEEDS, createGame, setChooser } from "./game";
import { runHost, saveGame } from "./host";

const bridge = await connect();
const app = document.querySelector<HTMLElement>("#app")!;
// No Owlbear quem hospeda é a página de fundo; na demonstração, este painel.
if (bridge.demo && bridge.me.role === "GM") runHost(bridge);

const load = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
let deck = load<Card[]>("destino/deck", DEFAULT_DECK);
let settings = load<Settings>("destino/settings", DEFAULT_SETTINGS);
let round = await bridge.getRound();
const players = async () => (await bridge.everyone()).filter((a) => a.role === "PLAYER");
let party = await players();
let chooser = "";

const save = () => {
  localStorage.setItem("destino/deck", JSON.stringify(deck));
  localStorage.setItem("destino/settings", JSON.stringify(settings));
};

const button = (textContent: string, onclick: () => void, className = "") =>
  el("button", { type: "button", textContent, onclick, className });

function choices<T extends string | number>(label: string, options: [T, string][], current: T, select: (value: T) => void) {
  return el(
    "fieldset",
    {},
    el("legend", { textContent: label }),
    ...options.map(([value, text]) => {
      const node = button(text, () => (select(value), save(), render()), value === current ? "primary" : "");
      node.setAttribute("aria-pressed", String(value === current));
      return node;
    }),
  );
}

function cardEditor(card: Card, index: number) {
  const name = el("textarea", { value: card.name, maxLength: LIMITS.name, rows: 2 });
  const text = el("textarea", { value: card.text, maxLength: LIMITS.text, rows: 3 });
  const preview = el("div", { className: "preview" }, face(card));
  const refresh = () => (preview.replaceChildren(face(card)), save());
  const kind = el("select", {}, ...Object.entries(KINDS).map(([value, k]) => el("option", { value, textContent: k.label })));
  kind.value = card.kind;
  name.oninput = () => ((card.name = name.value), refresh());
  text.oninput = () => ((card.text = text.value), refresh());
  kind.onchange = () => ((card.kind = kind.value as Kind), save(), render());
  const pinned = el("input", { type: "checkbox", checked: !!card.pinned });
  pinned.onchange = () => {
    if (pinned.checked && deck.filter((c) => c.pinned).length >= LIMITS.maxCards) pinned.checked = false;
    card.pinned = pinned.checked;
    save();
    render();
  };
  return el(
    "li",
    { className: `editor ${card.kind}` },
    el("label", { className: "pin" }, pinned, "Colocar na mesa"),
    preview,
    el("label", {}, "Texto do centro", name),
    el("label", {}, "Texto de baixo", text),
    el("div", { className: "row" }, kind, button("Remover", () => (deck.splice(index, 1), save(), render()), "ghost")),
  );
}

async function start() {
  const game = setChooser(createGame(deck, settings), party.find((a) => a.id === chooser) ?? null);
  await saveGame(bridge, game);
  await bridge.openTable();
}

let editing = false;
let historyOpen = false;
let historyFilter = "";

function historyView(): HTMLElement {
  const gm = bridge.me.role === "GM";
  const all = loadHistory(bridge.room, bridge.me);
  const names = new Map(all.map((e) => [e.by, e.player]));
  if (!names.has(historyFilter)) historyFilter = "";
  const shown = historyFilter ? all.filter((e) => e.by === historyFilter) : all;
  const items = shown.map((e) =>
    el(
      "li",
      { className: `editor ${e.card.kind}` },
      el(
        "div",
        { className: "row" },
        el("b", { textContent: gm ? e.player : e.card.name || KINDS[e.card.kind].short }),
        el("small", { textContent: new Date(e.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) }),
      ),
      el("span", { textContent: [gm ? e.card.name : "", e.card.text].filter(Boolean).join(" · ") }),
    ),
  );
  const details = el(
    "details",
    { open: historyOpen, className: "history" },
    el("summary", { textContent: `${gm ? "Histórico da mesa" : "Minhas cartas"} (${all.length})` }),
  );
  details.ontoggle = () => (historyOpen = details.open);
  if (gm && names.size > 1) {
    const filter = el("select", {}, el("option", { value: "", textContent: "Todos os jogadores" }));
    filter.append(...[...names].map(([value, textContent]) => el("option", { value, textContent })));
    filter.value = historyFilter;
    filter.onchange = () => ((historyFilter = filter.value), render());
    details.append(el("label", { className: "row" }, "Mostrar", filter));
  }
  details.append(el("ul", {}, ...(items.length ? items : [el("li", { textContent: "Nenhuma carta pega ainda." })])));
  if (gm && all.length)
    details.append(
      button("Apagar histórico", () => {
        if (!confirm("Apagar o seu histórico desta sala? O dos jogadores continua com eles.")) return;
        clearHistory(bridge.room, bridge.me);
        render();
      }, "ghost"),
    );
  return details;
}

function statusView(current: Round) {
  return [
    el("p", { textContent: current.phase === "done" ? "Rodada encerrada." : "Há uma rodada em andamento." }),
    el(
      "ul",
      { className: "log" },
      ...Object.values(current.picks).map((p) => el("li", {}, el("b", { textContent: p.name }), `: ${[p.card.name, p.card.text].filter(Boolean).join(" · ")}`)),
    ),
    ...(bridge.demo ? [] : [button("Abrir a mesa", () => void bridge.openTable(), "primary")]),
    ...(bridge.me.role === "GM" ? [button("Limpar rodada", () => void bridge.send({ type: "clear" }))] : []),
  ];
}

function pinnedSummary(): string {
  const pinned = deck.filter((c) => c.pinned).length;
  if (pinned === 0) return "Nenhuma recompensa marcada: as cartas serão sorteadas do baralho.";
  if (pinned > settings.cards) return `${pinned} marcadas para ${settings.cards} vagas: parte delas ficará de fora.`;
  const random = settings.cards - pinned;
  return `${pinned} marcada(s) por você${random ? ` e ${random} sorteada(s)` : ""}.`;
}

function gmView() {
  const gmPicks = el("input", { type: "checkbox", checked: settings.gmPicks });
  gmPicks.onchange = () => ((settings = { ...settings, gmPicks: gmPicks.checked }), save());
  const startButton = button("Iniciar rodada", () => void start(), "primary");
  startButton.disabled = deck.length < LIMITS.minCards;

  const details = el(
    "details",
    { open: editing },
    el("summary", { textContent: `Recompensas (${deck.length})` }),
    el("ul", {}, ...deck.map(cardEditor)),
    el(
      "div",
      { className: "row" },
      button("Nova recompensa", () => (deck.push({ kind: "recompensa", name: "", text: "", pinned: deck.filter((c) => c.pinned).length < LIMITS.maxCards }), (editing = true), save(), render())),
      button("Restaurar padrão", () => {
        if (!confirm("Substituir seu baralho pelo padrão?")) return;
        deck = structuredClone(DEFAULT_DECK);
        save();
        render();
      }, "ghost"),
    ),
  );
  details.ontoggle = () => (editing = details.open);

  return [
    choices(
      "Cartas na mesa",
      [2, 3, 4, 5, 6].map((n): [number, string] => [n, String(n)]),
      settings.cards,
      (cards) => (settings = { ...settings, cards }),
    ),
    choices(
      "Embaralhamento",
      Object.entries(SPEEDS).map(([key, s]): [Settings["speed"], string] => [key as Settings["speed"], s.label]),
      settings.speed,
      (speed) => (settings = { ...settings, speed }),
    ),
    el("p", { className: "note", textContent: pinnedSummary() }),
    chooserSelect(party, chooser, (id) => (chooser = id)),
    picksSelect(settings.cards, settings.picks ?? 1, (picks) => ((settings = { ...settings, picks }), save())),
    el("label", { className: "row" }, "Mestre também escolhe", gmPicks),
    startButton,
    details,
  ];
}

function render() {
  record(bridge.room, bridge.me, round);
  const body = round
    ? statusView(round)
    : bridge.me.role === "GM"
      ? gmView()
      : [el("p", { textContent: "Aguardando o mestre embaralhar o destino…" })];
  app.replaceChildren(el("h1", { textContent: "Destino Embaralhado" }), ...body, historyView());
}

bridge.onRound((next) => ((round = next), render()));
window.addEventListener("storage", (e) => e.key === historyKey(bridge.room, bridge.me) && render());
bridge.onParty(async () => ((party = await players()), render()));
render();
