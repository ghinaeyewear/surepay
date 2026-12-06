import { StyleSheet, TextInput, View } from 'react-native'
import { useState } from 'react'
import { useLoginWithEmail, usePrivy } from '@privy-io/expo'
import { Text } from 'heroui-native'
import { useRouter } from 'expo-router'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { createDemoSession, setDemoMode } from '@/features/surepay/data-access/demo-session'

export default function Login() {
  const { user } = usePrivy()
  const router = useRouter()
  const { sendCode, loginWithCode, state } = useLoginWithEmail()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)

  const busy = state.status === 'sending-code' || state.status === 'submitting-code'

  const submitEmail = async () => {
    setError(null)
    try {
      await sendCode({ email })
      setStage('code')
    } catch (e) {
      setError(String((e as Error).message ?? e))
    }
  }

  const submitCode = async () => {
    setError(null)
    try {
      await loginWithCode({ email, code })
    } catch (e) {
      setError(String((e as Error).message ?? e))
    }
  }

  return (
    <ShellUiPage>
      <View style={styles.wrap}>
        <Text className="text-3xl font-bold text-white">SUREPAY</Text>
        <Text className="text-base text-neutral-400">Don&apos;t pay on promises. Pay on proof.</Text>

        <View className="mt-10 w-full max-w-sm gap-4">
          {stage === 'email' ? (
            <>
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="email kamu"
                placeholderTextColor="#666"
                value={email}
                onChangeText={setEmail}
              />
              <Text onPress={submitEmail} style={[styles.btn, busy && { opacity: 0.5 }]}>
                {busy ? 'Mengirim kode...' : 'Kirim kode OTP'}
              </Text>
            </>
          ) : (
            <>
              <Text className="text-sm text-neutral-400">Cek email {email} — masukkan kode 6 digit.</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                placeholder="123456"
                placeholderTextColor="#666"
                value={code}
                onChangeText={setCode}
              />
              <Text onPress={submitCode} style={[styles.btn, busy && { opacity: 0.5 }]}>
                {busy ? 'Verifikasi...' : 'Masuk'}
              </Text>
            </>
          )}
          {error && <Text className="text-xs text-red-500">{error}</Text>}
          <Text
            onPress={() => {
              createDemoSession()
              setDemoMode(true)
              router.replace('/')
            }}
            className="text-center text-xs text-neutral-400 underline"
          >
            Masuk mode demo (wallet devnet lokal, tanpa email)
          </Text>
          <Text className="text-xs text-neutral-500">
            Login via Privy email — wallet Solana embedded dibuat otomatis.
          </Text>
        </View>
      </View>
    </ShellUiPage>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', padding: 24 },
  input: {
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    color: '#fff',
    backgroundColor: '#111',
  },
  btn: {
    backgroundColor: '#8B5CF6',
    color: '#fff',
    textAlign: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
})
