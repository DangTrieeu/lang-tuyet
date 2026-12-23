import { createRoot } from 'react-dom/client'
import { App } from './App'
import { boot } from './core/boot'
import './ui/styles.css'

boot()
createRoot(document.getElementById('root')!).render(<App />)
