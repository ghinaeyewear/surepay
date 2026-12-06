import { usePrivy } from '@privy-io/expo'
import { isDemoMode } from '@/features/surepay/data-access/demo-session'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import LoginScreen from '../login'
import CreateScreen from '../create'
import ContractScreen from '../contract/[id]'
import { getDemoView, onDemoViewChange } from '@/features/surepay/data-access/demo-session'
import { Text } from 'heroui-native'

import { SurepayHome } from '@/features/surepay/ui/home-dashboard'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export default function Wallet() {
  const { user } = usePrivy()
  const router = useRouter()

  if (!user && !isDemoMode()) {
    return <LoginScreen />
  }

  const [view, setView] = useState(getDemoView())
  useEffect(() => onDemoViewChange(() => setView(getDemoView())), [])
  if (view === 'create') {
    return <CreateScreen />
  }
  if (view.startsWith('contract:')) {
    return <ContractScreen contractId={view.slice('contract:'.length)} />
  }

  return <SurepayHome />
}
