import React from 'react';
import TiendaCliente from './pages/TiendaCliente';
import VistaRespaldoEmergencia from './pages/VistaRespaldoEmergencia';

function App() {
  const ruta = window.location.pathname.replace(/\/+$/, '').toLowerCase();

  if (ruta === '/respaldo') {
    return <VistaRespaldoEmergencia />;
  }

  return <TiendaCliente />;
}

export default App;