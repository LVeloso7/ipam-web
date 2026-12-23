import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import '@fontsource-variable/archivo'
import '@fontsource-variable/google-sans-code'
import './index.css'
import { PaginaVlansPadrao } from './paginas/PaginaVlansPadrao'
import { PaginaBusca } from './paginas/PaginaBusca'
import { Layout } from './components/Layout'
import { PaginaNaoEncontrada } from './paginas/PaginaNaoEncontrada'
import { PaginaPainel } from './paginas/PaginaPainel'
import { PaginaDominio } from './paginas/PaginaDominio'
import { PaginaSubRede } from './paginas/PaginaSubRede'
import { ProvedorSessao } from './ProvedorSessao'
import { PaginaUsuarios } from './paginas/PaginaUsuarios'
import { PaginaDominios } from './paginas/PaginaDominios'
import { PaginaPendencias } from './paginas/PaginaPendencias'
const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { path: 'busca', element: <PaginaBusca /> },
      { index: true, element: <PaginaPainel /> },
      { path: 'dominios/:dominioId', element: <PaginaDominio /> },
      { path: 'sub-redes/:subRedeId', element: <PaginaSubRede /> },
      { path: '*', element: <PaginaNaoEncontrada /> },
      { path: 'vlans-padrao', element: <PaginaVlansPadrao /> },
      { path: 'ajustes', element: <PaginaUsuarios /> },
      { path: 'usuarios', element: <Navigate to="/ajustes" replace /> },
      { path: 'dominios', element: <PaginaDominios /> },
      { path: 'pendencias', element: <PaginaPendencias /> },
    ],
  },
])

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Elemento #root não encontrado no index.html')

createRoot(raiz).render(
  <StrictMode>
    <ProvedorSessao>
      <RouterProvider router={router} />
    </ProvedorSessao>
  </StrictMode>,
)