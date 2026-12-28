import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/atkinson-hyperlegible-next'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.tsx'
import { useHabits } from './state/useHabits.ts'
import { createHabitStore } from './storage/habitStore.ts'

// getElementById can return null, and strict TypeScript makes us handle that.
const root = document.getElementById('root')
if (!root) {
  throw new Error('Could not find the #root element in index.html')
}

// The habits live outside React, so loading starts before the first render.
void useHabits.getState().actions.start(createHabitStore())

// StrictMode renders components twice in development to expose impure ones.
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
