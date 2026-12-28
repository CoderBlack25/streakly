import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/atkinson-hyperlegible-next'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.tsx'

// getElementById can return null, and strict TypeScript makes us handle that.
const root = document.getElementById('root')
if (!root) {
  throw new Error('Could not find the #root element in index.html')
}

// StrictMode renders components twice in development to expose impure ones.
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
