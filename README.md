# SUREPAY — Don't pay on promises. Pay on proof.

SUREPAY is a native Android app (Solana Mobile track, Long Tail hackathon) for
**escrow between two people who don't trust each other yet**: paying a repair
technician, designer, photographer, or any service provider.

- Buyer creates a payment contract
- Funds are locked in escrow on Solana (devnet in this build)
- Provider finishes the work
- Handover is confirmed with a **QR code** (NFC-ready flow)
- Funds are released only after the confirmation step
- **CoinGecko measures the asset before payment**: price, 24h volatility, and
  liquidity are checked in-app before you commit or release funds

## Why it only makes sense on a phone

The trust problem in real-world service transactions happens face-to-face:
you hand over money before or after someone does physical work. SUREPAY puts
the whole flow — contract, market-data risk check, escrow deposit, QR/NFC
handover confirmation, release — in your pocket, with push-style status steps.

## Tech

- **Solana Mobile**: scaffolded from the official `expo-kit-wallet` template
  (`npx solana-mobile@latest create`), Mobile Wallet Adapter wired up via
  `@wallet-ui/react-native-kit` (Tools tab → connect/sign flows).
- **Privy**: email OTP login + embedded **Solana** wallet
  (`@privy-io/expo`) signs the escrow deposit.
- **CoinGecko**: market data (price, 24h change, volume, liquidity risk) is
  core to the flow — checked *before* funding and *before* release, with
  attribution on every screen showing data.
- **API key safety**: the CoinGecko key never ships in the APK. All requests
  go through our own proxy: https://surepay-cg-proxy.ghinaeyewearstore.workers.dev
  (Cloudflare Worker, key is a server-side constant only).
- **Escrow mechanics (devnet demo)**: a dedicated escrow keypair created on
  device receives the deposit; release transfers escrow → provider with a
  `SUREPAY:CONTRACT:<id>:RELEASE` memo. The roadmap upgrade is a custom
  Anchor program with PDA custody and dispute rules; this build demonstrates
  the end-to-end mobile flow (contract → fund → QR handover → release).

## Build

```bash
npx solana-mobile@latest create surepay -t expo-kit-wallet
npm install
npm run android:build     # expo prebuild -p android
cd android && ./gradlew assembleRelease
```

The APK works against **Solana devnet**. CoinGecko data is served by our
proxy worker (`surepay-cg-proxy.ghinaeyewearstore.workers.dev`), so no API
key is bundled.

Data attribution: **CoinGecko** (api.coingecko.com) shown wherever data is displayed.
