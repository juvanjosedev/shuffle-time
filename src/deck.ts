import type { Card, Settings } from "./game";

export const DEFAULT_DECK: Card[] = [
  { kind: "recompensa", name: "Bolsa Pesada", text: "Você encontra o dobro de moedas neste espólio." },
  { kind: "recompensa", name: "Relíquia Esquecida", text: "O mestre entrega um item incomum à sua escolha de tema." },
  { kind: "recompensa", name: "Suprimentos", text: "Uma poção ou consumível útil para a próxima cena." },
  { kind: "bencao", name: "Fôlego Renovado", text: "Recupere uma parte dos seus pontos de vida." },
  { kind: "bencao", name: "Olho do Destino", text: "Guarde: role novamente um teste à sua escolha." },
  { kind: "bencao", name: "Inspiração", text: "Receba vantagem ou bônus no próximo teste." },
  { kind: "maldicao", name: "Tropeço", text: "Seu próximo teste sofre desvantagem ou penalidade." },
  { kind: "maldicao", name: "Bolso Furado", text: "Você perde algo pequeno. O mestre decide o quê." },
  { kind: "sorte", name: "Roda que Gira", text: "O destino sorri: escolha mais uma carta." },
];

export const DEFAULT_SETTINGS: Settings = { cards: 4, speed: "normal", picks: 1, gmPicks: false };
