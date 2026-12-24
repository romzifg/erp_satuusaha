import ReactDOM from 'react-dom/client'
import {createInertiaApp, router} from '@inertiajs/react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {LoginPage} from './features/auth/LoginPage'

import './index.css'
import './pwa'

const client = new QueryClient({defaultOptions:{queries:{retry:1}}})
router.on('navigate', event => {
  if (event.detail.page.component === 'Login') client.clear()
})
createInertiaApp({
  resolve: name => name === 'Login' ? LoginPage : import('./Workspace').then(module => module.default),
  setup({el, App, props}) {
    ReactDOM.createRoot(el).render(<QueryClientProvider client={client}><App {...props}/></QueryClientProvider>)
  }
})
