import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import bridgeModule from '@vkontakte/vk-bridge'

const bridge = bridgeModule?.default ?? bridgeModule
bridge.send?.('VKWebAppInit')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
