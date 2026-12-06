import { StyleSheet, TextInput, View, ScrollView } from 'react-native'
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { Text } from 'heroui-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { SUPPORTED_ASSETS, fetchTokenRisk, type CgTokenRisk, CG_ATTRIBUTION } from '@/features/surepay/data-access/cg'
import { isValidAddress, newContractId, upsertContract, type EscrowContract } from '@/features/surepay/data-access/escrow-store'
import { solToLamports } from '@/features/surepay/data-access/escrow-tx'
import { getDemoSession, isDemoMode } from '@/features/surepay/data-access/demo-session'
import { usePrivy } from '@privy-io/expo'

console.log('CREATE MODULE LOADED')

export default function CreateContract() {
  const router = useRouter()
  const { user } = usePrivy()
  const [title, setTitle] = useState('')
  const [providerAddress, setProviderAddress] = useState('')
  const [amount, setAmount] = useState('0.1')
  const [asset, setAsset] = useState<(typeof SUPPORTED_ASSETS)[number]>(SUPPORTED_ASSETS[0])
  const [risk, setRisk] = useState<CgTokenRisk | null>(null)
  const [checking, setChecking] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const buyerAddress =
    (isDemoMode() ? getDemoSession()?.address : undefined) ??
    (user?.linked_accounts?.find((a) => a.type === 'wallet') as { address?: string } | undefined)?.address ??
    ''

  const checkRisk = async (coinId: string) => {
    setChecking(true)
    setRisk(null)
    try {
      setRisk(await fetchTokenRisk(coinId))
    } catch (e) {
      setError(`Gagal memuat data CoinGecko: ${String((e as Error).message)}`)
    } finally {
      setChecking(false)
    }
  }

  const submit = () => {
    setError(null)
    if (!buyerAddress) return setError('Wallet belum siap — login ulang.')
    if (!isValidAddress(providerAddress)) return setError('Alamat wallet penyedia jasa tidak valid')
    const amt = Number(amount)
    if (!amt || amt <= 0) return setError('Nominal tidak valid')
    const id = newContractId()
    const contract: EscrowContract = {
      id,
      title: title || 'Jasa',
      buyerAddress,
      providerAddress,
      coinId: asset.id,
      assetSymbol: asset.symbol,
      amountAtomic: solToLamports(Number(amount)),
      amountLabel: `${amount} SOL (devnet)`,
      status: 'draft',
      createdAt: Date.now(),
    }
    upsertContract(contract)
    router.push(`/contract/${id}`)
  }

  console.log('CREATE SCREEN RENDER')
  return (
    <ScrollView className="flex-1 bg-black" contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Text className="text-2xl font-bold text-white">Buat Kontrak Escrow</Text>

      <TextInput style={styles.input} accessibilityLabel="Judul" placeholder="Judul pekerjaan (mis. Desain logo)" placeholderTextColor="#666" value={title} onChangeText={setTitle} />
      <TextInput style={styles.input} accessibilityLabel="Alamat wallet" placeholder="Alamat wallet penyedia jasa" placeholderTextColor="#666" autoCapitalize="none" value={providerAddress} onChangeText={setProviderAddress} />
      <TextInput style={styles.input} keyboardType="decimal-pad" accessibilityLabel="Nominal" placeholder="Nominal (SOL)" placeholderTextColor="#666" value={amount} onChangeText={setAmount} />

      <View className="flex-row gap-2">
        {SUPPORTED_ASSETS.slice(0, 2).map((a) => (
          <Text key={a.id} onPress={() => setAsset(a)} className={`rounded-xl px-4 py-2 text-sm ${a.id === asset.id ? 'bg-violet-600 text-white' : 'bg-neutral-900 text-neutral-400'}`}>
            {a.label}
          </Text>
        ))}
      </View>

      <Text onPress={() => checkRisk(asset.id)} className="text-violet-400 font-semibold">
        {checking ? 'Mengecek pasar...' : '🔍 Cek pasar (CoinGecko) sebelum bayar'}
      </Text>

      {risk && (
        <View className="rounded-2xl bg-neutral-900 p-4 gap-1">
          <Text className="text-white font-bold">
            {risk.name} · ${risk.priceUsd ? risk.priceUsd.toLocaleString() : '-'}
          </Text>
          <Text className="text-xs text-neutral-400">
            24h: {risk.change24h !== null ? `${risk.change24h.toFixed(2)}%` : '-'} · Volume ${risk.volumeUsd ? Math.round(risk.volumeUsd).toLocaleString() : '-'}
          </Text>
          <Text className={`text-xs font-semibold ${risk.riskLevel === 'high' ? 'text-red-400' : risk.riskLevel === 'medium' ? 'text-amber-400' : 'text-green-400'}`}>
            Risiko: {risk.riskLevel.toUpperCase()}
          </Text>
          {risk.riskNotes.map((n, i) => (
            <Text key={i} className="text-xs text-neutral-500">• {n}</Text>
          ))}
          <Text className="text-[10px] text-neutral-600 mt-1">{CG_ATTRIBUTION}</Text>
        </View>
      )}

      {error && <Text className="text-xs text-red-500">{error}</Text>}

      <Text onPress={submit} className="rounded-2xl bg-violet-600 py-4 text-center font-bold text-white">
        Lanjut → Deposit ke Escrow
      </Text>
      <Text className="text-[10px] text-neutral-600">{CG_ATTRIBUTION}</Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    color: '#fff',
    backgroundColor: '#111',
  },
})
