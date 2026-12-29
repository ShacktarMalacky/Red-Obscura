'use client';
import React, { createContext, useState, useEffect } from 'react';
import { auth, db, isFirebaseConfigured } from '../firebase';
import { onAuthStateChanged, sendEmailVerification } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { ensurePlayer, mine } from '../gameActions';

export const GameContext = createContext();

export function GameProvider({ children }) {
  const [user, setUser] = useState(null);
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setConnectionError('Firebase no está configurado. Revisa las seis variables NEXT_PUBLIC_FIREBASE_* en el entorno.');
      setLoading(false);
      return undefined;
    }

    let active = true;
    let unsubPlayer = null;
    let authTimeout;

    const stopPlayerListener = () => {
      if (unsubPlayer) {
        unsubPlayer();
        unsubPlayer = null;
      }
    };

    // Never leave the interface showing an infinite connection spinner.
    authTimeout = setTimeout(() => {
      if (!active) return;
      setConnectionError('Firebase Authentication tardó demasiado en responder. Comprueba la red y la configuración del proyecto.');
      setLoading(false);
    }, 15000);

    const unsubAuth = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (!active) return;
        clearTimeout(authTimeout);
        setConnectionError('');
        stopPlayerListener();

        if (!firebaseUser) {
          setUser(null);
          setPlayer(null);
          setLoading(false);
          return;
        }

        setUser(firebaseUser);
        setPlayer(null);
        setLoading(false);

        if (!firebaseUser.emailVerified) {
          sendEmailVerification(firebaseUser).catch((error) => {
            console.error('Error al enviar verificación de correo:', error);
          });
        }

        // Subscribe with an explicit error callback so permission/network errors
        // are visible instead of silently leaving the player panel empty.
        unsubPlayer = onSnapshot(
          doc(db, 'jugadores', firebaseUser.uid),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              setPlayer(snap.data());
              setConnectionError('');
            }
          },
          (error) => {
            if (!active) return;
            console.error('Error al leer el perfil del jugador:', error);
            setConnectionError(error?.message || 'No se pudo leer el perfil del jugador en Firestore.');
          }
        );

        ensurePlayer().catch((error) => {
          if (!active) return;
          console.error('Error al inicializar el perfil:', error);
          setConnectionError(error?.message || 'No se pudo inicializar el perfil mediante Cloud Functions.');
        });
      },
      (error) => {
        if (!active) return;
        clearTimeout(authTimeout);
        console.error('Error de Firebase Authentication:', error);
        setConnectionError(error?.message || 'No se pudo establecer la sesión con Firebase Authentication.');
        setLoading(false);
        setUser(null);
        setPlayer(null);
      }
    );

    return () => {
      active = false;
      clearTimeout(authTimeout);
      unsubAuth();
      stopPlayerListener();
    };
  }, []);

  useEffect(() => {
    if (!player || !db || player.scripts?.mineria?.active !== true) return undefined;

    const interval = setInterval(() => {
      mine().catch((error) => {
        if (error?.code !== 'functions/resource-exhausted') {
          console.error('Error de minería:', error);
        }
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [player?.scripts?.mineria?.active, player?.uid]);

  return (
    <GameContext.Provider value={{ user, player, loading, connectionError }}>
      {children}
    </GameContext.Provider>
  );
}
