import { BrowserRouter } from 'react-router-dom'
import ScrollAoTopo from './componentes/ScrollAoTopo.jsx'
import { AuthProvider } from './contextos/AuthContexto.jsx'
import Rotas from './rotas/rotas.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <ScrollAoTopo />

      <AuthProvider>
        <Rotas />
      </AuthProvider>
    </BrowserRouter>
  )
}
