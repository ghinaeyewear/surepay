/**
 * Demo-mode session: a locally generated devnet wallet used for recorded
 * demos and judge installs without an email inbox (Privy remains the real
 * login path). Clearly labeled "Demo mode" in the UI.
 */
import { Keypair } from '@solana/web3.js'
import { createMMKV } from 'react-native-mmkv'

const mmkv = createMMKV({ id: 'surepay-demo-session' })

export type DemoSession = {
  address: string
  secretB64: string
}

export function getDemoSession(): DemoSession | null {
  const raw = mmkv.getString('session')
  if (!raw) return null
  try {
    return JSON.parse(raw) as DemoSession
  } catch {
    return null
  }
}

export function createDemoSession(): DemoSession {
  // Fixed devnet-only demo wallet (pre-funded from the faucet in CI/locally).
  const s: DemoSession = {
    address: 'HkrWq7e726CVpWY9F17S7uxHx8yYuZVf9hhhwZyk4pHk',
    secretB64: 'QvM2McxaaqqxGrZRGHTPKYultYqckSqpfNa7Bj6fiB349vOc4B4dM1kRLc5WumVVoUJh31Yf0OBBGSKnJ57fjw==',
  }
  mmkv.set('session', JSON.stringify(s))
  return s
}

export function isDemoMode(): boolean {
  return mmkv.getBoolean('demo') === true
}

export function setDemoMode(on: boolean) {
  mmkv.set('demo', on)
}

// Inline-demo navigation (expo-router push is bypassed for the demo flow).
export function getDemoView(): string {
  return mmkv.getString('view') ?? ''
}

let viewListeners: (() => void)[] = []

export function setDemoView(v: string) {
  mmkv.set('view', v)
  for (const l of viewListeners) l()
}

export function onDemoViewChange(l: () => void): () => void {
  viewListeners.push(l)
  return () => {
    viewListeners = viewListeners.filter((x) => x !== l)
  }
}
