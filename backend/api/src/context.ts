import type { Config } from "./config.ts";
import type { Db } from "./db/index.ts";
import type { Stellar } from "./stellar/client.ts";
import type { EscrowApi } from "./stellar/escrow.ts";

// Everything a route needs. Tests swap the Stellar parts for fakes.
export interface Ctx {
  config: Config;
  db: Db;
  stellar: Stellar;
  escrow: EscrowApi;
}
