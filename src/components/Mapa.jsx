'use client';
import React, { useState, useEffect, useContext } from 'react';
import { GameContext } from '../context/GameContext';
import { db } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { claimNode, ensureWorld } from '../gameActions';
import HackingGame from './HackingGame';

export default function Mapa() {
  const { player } = useContext(GameContext);
  const [nodos, setNodos] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [terminalAbierta, setTerminalAbierta] = useState(false);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    ensureWorld().catch((error) => console.error('Error al preparar el mapa:', error));
    const unsub = onSnapshot(collection(db, 'nodos'), (snap) => {
      const nextNodos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setNodos(nextNodos);
      setSeleccionado((current) => current
        ? nextNodos.find((nodo) => nodo.id === current.id) || current
        : null);
    });
    return () => unsub();
  }, []);

  const conquistarConTerminal = async () => {
    if (!player?.uid || !seleccionado) {
      throw new Error('No se pudo verificar tu perfil o el nodo seleccionado.');
    }
    try {
      const result = await claimNode(seleccionado.id);
      if (!result.success) {
        throw new Error(`Ataque fallido: poder ${result.power} contra defensa ${result.defense}.`);
      }
      setMensaje(`¡Conquista completada: ${result.nodeName}! +${result.reward} créditos y +${result.xp} XP.`);
      setTerminalAbierta(false);
      return result;
    } catch (error) {
      throw error;
    }
  };

  const nodosPropios = nodos.filter((n) => n.owner === player?.uid).length;

  return (
    <div className="panel">
      <h2>🗺️ Mapa de la Red Oscura</h2>
      <p style={{ marginBottom: 10, fontSize: 13 }}>
        Elige un nodo y supera su terminal simulada para conquistarlo. Nodos bajo tu control:{' '}
        <strong style={{ color: '#ff1744' }}>{nodosPropios}</strong>
      </p>

      {mensaje && (
        <div role="status" style={{ background: 'rgba(0, 255, 65, 0.1)', border: '1px solid #00ff41', padding: 10, borderRadius: 5, marginBottom: 12, fontSize: 12 }}>
          {mensaje}
        </div>
      )}

      {!terminalAbierta && <>
        <div style={{ position: 'relative', width: '100%', height: 260, background: 'rgba(10, 14, 39, 0.6)', border: '1px solid rgba(0, 255, 65, 0.4)', borderRadius: 8, marginBottom: 15, overflow: 'hidden' }}>
          {nodos.map((nodo) => {
            const propio = nodo.owner === player?.uid;
            const ocupado = nodo.owner && !propio;
            const color = propio ? '#00ff41' : ocupado ? '#ff1744' : '#7dd3fc';
            return (
              <button
                key={nodo.id}
                type="button"
                onClick={() => { setSeleccionado(nodo); setMensaje(''); }}
                title={nodo.name}
                style={{ position: 'absolute', left: `${nodo.x}%`, top: `${nodo.y}%`, transform: 'translate(-50%, -50%)', width: 22, height: 22, borderRadius: '50%', background: color, border: seleccionado?.id === nodo.id ? '3px solid #fff' : `2px solid ${color}`, boxShadow: `0 0 12px ${color}`, cursor: 'pointer', padding: 0 }}
                aria-label={`Nodo ${nodo.name}`}
              />
            );
          })}
        </div>

        {seleccionado ? (
          <div style={{ border: '1px solid rgba(0, 255, 65, 0.4)', borderRadius: 6, padding: 12 }}>
            <h3 style={{ marginBottom: 8 }}>{seleccionado.name}</h3>
            <p style={{ fontSize: 13, marginBottom: 4 }}>🛡️ Defensa: {seleccionado.defense}</p>
            <p style={{ fontSize: 13, marginBottom: 4 }}>💰 Recompensa base: {seleccionado.reward}</p>
            <p style={{ fontSize: 13, marginBottom: 10 }}>👤 Controlado por: {seleccionado.owner ? (seleccionado.owner === player?.uid ? 'Ti' : seleccionado.ownerName || 'otro hacker') : 'Nadie'}</p>
            {seleccionado.owner === player?.uid ? (
              <button type="button" disabled style={{ width: '100%' }}>Nodo controlado por ti</button>
            ) : (
              <button type="button" onClick={() => { setMensaje(''); setTerminalAbierta(true); }} style={{ width: '100%' }}>
                ⌨ Abrir terminal simulada
              </button>
            )}
          </div>
        ) : (
          <p style={{ fontSize: 13, opacity: 0.8 }}>Selecciona un nodo del mapa para ver sus detalles.</p>
        )}
      </>}

      {terminalAbierta && seleccionado && (
        <HackingGame nodo={seleccionado} onWin={conquistarConTerminal} onFail={() => setTerminalAbierta(false)} />
      )}
    </div>
  );
}
