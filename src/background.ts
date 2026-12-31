import { connect } from "./bridge";
import { runHost } from "./host";
import { record } from "./history";
import type { Round } from "./game";

const bridge = await connect();
if (bridge.me.role === "GM") runHost(bridge);

// Abre a mesa na tela de todos quando uma rodada nova começa.
let open: string | null = null;
function follow(round: Round | null) {
  record(bridge.room, bridge.me, round);
  if (round && round.id !== open && round.phase !== "done") void bridge.openTable();
  else if (!round && open) void bridge.closeTable();
  open = round?.id ?? null;
}
bridge.onRound(follow);
follow(await bridge.getRound());
