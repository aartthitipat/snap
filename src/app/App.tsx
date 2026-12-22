import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { AuthProvider } from '../features/auth/AuthProvider'
import { IntroOverlay } from '../features/onboarding/IntroOverlay'
import { queryClient } from '../lib/queryClient'
import { router } from './router'

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <IntroOverlay />
      </AuthProvider>
    </QueryClientProvider>
  )
}
