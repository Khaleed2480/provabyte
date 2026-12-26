import { Account, BASE_FEE, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, SOROBAN_RPC_URL } from "@/config";
import { formatAmount } from "@/lib/escrow";

const STATUS = ["Pending", "Submitted", "Disputed", "Released", "Refunded"] as const;

export type OnChainMilestone = { amount: string; paid: string; status: (typeof STATUS)[number] };

/** Asks Stellar directly from the browser. Provabyte's server is not involved. */
export async function readAgreement(escrow: string, id: number, reader: string): Promise<OnChainMilestone[]> {
  const server = new rpc.Server(SOROBAN_RPC_URL);
  const tx = new TransactionBuilder(new Account(reader, "0"), { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(new Contract(escrow).call("get", nativeToScVal(id, { type: "u32" })))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) throw new Error("The contract did not return this agreement.");
  const agreement = scValToNative(sim.result.retval);
  return agreement.milestones.map((m: { amount: bigint; paid: bigint; status: number }) => ({
    amount: formatAmount(m.amount),
    paid: formatAmount(m.paid),
    status: STATUS[m.status],
  }));
}
