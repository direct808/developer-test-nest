import {Test, TestingModule} from "@nestjs/testing";
import {WalletService} from "./wallet.service";
import {SolanaProvider} from "../blockchain/providers/solana.provider";
import {RedisService} from "../redis/redis.service";
import {EvmProvider} from "../blockchain/providers/evm.provider";
import {Web3Provider} from "../blockchain/providers/web3.provider";
import {TonProvider} from "../blockchain/providers/ton.provider";
import {MoralisProvider} from "../blockchain/providers/moralis.provider";
import {MetaplexProvider} from "../blockchain/providers/metaplex.provider";
import {ConfigService} from "@nestjs/config";
import {EventEmitter2} from "@nestjs/event-emitter";
import {SolanaTransactionService} from "./solana-transaction.service";
import {WalletBalance} from "../blockchain/types/blockchain.types";

const key = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'

function divideBigInt(a: bigint, b: bigint, precision = 9): string {
    const scale = 10n ** BigInt(precision);
    const result = (a * scale) / b;

    const integer = result / scale;
    const fraction = result % scale;

    return `${integer}.${fraction.toString().padStart(precision, "0")}`;
}

describe('wallet.service.ts', () => {
    let walletService: WalletService;
    let redisService: RedisService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SolanaTransactionService,
                WalletService,
                ConfigService,
                EventEmitter2,
                {
                    provide: RedisService,
                    useValue: {
                        hgetall: jest.fn(),
                        cacheWarp: jest.fn(),
                        get: jest.fn(),
                        set: jest.fn(),
                    }
                },
                {provide: EvmProvider, useValue: {}},
                {provide: Web3Provider, useValue: {}},
                {provide: TonProvider, useValue: {}},
                {provide: MoralisProvider, useValue: {}},
                {provide: MetaplexProvider, useValue: {}},
                // {provide: ConfigService, useValue: {}},
                {
                    provide: SolanaProvider, useValue: {
                        decimals: 9,
                        symbol: 'SOL',
                        connection: {
                            getBalance: jest.fn()
                        }
                    }
                },
            ],
        })
            .compile()

        await module.init()

        walletService = module.get(WalletService)
        redisService = module.get(RedisService)
    })


    it('getBalance', async () => {
        jest.spyOn(redisService, 'cacheWarp').mockResolvedValue({data: 14908915994692880, cached: true})

        let result = await walletService.getBalance(key)

        expect(result).toStrictEqual(
            {
                address: key,
                balance: "14908915.994692",
                network: expect.any(String),
                symbol: 'SOL',
                cached: true,
            }
        )
    })


    it('getWatchedWallets', async () => {
        const addedAt = '2026-03-03'

        jest.spyOn(redisService, 'hgetall').mockResolvedValue({
            [key]: JSON.stringify({
                address: key,
                label: 'Label',
                addedAt
            })
        })
        jest.spyOn(walletService, 'getBalance').mockResolvedValue({balance: '5'} as WalletBalance)

        let result = await walletService.getWatchedWallets()

        expect(result).toStrictEqual([{
                addedAt,
                address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
                balance: "5",
                label: "Label",
                symbol: "SOL"
            }]
        )
    })

})