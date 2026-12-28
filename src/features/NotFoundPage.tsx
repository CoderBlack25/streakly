import { Link } from 'react-router'
import { usePageTitle } from '../components/usePageTitle.ts'

export function NotFoundPage() {
  usePageTitle('Page not found | Habit tracker')

  return (
    <main className="page">
      {/* tabIndex -1 lets usePageChange() move focus here. */}
      <h1 tabIndex={-1}>Page not found</h1>
      <p>There is no habit or page at this address.</p>
      <p>
        <Link to="/">All habits</Link>
      </p>
    </main>
  )
}
