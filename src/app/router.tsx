import { createBrowserRouter, Navigate } from 'react-router'
import { RequireAuth } from '../features/auth/RequireAuth'
import { Layout } from './Layout'
import { NotFoundPage } from './NotFoundPage'

export const routes = [
  {
    path: '/login',
    lazy: async () => ({ Component: (await import('../features/auth/LoginPage')).LoginPage }),
  },
  {
    path: '/reset-password',
    lazy: async () => ({
      Component: (await import('../features/auth/ResetPasswordPage')).ResetPasswordPage,
    }),
  },
  {
    path: '/i/:token',
    lazy: async () => ({ Component: (await import('../features/share/InvitePage')).InvitePage }),
  },
  {
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        path: 'dashboard',
        lazy: async () => ({
          Component: (await import('../features/dashboard/DashboardPage')).DashboardPage,
        }),
      },
      {
        path: 'scan',
        lazy: async () => ({ Component: (await import('../features/scan/ScanPage')).ScanPage }),
      },
      {
        path: 'study/:deckId?',
        lazy: async () => ({ Component: (await import('../features/study/StudyPage')).StudyPage }),
      },
      {
        path: 'quiz/:deckId?',
        lazy: async () => ({ Component: (await import('../features/quiz/QuizPage')).QuizPage }),
      },
      {
        path: 'friends',
        lazy: async () => ({ Component: (await import('../features/friends/FriendsPage')).FriendsPage }),
      },
      {
        path: 'decks/:deckId',
        lazy: async () => ({ Component: (await import('../features/decks/DeckPage')).DeckPage }),
      },
      {
        path: 'decks/:deckId/settings',
        lazy: async () => ({
          Component: (await import('../features/decks/DeckSettingsPage')).DeckSettingsPage,
        }),
      },
      {
        path: 'decks/:deckId/share',
        lazy: async () => ({ Component: (await import('../features/share/ShareDeckPage')).ShareDeckPage }),
      },
      {
        path: 'admin/:tab?',
        lazy: async () => ({ Component: (await import('../features/admin/AdminPage')).AdminPage }),
      },
      {
        path: 'account',
        lazy: async () => ({ Component: (await import('../features/account/AccountPage')).AccountPage }),
      },
      {
        path: 'library',
        lazy: async () => ({ Component: (await import('../features/decks/LibraryPage')).LibraryPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
