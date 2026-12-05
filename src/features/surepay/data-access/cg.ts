/**
 * CoinGecko data access.
 * All requests go through our own proxy so no API key ships inside the APK.
 * Data by CoinGecko — https://www.coingecko.com (attribution required by the
 * CoinGecko attribution guide and shown in the UI wherever data is displayed).
 */
const CG_PROXY = 'https://surepay-cg-proxy.ghinaeyewearstore.workers.dev'

export const CG_ATTRIBUTION = 'Data by CoinGecko (api.coingecko.com)'

export type CgTokenRisk = {
  coinId: string
  symbol: string
  name: string
  priceUsd: number | null
  change24h: number | null
  volumeUsd: number | null
  marketCapUsd: number | null
  riskLevel: 'low' | 'medium' | 'high' | 'unknown'
  riskNotes: string[]
}

/** The tokens SUREPAY lets you denominate a service contract in. */
export const SUPPORTED_ASSETS = [
  { id: 'usd-coin', symbol: 'USDC', label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { id: 'solana', symbol: 'SOL', label: 'SOL', mint: 'So11111111111111111111111111111111111111112' },
  { id: 'sanchez', symbol: 'SANCHEZ', label: 'SANCHEZ (long tail)', mint: 'HUrd_vmmpkmAFjf9Bpeg9cKADE88uRYV8BgqTZSMpump' },
] as const

export async function fetchTokenRisk(coinId: string): Promise<CgTokenRisk> {
  const res = await fetch(`${CG_PROXY}/api/coins/${coinId}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`)
  if (!res.ok) throw new Error(`CoinGecko proxy error ${res.status}`)
  const j = await res.json()
  const md = j.market_data ?? {}
  const priceUsd = md.current_price?.usd ?? null
  const change24h = md.price_change_percentage_24h ?? null
  const volumeUsd = md.total_volume?.usd ?? null
  const marketCapUsd = md.market_cap?.usd ?? null

  const notes: string[] = []
  let level: CgTokenRisk['riskLevel'] = 'unknown'
  if (priceUsd !== null) {
    const volToMcap = marketCapUsd && marketCapUsd > 0 ? (volumeUsd ?? 0) / marketCapUsd : null
    if (coinId === 'usd-coin' || coinId === 'solana') level = 'low'
    else level = 'medium'
    if (change24h !== null && Math.abs(change24h) > 15) {
      notes.push(`Volatilitas tinggi: ${change24h.toFixed(1)}% dalam 24 jam`)
      level = 'high'
    }
    if (volToMcap !== null && volToMcap < 0.01) {
      notes.push('Likuiditas rendah relatif terhadap market cap')
      if (level !== 'high') level = 'medium'
    }
    if (volumeUsd !== null && volumeUsd < 50_000) {
      notes.push('Volume 24 jam sangat kecil, sulit keluar posisi')
      level = 'high'
    }
    if (!notes.length) notes.push('Likuiditas dan volatilitas dalam batas wajar')
  }
  return { coinId, symbol: (j.symbol ?? '').toUpperCase(), name: j.name, priceUsd, change24h, volumeUsd, marketCapUsd, riskLevel: level, riskNotes: notes }
}

/** Simple price check used on the release screen. */
export async function fetchSimplePrice(coinId: string): Promise<{ usd: number; usd24hChange: number | null } | null> {
  try {
    const res = await fetch(`${CG_PROXY}/api/simple/price?ids=${coinId}&vs_currencies=usd&include_24hr_change=true`)
    if (!res.ok) return null
    const j = await res.json()
    const d = j[coinId]
    if (!d) return null
    return { usd: d.usd, usd24hChange: d.usd_24h_change ?? null }
  } catch {
    return null
  }
}
