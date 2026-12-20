import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './estilos/fontes.css'
import './estilos/variaveis.css'
import './estilos/global.css'
import './estilos/painel.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
