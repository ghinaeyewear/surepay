import { usePrivy } from '@privy-io/expo'
import { isDemoMode } from '@/features/surepay/data-access/demo-session'
import { Text } from 'heroui-native'
import { useRouter } from 'expo-router'
import LoginScreen from '../login'

import { SurepayHome } from '@/features/surepay/ui/home-dashboard'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export default function Wallet() {
  const { user } = usePrivy()
  const router = useRouter()

  if (!user && !isDemoMode()) {
    return <LoginScreen />
  }

  return <SurepayHome />
}
