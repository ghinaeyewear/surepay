import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Text } from 'heroui-native'
import { useEmbeddedSolanaWallet } from '@privy-io/expo'
import { setDemoView } from '@/features/surepay/data-access/demo-session'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import {
  createEscrowKeypair,
  getContract,
  loadEscrowKeypair,
  patchContract,
  type EscrowContract,
} from '@/features/surepay/data-access/escrow-store'
import {
  buildDepositTransaction,
  buildReleaseTransaction,
  FAUCET_URL,
  privySignAndSend,
  signAndSendRelease,
} from '@/features/surepay/data-access/escrow-tx'
import { CG_ATTRIBUTION, fetchTokenRisk, type CgTokenRisk } from '@/features/surepay/data-access/cg'
import { QrMatrix } from '@/features/surepay/ui/qr-matrix'
import { getDemoSession, isDemoMode } from '@/features/surepay/data-access/demo-session'

const STEPS: EscrowContract['status'][] = ['draft', 'funded', 'work_done', 'released']

type SolPrivyWallet = {
  getProvider: () => Promise<{ request: (a: unknown) => Promise<{ signature: string }> }>
  publicKey?: string
}

export default function ContractDetail({ contractId: contractIdProp }: { contractId?: string }) {
  const { id: routeId } = useLocalSearchParams<{ id: string }>()
  const id = contractIdProp ?? routeId
    const [contract, setContract] = useState<EscrowContract | null>(null)
  const [busy, setBusy] = useState<'fund' | 'release' | 'airdrop' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [risk, setRisk] = useState<CgTokenRisk | null>(null)

  const refresh = useCallback(() => {
    const c = getContract(String(id))
    if (c) setContract(c)
    return c
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  const walletState = useEmbeddedSolanaWallet() as unknown as {
    wallets?: SolPrivyWallet[]
  }
  const solWallet = walletState.wallets?.[0]

  // CoinGecko risk check dips before release
  useEffect(() => {
    if (contract && contract.status === 'work_done' && contract.coinId) {
      fetchTokenRisk(contract.coinId)
        .then(setRisk)
        .catch(() => setRisk(null))
    }
  }, [contract?.status, contract?.coinId])

  const fund = async () => {
    setError(null)
    setBusy('fund')
    try {
      const c = getContract(String(id))
      if (!c) throw new Error('Kontrak tidak ditemukan')
      const escrow = createEscrowKeypair()
      const tx = await buildDepositTransaction({
        buyerAddress: c.buyerAddress,
        escrowAddress: escrow.address,
        lamports: c.amountAtomic,
        contractId: c.id,
      })
      let signature: string
      if (isDemoMode()) {
        const { localSignAndSend } = await import('@/features/surepay/data-access/escrow-tx')
        const demo = getDemoSession()
        if (!demo) throw new Error('Sesi demo tidak ada')
        const buyerKp = loadEscrowKeypair(demo.secretB64)
        if (buyerKp.publicKey.toBase58() !== c.buyerAddress) throw new Error('Wallet demo berbeda dari alamat pembeli')
        signature = await localSignAndSend(tx, buyerKp)
      } else {
        if (!solWallet) throw new Error('Embedded wallet belum siap — tunggu sebentar')
        const provider = await solWallet.getProvider()
        signature = await privySignAndSend(provider, tx)
      }
      patchContract(c.id, {
        status: 'funded',
        escrowAddress: escrow.address,
        escrowSecretB64: escrow.secretB64,
        depositSignature: signature,
        fundedAt: Date.now(),
        releaseCode: String(Math.floor(100000 + Math.random() * 900000)),
      })
      fetchTokenRisk(c.coinId).then(setRisk).catch(() => {})
    } catch (e) {
      setError(String((e as Error).message))
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const confirmHandover = () => {
    patchContract(String(id), { status: 'work_done', handoverConfirmedAt: Date.now() })
    refresh()
  }

  const release = async () => {
    setError(null)
    setBusy('release')
    try {
      const c = getContract(String(id))
      if (!c?.escrowSecretB64) throw new Error('Escrow keypair tidak ditemukan')
      const kp = loadEscrowKeypair(c.escrowSecretB64)
      const tx = await buildReleaseTransaction({ escrowKeypair: kp, providerAddress: c.providerAddress, contractId: c.id })
      const signature = await signAndSendRelease(tx, kp)
      patchContract(c.id, { status: 'released', releaseSignature: signature, releasedAt: Date.now() })
      refresh()
    } catch (e) {
      setError(String((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  const status = contract?.status ?? 'draft'
  const stepIndex = STEPS.indexOf(status)

  return (
    <ScrollView className="flex-1 bg-black" contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Text onPress={() => setDemoView('')} className="text-neutral-500">← Kembali</Text>
      <Text className="text-2xl font-bold text-white">{contract?.title ?? '...'}</Text>
      <Text className="text-sm text-neutral-400">
        {contract?.amountLabel} → penyedia jasa {contract?.providerAddress?.slice(0, 8) || '…'}…
      </Text>

      <View className="mt-2 flex-row gap-2">
        {STEPS.map((s, i) => (
          <View key={s} className={`flex-1 rounded-xl py-2 ${i <= stepIndex ? 'bg-violet-600' : 'bg-neutral-900'}`}>
            <Text className="text-center text-[10px] text-white">{s.replace('_', ' ').toUpperCase()}</Text>
          </View>
        ))}
      </View>

      {contract?.status === 'draft' && (
        <Text onPress={fund} className="rounded-2xl bg-violet-600 py-4 text-center font-bold text-white">
          {busy === 'fund' ? 'Menandatangani...' : '🔒 Deposit ke Escrow (Privy embedded wallet)'}
        </Text>
      )}

      {contract?.status === 'funded' && (
        <View className="gap-3">
          <View className="items-center gap-2 rounded-2xl bg-neutral-900 p-4">
            <Text className="text-xs text-neutral-400">QR penyerahan — pindai dengan SUREPAY untuk konfirmasi</Text>
            {contract.releaseCode && (
              <QrMatrix value={`surepay://handover/${contract.id}?code=${contract.releaseCode}`} size={180} />
            )}
            <Text className="text-[10px] text-neutral-500">Escrow: {contract.escrowAddress}</Text>
          </View>
          <Text onPress={confirmHandover} className="rounded-2xl bg-amber-500 py-4 text-center font-bold text-black">
            📷 Pindai QR penyerahan penyedia jasa
          </Text>
        </View>
      )}

      {contract?.status === 'work_done' && (
        <View className="gap-3">
          <Text onPress={release} className="rounded-2xl bg-green-600 py-4 text-center font-bold text-white">
            {busy === 'release' ? 'Mengirim transaksi...' : '✅ Lepas dana ke penyedia jasa'}
          </Text>
        </View>
      )}

      {status === 'released' && (
        <View className="gap-1">
          <Text className="font-bold text-green-400">Dana dilepas ✅</Text>
          {contract?.releaseSignature && (
            <Text className="text-xs text-neutral-500">Tx: {contract.releaseSignature.slice(0, 32)}…</Text>
          )}
        </View>
      )}

      {risk && (
        <View className="rounded-2xl bg-neutral-900 p-4">
          <Text className="text-xs text-neutral-400">
            Cek pasar sebelum bayar: {risk.name} ${risk.priceUsd ? risk.priceUsd.toLocaleString() : '-'} · risiko {risk.riskLevel}
          </Text>
        </View>
      )}

      {error && <Text className="text-xs text-red-500">{error}</Text>}
      <Text className="text-[10px] text-neutral-600">{CG_ATTRIBUTION}</Text>
    </ScrollView>
  )
}
