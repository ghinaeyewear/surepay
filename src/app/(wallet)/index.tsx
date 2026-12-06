import { usePrivy } from '@privy-io/expo'
import { isDemoMode } from '@/features/surepay/data-access/demo-session'
import { useRouter } from 'expo-router'
import LoginScreen from '../login'
import CreateScreen from '../create'
import ContractScreen from '../contract/[id]'
import { getDemoView, setDemoView } from '@/features/surepay/data-access/demo-session'
import { Text } from 'heroui-native'

import { SurepayHome } from '@/features/surepay/ui/home-dashboard'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export default function Wallet() {
  const { user } = usePrivy()
  const router = useRouter()

  if (!user && !isDemoMode()) {
    return <LoginScreen />
  }

  const view = getDemoView()
  if (view === 'create') {
    return (
      <ShellUiPage>
        <Text onPress={() => setDemoView('')} className="px-4 pt-2 text-neutral-400">← Kembali</Text>
        <CreateScreen />
      </ShellUiPage>
    )
  }
  if (view.startsWith('contract:')) {
    return (
      <ShellUiPage>
        <Text onPress={() => setDemoView('')} className="px-4 pt-2 text-neutral-400">← Kembali</Text>
        <ContractScreen contractId={view.slice('contract:'.length)} />
      </ShellUiPage>
    )
  }

  return <SurepayHome />
}
