import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/atkinson-hyperlegible-next'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.tsx'
import { HabitsProvider } from './state/HabitsProvider.tsx'
import { createHabitStore } from './storage/habitStore.ts'

// getElementById can return null, and strict TypeScript makes us handle that.
const root = document.getElementById('root')
if (!root) {
  throw new Error('Could not find the #root element in index.html')
}

// Created outside React, so there is exactly one for the life of the page.
const store = createHabitStore()

// StrictMode renders components twice in development to expose impure ones.
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <HabitsProvider store={store}>
        <App />
      </HabitsProvider>
    </BrowserRouter>
  </StrictMode>,
)
