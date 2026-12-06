/**
 * Escrow transaction helpers (Solana devnet).
 *
 * Deposit  : buyer wallet -> escrow address (transfer + SUREPAY memo)
 * Release  : escrow address -> provider wallet (transfer + SUREPAY memo)
 * Handover : provider signs a completion message; QR/NFC carries the request
 */
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  clusterApiUrl,
} from '@solana/web3.js'

export const SUREPAY_DEVNET_RPC = 'https://api.devnet.solana.com'

export function devnetConnection(): Connection {
  return new Connection(SUREPAY_DEVNET_RPC, 'confirmed')
}

export function solToLamports(amount: number): string {
  return Math.round(amount * LAMPORTS_PER_SOL).toString()
}

export function lamportsToSol(atomic: string): number {
  return Number(atomic) / LAMPORTS_PER_SOL
}

function memoInstruction(text: string, signer: PublicKey) {
  // SPL Memo program (devnet): memo text as data, signed by the payer
  const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
  return {
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(text, 'utf8'),
  }
}

export async function buildDepositTransaction(opts: {
  buyerAddress: string
  escrowAddress: string
  lamports: string
  contractId: string
}): Promise<Transaction> {
  const connection = devnetConnection()
  const buyer = new PublicKey(opts.buyerAddress)
  const escrow = new PublicKey(opts.escrowAddress)
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed')
  const tx = new Transaction({ blockhash, lastValidBlockHeight, feePayer: buyer })
  tx.add(SystemProgram.transfer({ fromPubkey: buyer, toPubkey: escrow, lamports: Number(opts.lamports) }))
  tx.add(memoInstruction(`SUREPAY:CONTRACT:${opts.contractId}:DEPOSIT`, buyer))
  return tx
}

export async function buildReleaseTransaction(opts: {
  escrowKeypair: Keypair
  providerAddress: string
  contractId: string
}): Promise<Transaction> {
  const connection = devnetConnection()
  const escrow = opts.escrowKeypair.publicKey
  const provider = new PublicKey(opts.providerAddress)
  const balance = await connection.getBalance(escrow)
  if (balance <= 0) throw new Error('Escrow kosong — deposit belum dilakukan')
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed')
  // escrow account must stay rent-exempt; provider account is created by the transfer
  const rent = await connection.getMinimumBalanceForRentExemption(0)
  const fee = rent + 10_000
  const sendAmount = balance - fee
  if (sendAmount <= 0) throw new Error('Saldo escrow tidak cukup untuk fee')
  const tx = new Transaction({ blockhash, lastValidBlockHeight, feePayer: escrow })
  tx.add(SystemProgram.transfer({ fromPubkey: escrow, toPubkey: provider, lamports: sendAmount }))
  tx.add(memoInstruction(`SUREPAY:CONTRACT:${opts.contractId}:RELEASE`, escrow))
  // escrow signs locally (device custody) — no user signature needed for release
  return tx
}

/** Sign a release transaction with the escrow keypair and broadcast. */
export async function signAndSendRelease(tx: Transaction, escrowKeypair: Keypair): Promise<string> {
  tx.partialSign(escrowKeypair)
  const connection = devnetConnection()
  const raw = tx.serialize()
  const sig = await connection.sendRawTransaction(raw, { skipPreflight: false })
  await connection.confirmTransaction(sig, 'confirmed')
  return sig
}

/** Buyer funds the escrow through the Privy embedded wallet provider. */
export async function privySignAndSend(
  provider: { request: (args: unknown) => Promise<{ signature: string }> },
  tx: Transaction,
): Promise<string> {
  const { signature } = await provider.request({
    method: 'signAndSendTransaction',
    params: { transaction: tx, connection: devnetConnection() },
  })
  return signature
}

export async function requestDevnetAirdrop(address: string, sol = 1): Promise<string> {
  const connection = devnetConnection()
  const sig = await connection.requestAirdrop(new PublicKey(address), Math.round(sol * LAMPORTS_PER_SOL))
  await connection.confirmTransaction(sig, 'confirmed')
  return sig
}

/** Sign and send with the local (demo-mode) wallet keypair. */
export async function localSignAndSend(tx: Transaction, payer: Keypair, extra?: Keypair): Promise<string> {
  if (extra && extra.publicKey.toBase58() !== payer.publicKey.toBase58()) tx.partialSign(extra)
  tx.sign(payer)
  const connection = devnetConnection()
  const sig = await connection.sendRawTransaction(tx.serialize())
  await connection.confirmTransaction(sig, 'confirmed')
  return sig
}

export async function getBalance(address: string): Promise<number> {
  return devnetConnection().getBalance(new PublicKey(address))
}

/** Airdrop faucet URL shown to users when rate-limited. */
export const FAUCET_URL = 'https://faucet.solana.com'
