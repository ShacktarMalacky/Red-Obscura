'use client';
import React, { useContext } from 'react';
import { GameContext } from '../context/GameContext';
import Login from '../components/Login';
import Dashboard from '../components/Dashboard';

function PageContent() {
  const { user, loading, connectionError } = useContext(GameContext);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: 'linear-gradient(135deg, #0a0e27 0%, #16213e 100%)',
        color: '#00ff41', fontSize: 20, fontFamily: 'monospace'
      }}>
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: 48, marginBottom: 20 }}>🔴 RED OSCURA</h1>
          <p style={{ marginTop: 20 }}>Conectando a la Red...</p>
          <div style={{ marginTop: 20, fontSize: 30, animation: 'spin 1s linear infinite' }}>⟳</div>
          <p style={{ marginTop: 16, fontSize: 13 }}>Si la conexión falla, mostraremos el error en lugar de dejarte esperando.</p>
          <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <>
      {connectionError && (
        <div role="alert" style={{
          margin: '12px auto', maxWidth: 900, padding: '12px 16px',
          color: '#ffd166', background: '#241b12', border: '1px solid #8a6424',
          borderRadius: 8, fontFamily: 'monospace', overflowWrap: 'anywhere'
        }}>
          <strong>Problema de conexión Firebase:</strong> {connectionError}
          <button type="button" onClick={() => window.location.reload()} style={{ marginLeft: 12 }}>
            Reintentar
          </button>
        </div>
      )}
      {user ? <Dashboard /> : <Login />}
    </>
  );
}

export default function Home() {
  return <PageContent />;
}
