import { useCallback, useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useRouter } from 'expo-router'
import { setDemoView } from '@/features/surepay/data-access/demo-session'
import { Text } from 'heroui-native'
import { useEmbeddedSolanaWallet } from '@privy-io/expo'

import { listContracts, type EscrowContract } from '@/features/surepay/data-access/escrow-store'
import { getBalance, lamportsToSol } from '@/features/surepay/data-access/escrow-tx'
import { getDemoSession, isDemoMode } from '@/features/surepay/data-access/demo-session'

const STATUS_COLORS: Record<string, string> = {
  draft: 'text-neutral-400',
  funded: 'text-amber-400',
  work_done: 'text-blue-400',
  released: 'text-green-400',
  disputed: 'text-red-400',
}

export function SurepayHome() {
  const router = useRouter()
  const [contracts, setContracts] = useState<EscrowContract[]>([])
  const [balance, setBalance] = useState<number | null>(null)

  const walletState = useEmbeddedSolanaWallet()
  const solWallet =
    'wallets' in (walletState as Record<string, unknown>)
      ? (walletState as { wallets?: { publicKey?: string }[] }).wallets?.[0]
      : null
  const demo = isDemoMode() ? getDemoSession() : null
  const activeAddress = demo?.address ?? solWallet?.publicKey

  const load = useCallback(() => {
    setContracts(listContracts())
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (activeAddress) {
      getBalance(activeAddress)
        .then((b) => setBalance(lamportsToSol(String(b))))
        .catch(() => setBalance(null))
    }
  }, [activeAddress, contracts.length])

  return (
    <ScrollView className="flex-1 bg-black" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <View>
        <Text className="text-3xl font-extrabold text-white">SUREPAY</Text>
        <Text className="text-xs text-neutral-500">Don&apos;t pay on promises. Pay on proof.</Text>
      </View>

      <View className="rounded-2xl bg-neutral-900 p-4 gap-1">
        <Text className="text-xs text-neutral-500">
          {demo ? 'Wallet demo (devnet lokal)' : 'Wallet (Privy embedded · Solana devnet)'}
        </Text>
        <Text className="font-semibold text-white">{activeAddress ?? '—'}</Text>
        {balance !== null && <Text className="text-sm text-neutral-400">Saldo: {balance} SOL</Text>}
      </View>

      <Text onPress={() => { console.log('PUSH CREATE'); setDemoView('create') }} className="rounded-2xl bg-violet-600 py-4 text-center font-bold text-white">
        + Buat Kontrak Escrow
      </Text>

      {contracts.length === 0 && (
        <Text className="mt-8 text-center text-neutral-500">Belum ada kontrak. Buat kontrak escrow pertamamu →</Text>
      )}

      {contracts.map((c) => (
        <View key={c.id} className="rounded-2xl bg-neutral-900 p-4">
          <Text className="font-bold text-white">{c.title}</Text>
          <Text className="text-xs text-neutral-400">{c.amountLabel}</Text>
          <Text className={`text-xs font-semibold ${STATUS_COLORS[c.status] ?? 'text-neutral-400'}`}>
            {c.status.replace('_', ' ').toUpperCase()}
          </Text>
          <Text onPress={() => setDemoView(`contract:${c.id}`)} className="mt-1 text-xs text-violet-400">
            Buka detail →
          </Text>
        </View>
      ))}
    </ScrollView>
  )
}
