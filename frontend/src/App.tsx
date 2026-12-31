import { QueryClientProvider } from '@tanstack/react-query'
import { BriefcaseBusiness, Building, Kanban, LayoutDashboard, UsersRound } from 'lucide-react'
import { useState } from 'react'
import {
  createBrowserRouter,
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  type RouteObject,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { ColorModeButton } from './components/color-mode-button'
import { Page, Panel } from './components/page'
import { EmptyState } from './components/states'
import { ContactPage } from './features/contacts/contact-page'
import { ContactsPage } from './features/contacts/contacts-page'
import { DashboardPage } from './features/dashboard/dashboard-page'
import { DealPage } from './features/deals/deal-page'
import { DealsPage } from './features/deals/deals-page'
import { OrganizationPage } from './features/organizations/organization-page'
import { OrganizationsPage } from './features/organizations/organizations-page'
import { PipelinePage } from './features/pipeline/pipeline-page'
import { createQueryClient } from './lib/queries'

const SECTIONS = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Organizations', path: '/organizations', icon: Building },
  { name: 'Contacts', path: '/contacts', icon: UsersRound },
  { name: 'Deals', path: '/deals', icon: BriefcaseBusiness },
  { name: 'Pipeline', path: '/pipeline', icon: Kanban },
]

export const routes: RouteObject[] = [
  {
    element: <Shell />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export function App() {
  const [queryClient] = useState(createQueryClient)
  const [router] = useState(() => createBrowserRouter(routes))
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        position="bottom-right"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              'flex w-80 items-center gap-2.5 rounded-control bg-tooltip px-4 py-3 font-sans text-body text-tooltip-text shadow-float',
            success: '[&_svg]:text-tooltip-success',
            error: '[&_svg]:text-tooltip-error',
          },
        }}
      />
    </QueryClientProvider>
  )
}

function Shell() {
  // The key gives every page a fresh start, so nothing half-typed moves from one record to the next
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <Outlet key={pathname} />
      <ScrollRestoration />
    </div>
  )
}

/** Folds into icons on screens narrower than 1280px. */
function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-44 shrink-0 flex-col bg-panel px-2.5 py-4.5 max-[1280px]:w-14">
      <p className="px-2.5 pb-4.5 text-brand font-semibold tracking-tight max-[1280px]:h-10 max-[1280px]:pb-0">
        <span className="max-[1280px]:hidden">Accountable</span>
      </p>
      <nav aria-label="Sections" className="flex flex-col gap-0.5">
        {SECTIONS.map(({ name, path, icon: Icon }) => (
          <NavLink
            key={name}
            to={path}
            end={path === '/'}
            title={name}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-control px-2.5 py-1.75 font-medium ${isActive ? 'bg-cerulean-tint font-semibold' : 'text-muted hover:bg-page'}`
            }
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span className="max-[1280px]:sr-only">{name}</span>
          </NavLink>
        ))}
      </nav>
      <ColorModeButton />
    </aside>
  )
}

function NotFound() {
  return (
    <Page title="Page not found">
      <Panel>
        <EmptyState
          action={
            <Link className="link font-medium" to="/">
              Go to the dashboard
            </Link>
          }
        >
          There is nothing at this address.
        </EmptyState>
      </Panel>
    </Page>
  )
}
