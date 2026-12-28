import { OverviewPage } from './features/overview/OverviewPage.tsx'
import { useToday } from './state/useToday.ts'

function App() {
  // Read in one place and passed down, so the whole page changes day together.
  const today = useToday()

  return <OverviewPage today={today} />
}

export default App
