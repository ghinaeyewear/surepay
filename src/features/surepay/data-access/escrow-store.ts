/**
 * Escrow contract store, persisted with MMKV on-device.
 *
 * Contract model for SUREPAY: an escrow between a buyer and a service
 * provider who do not trust each other yet. Funds are held by a dedicated
 * escrow keypair created on-device when the buyer funds the contract; the
 * provider confirms handover with a QR code, and the release step moves the
 * funds to the provider's wallet. README documents the planned upgrade to a
 * custom Anchor escrow program (PDA custody + dispute rules).
 */
import { Keypair, PublicKey } from '@solana/web3.js'
import { createMMKV } from 'react-native-mmkv'

export type EscrowStatus = 'draft' | 'funded' | 'work_done' | 'released' | 'disputed'

export type EscrowContract = {
  id: string
  title: string
  buyerAddress: string
  providerAddress: string
  coinId: string
  assetSymbol: string
  amountAtomic: string // atomic units of SOL lamports (devnet demo settles in SOL)
  amountLabel: string
  status: EscrowStatus
  escrowAddress?: string
  escrowSecretB64?: string // device-local custody of the escrow keypair (demo)
  depositSignature?: string
  releaseSignature?: string
  releaseCode?: string
  handoverConfirmedAt?: number
  createdAt: number
  fundedAt?: number
  releasedAt?: number
}

const mmkv = createMMKV({ id: 'surepay-escrow' })

export function listContracts(): EscrowContract[] {
  const raw = mmkv.getString('contracts')
  if (!raw) return []
  try {
    return JSON.parse(raw) as EscrowContract[]
  } catch {
    return []
  }
}

export function saveContracts(list: EscrowContract[]) {
  mmkv.set('contracts', JSON.stringify(list))
}

export function upsertContract(c: EscrowContract) {
  const list = listContracts().filter((x) => x.id !== c.id)
  list.unshift(c)
  saveContracts(list)
}

export function getContract(id: string): EscrowContract | undefined {
  return listContracts().find((c) => c.id === id)
}

export function patchContract(id: string, patch: Partial<EscrowContract>) {
  const list = listContracts()
  const i = list.findIndex((c) => c.id === id)
  if (i >= 0) {
    list[i] = { ...list[i], ...patch }
    saveContracts(list)
  }
}

export function newContractId(): string {
  return 'SP-' + Math.random().toString(36).slice(2, 8).toUpperCase()
}

/** Escrow keypair: generated on-device when funding, stored locally. */
export function createEscrowKeypair(): { address: string; secretB64: string } {
  const kp = Keypair.generate()
  return { address: kp.publicKey.toBase58(), secretB64: Buffer.from(kp.secretKey).toString('base64') }
}

export function loadEscrowKeypair(secretB64: string): Keypair {
  return Keypair.fromSecretKey(Buffer.from(secretB64, 'base64'))
}

export function isValidAddress(addr: string): boolean {
  try {
    new PublicKey(addr)
    return true
  } catch {
    return false
  }
}
