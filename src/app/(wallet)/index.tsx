import { usePrivy } from '@privy-io/expo'
import { isDemoMode } from '@/features/surepay/data-access/demo-session'
import { Text } from 'heroui-native'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'

import { SurepayHome } from '@/features/surepay/ui/home-dashboard'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export default function Wallet() {
  const { user } = usePrivy()
  const router = useRouter()

  useEffect(() => {
    if (!user && !isDemoMode()) router.replace('/login')
  }, [user, router])

  if (!user && !isDemoMode()) {
    return (
      <ShellUiPage>
        <Text className="mt-20 text-center text-neutral-500">Buka Login...</Text>
      </ShellUiPage>
    )
  }

  return <SurepayHome />
}
