import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './ui/styles/global.css'
import './ui/styles/industry-edition.css'
import './ui/styles/engine.css'
import './ui/styles/desktop.css'
import './ui/styles/atelier.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
