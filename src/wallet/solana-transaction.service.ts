import {Injectable} from "@nestjs/common";
import {SolanaProvider} from "../blockchain/providers/solana.provider";
import {ConfirmedSignatureInfo, PublicKey} from "@solana/web3.js";
import {Transaction} from "../blockchain/types/blockchain.types";
import {formatBalance} from "../utils/decimal.utils";

@Injectable()

export class SolanaTransactionService {

    constructor(
        private readonly solanaProvider: SolanaProvider,
        private readonly sol: SolanaProvider
    ) {
    }

    public async getTransactions(address: string, limit: number): Promise<Transaction[]> {
        const pubkey = new PublicKey(address);

        const signatures = await this.solanaProvider.connection.getSignaturesForAddress(pubkey, {
            limit,
        });

        const results: Transaction[] = [];

        for (const sig of signatures) {
            const res = await this.getTransactionFromSig(sig, address)
            results.push(...res)
        }

        return results;
    }


    private async getTransactionFromSig(sig: ConfirmedSignatureInfo, address: string) {
        const results: Transaction[] = [];

        const tx = await this.solanaProvider.connection.getTransaction(sig.signature, {
            maxSupportedTransactionVersion: 0,
        });

        if (!tx.blockTime) {
            return
        }

        const status = sig.err === null ? "success" : sig.err ? "failed" : "pending";

        const timestamp = tx.blockTime;

        const meta = tx.meta;

        if (!meta) {
            return
        }

        const preBalances = meta.preBalances;
        const postBalances = meta.postBalances;

        const accountKeys = tx.transaction.message.getAccountKeys().staticAccountKeys;

        for (let i = 0; i < accountKeys.length; i++) {
            const diff = postBalances[i] - preBalances[i];

            if (diff !== 0) {
                const from = diff < 0 ? accountKeys[i].toBase58() : address;
                const to = diff > 0 ? accountKeys[i].toBase58() : address;

                results.push({
                    hash: sig.signature,
                    from,
                    to,
                    value: formatBalance(Math.abs(diff), this.sol.decimals),
                    timestamp,
                    status,
                });
            }
        }

        return results;
    }

}