import { PrivyProvider } from '@privy-io/expo'

/**
 * Privy powers SUREPAY's email login and the embedded Solana wallet used to
 * fund and release escrow contracts. App ID is client-side public.
 */
export function SurepayPrivyProvider({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId="cmxas09tu01l40hl3whv1u3nj"
      config={{
        embedded: {
          solana: { createOnLogin: 'all-users' },
        },
      }}
    >
      {children}
    </PrivyProvider>
  )
}
