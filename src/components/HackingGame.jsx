'use client';
import React, { useContext, useEffect, useRef, useState } from 'react';
import { GameContext } from '../context/GameContext';
import { calculateExploitDamage, calculateTraceGain, getExploitProfile, hasOpenPort, rankOpenPortExploits, useTraceDecoy, getOperationStance } from '../hackingSimulation';

// Red-Obscura's network is fictional and entirely simulated in this component.
const SIMULATED_HOSTS = [
  { ip: '10.0.1.2', name: 'archivo-norte', os: 'Linux', user: 'root', difficulty: 1, ports: '22, 80' },
  { ip: '10.0.1.3', name: 'estacion-azul', os: 'Windows', user: 'admin', difficulty: 2, ports: '80, 443' },
  { ip: '10.0.1.6', name: 'nodo-minero', os: 'Linux', user: 'miner', difficulty: 2, ports: '22, 3306' },
  { ip: '10.0.1.7', name: 'relay-admin', os: 'Windows', user: 'admin', difficulty: 2, ports: '22, 443' },
  { ip: '10.0.1.11', name: 'gateway', os: 'Network', user: 'system', difficulty: 4, ports: '53, 443' },
  { ip: '10.0.1.13', name: 'terminal-sur', os: 'Linux', user: 'operator', difficulty: 1, ports: '22, 8080' },
  { ip: '10.0.1.22', name: 'archivo-omega', os: 'Linux', user: 'root', difficulty: 3, ports: '22, 443, 5432' },
];

const OPERATION_HOSTS_REQUIRED = 3;

const INITIAL_LOGS = [
  'RED-OBSCURA // terminal de simulación v1.0',
  'Esta red es ficticia: los comandos no contactan sistemas reales.',
  'Escribe help para ver comandos disponibles.',
];

export default function HackingGame({ nodo, onWin, onFail }) {
  const { player } = useContext(GameContext);
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [command, setCommand] = useState('');
  const [discoveredHosts, setDiscoveredHosts] = useState([]);
  const [scanned, setScanned] = useState({});
  const [firewalls, setFirewalls] = useState({});
  const [selectedPorts, setSelectedPorts] = useState({});
  const [lastPorts, setLastPorts] = useState({});
  const [securedHosts, setSecuredHosts] = useState([]);
  const [trace, setTrace] = useState(0);
  const [decoyUsed, setDecoyUsed] = useState(false);
  const [stance, setStance] = useState('balanced');
  const [busy, setBusy] = useState(false);
  const logEndRef = useRef(null);
  const nodeName = nodo?.name || nodo?.nombre || 'Nodo desconocido';
  const nodeDifficulty = Math.max(1, Math.ceil((nodo?.defense || nodo?.seguridad || 10) / 25));

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [logs]);

  const addLog = (line) => setLogs((current) => [...current, line].slice(-60));
  const firewallFor = (host) => firewalls[host.ip] ?? (15 + host.difficulty * 10 + nodeDifficulty * 3);

  const execute = async (rawCommand) => {
    const input = rawCommand.trim();
    if (!input || busy) return;
    addLog(`> ${input}`);
    setCommand('');
    const [verb, ...args] = input.toLowerCase().split(/\s+/);
    const arg = args.join(' ');

    if (verb === 'help') {
      addLog('Comandos: help, status, range 10.0.1.1-30, hosts, scan <IP>, exploit <IP> <PUERTO>, stance <stealth|balanced|overdrive>, attack <IP>, decoy, clear');
      addLog('Tácticas: stealth sacrifica daño por menos rastreo; balanced no altera nada; overdrive daña más pero te expone. Alterna servicios para combo y guarda decoy (-25 rastreo).');
      addLog('Exploits disponibles: 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS, 3306 MySQL, 5432 PostgreSQL, 8080 Panel web.');
      return;
    }
    if (verb === 'clear') {
      setLogs([]);
      return;
    }
    if (verb === 'status') {
      addLog(`PC ONLINE | jugador: ${player?.username || 'hacker'} | RAM: ${player?.ram ?? 4} GB | créditos: ${player?.credits ?? 0} CR`);
      addLog(`Objetivo: ${nodeName} | seguridad: ${nodo?.defense ?? nodo?.seguridad ?? 'desconocida'}`);
      return;
    }
    if (verb === 'stance') {
      const selected = args[0];
      const available = ['stealth', 'balanced', 'overdrive'];
      if (!available.includes(selected)) {
        addLog(`Táctica actual: ${getOperationStance(stance).label}. Opciones: stance stealth | stance balanced | stance overdrive.`);
        return;
      }
      setStance(selected);
      const effects = getOperationStance(selected);
      const damageText = effects.damageBonus > 0 ? `+${effects.damageBonus}` : `${effects.damageBonus}`;
      const traceText = effects.traceBonus > 0 ? `+${effects.traceBonus}` : `${effects.traceBonus}`;
      addLog(`Táctica ${effects.label}: daño ${damageText}, rastreo por ataque ${traceText}. Puedes cambiarla antes del siguiente ataque.`);
      return;
    }
    if (verb === 'decoy') {
      const result = useTraceDecoy(trace, decoyUsed);
      if (!result.applied) {
        addLog(decoyUsed ? 'El señuelo ya se usó en esta operación.' : 'El rastreo está en 0%; guarda el señuelo para después.');
        return;
      }
      setTrace(result.trace);
      setDecoyUsed(true);
      addLog(`Señuelo desplegado: el equipo defensor pierde tu rastro. Rastreo ${trace}% → ${result.trace}%. Ya no queda otro señuelo esta operación.`);
      return;
    }
    if (verb === 'range') {
      const match = arg.match(/^10\.0\.1\.(\d{1,3})-(\d{1,3})$/);
      if (!match) {
        addLog('Sintaxis: range 10.0.1.1-30');
        return;
      }
      const start = Number(match[1]);
      const end = Number(match[2]);
      if (start < 1 || end > 254 || start > end || end - start > 253) {
        addLog('Rango inválido. Usa direcciones 10.0.1.1-254.');
        return;
      }
      const found = SIMULATED_HOSTS.filter((host) => {
        const lastOctet = Number(host.ip.split('.').at(-1));
        return lastOctet >= start && lastOctet <= end;
      });
      setDiscoveredHosts(found);
      addLog(`Escaneo simulado completado: ${end - start + 1} direcciones revisadas; ${found.length} hosts ficticios encontrados.`);
      addLog('Usa hosts para consultar los objetivos disponibles.');
      return;
    }
    if (verb === 'hosts') {
      if (discoveredHosts.length === 0) {
        addLog('Primero inicia el descubrimiento con: range 10.0.1.1-30');
        return;
      }
      discoveredHosts.forEach((host) => {
        addLog(`${host.ip}  ${host.name.padEnd(16)} ${host.os.padEnd(8)} dificultad ${host.difficulty} | puertos: ${host.ports}${scanned[host.ip] ? ' | inspeccionado' : ''}${securedHosts.includes(host.ip) ? ' | ✅ asegurado' : ''}`);
      });
      return;
    }
    if (verb === 'scan') {
      if (discoveredHosts.length === 0) {
        addLog('No hay hosts descubiertos. Ejecuta primero: range 10.0.1.1-30');
        return;
      }
      const host = discoveredHosts.find((item) => item.ip === arg);
      if (!host) {
        addLog('Host no encontrado en esta red simulada. Ejecuta hosts y copia una IP de la lista.');
        return;
      }
      if (securedHosts.includes(host.ip)) {
        addLog(`${host.name} ya está asegurado para esta operación.`);
        return;
      }
      setScanned((current) => ({ ...current, [host.ip]: true }));
      addLog(`HOST FOUND: ${host.ip} (${host.name})`);
      addLog(`OS: ${host.os} | usuario simulado: ${host.user} | puertos: ${host.ports}`);
      addLog(`Firewall: ${firewallFor(host)} puntos | protección estimada: ${host.difficulty}/5`);
      const rankedExploits = rankOpenPortExploits(host, {
        difficulty: host.difficulty,
        attackLevel: player?.scripts?.ataque?.level || 0,
        nodeDifficulty,
      });
      const recommended = rankedExploits[0];
      if (recommended) {
        addLog(`Mejor opción para empezar: exploit ${host.ip} ${recommended.port} (${recommended.name}, daño estimado ${recommended.damage}).`);
      } else {
        addLog(`No hay exploits disponibles para los puertos anunciados por ${host.ip}.`);
      }
      return;
    }
    if (verb === 'exploit') {
      const [ip, port] = args;
      if (!ip || !port) {
        addLog('Sintaxis: exploit <IP> <PUERTO>. Ejemplo ficticio: exploit 10.0.1.2 22');
        return;
      }
      const host = discoveredHosts.find((item) => item.ip === ip);
      if (!host) {
        addLog('Host no encontrado en esta red simulada. Ejecuta hosts y copia una IP de la lista.');
        return;
      }
      if (!scanned[host.ip]) {
        addLog(`Debes inspeccionar ${host.ip} primero: scan ${host.ip}`);
        return;
      }
      if (!hasOpenPort(host, port)) {
        addLog(`Puerto ${port} cerrado o no anunciado en ${host.ip}; no puedes seleccionarlo.`);
        return;
      }
      const profile = getExploitProfile(port);
      if (!profile) {
        addLog(`No tienes un exploit simulado para el puerto ${port}. Escribe help para ver los disponibles.`);
        return;
      }
      setSelectedPorts((current) => ({ ...current, [host.ip]: String(port) }));
      addLog(`Exploit ${profile.name} seleccionado para ${host.ip}:${port}. Ejecuta attack ${host.ip} para probarlo.`);
      return;
    }
    if (verb === 'attack') {
      if (discoveredHosts.length === 0) {
        addLog('No hay hosts descubiertos. Ejecuta primero: range 10.0.1.1-30');
        return;
      }
      const host = discoveredHosts.find((item) => item.ip === arg);
      if (!host) {
        addLog('Host no encontrado. Ejecuta hosts y usa una IP de la lista.');
        return;
      }
      if (!scanned[host.ip]) {
        addLog(`Debes inspeccionar ${host.ip} primero: scan ${host.ip}`);
        return;
      }
      const selectedPort = selectedPorts[host.ip];
      if (!selectedPort) {
        addLog(`Primero elige un servicio abierto: exploit ${host.ip} <PUERTO>.`);
        return;
      }
      if (firewallFor(host) === 0) {
        if (!securedHosts.includes(host.ip)) {
          addLog('Este host ya fue superado; continúa con otro host de la red.');
          return;
        }
        if (securedHosts.length < OPERATION_HOSTS_REQUIRED) {
          addLog(`Host ya asegurado. Operación: ${securedHosts.length}/${OPERATION_HOSTS_REQUIRED}; elige un objetivo diferente.`);
          return;
        }
        setBusy(true);
        addLog(`Los 3 accesos están listos. Reintentando la reclamación segura de ${nodeName}...`);
        try {
          const result = await onWin?.({ host, nodo });
          if (result?.success === false) addLog('La infiltración quedó lista, pero el servidor rechazó la conquista; revisa créditos o poder e inténtalo después.');
          else addLog('Nodo conquistado. Recompensas verificadas por el servidor.');
        } catch (error) {
          addLog(error?.message || 'La operación quedó lista, pero no se pudo guardar la conquista.');
        }
        setBusy(false);
        return;
      }
      setBusy(true);
      const remaining = firewallFor(host);
      const attackLevel = player?.scripts?.ataque?.level || 0;
      const profile = getExploitProfile(selectedPort);
      const comboBonus = lastPorts[host.ip] && lastPorts[host.ip] !== selectedPort ? 8 : 0;
      const stanceEffects = getOperationStance(stance);
      const traceGain = calculateTraceGain({difficulty: host.difficulty, comboBonus, stanceBonus: stanceEffects.traceBonus});
      const nextTrace = Math.min(100, trace + traceGain);
      if (nextTrace >= 100) {
        setTrace(30);
        setDecoyUsed(false);
        setDiscoveredHosts([]);
        setScanned({});
        setFirewalls({});
        setSelectedPorts({});
        setLastPorts({});
        setSecuredHosts([]);
        addLog('🚨 RASTREO AL 100%: el equipo defensor activa lockdown. La operación se reinició; bajaste el perfil, pero el rastreo residual queda en 30%. Vuelve a descubrir la red.');
        setBusy(false);
        return;
      }
      setTrace(nextTrace);
      const damage = calculateExploitDamage({port: selectedPort, difficulty: host.difficulty, attackLevel, nodeDifficulty, comboBonus, stanceBonus: stanceEffects.damageBonus});
      setLastPorts((current) => ({ ...current, [host.ip]: selectedPort }));
      const nextFirewall = Math.max(0, remaining - damage);
      setFirewalls((current) => ({ ...current, [host.ip]: nextFirewall }));
      addLog(`Exploit ${profile.name} (${stanceEffects.label}) contra ${host.ip}:${selectedPort}: -${damage} firewall (${nextFirewall} restantes)${comboBonus ? ' | combo: +8 daño, -8 rastreo' : ''} | +${traceGain}% rastreo.`);
      if (nextFirewall > 0) {
        const openPorts = String(host.ports).split(',').map((item) => item.trim()).filter((port) => port !== selectedPort);
        const alternative = openPorts.find((port) => getExploitProfile(port));
        if (alternative) addLog(`Hay otro servicio para probar: ${host.ip}:${alternative}. Puede ayudar a atravesar la defensa.`);
      }

      if (nextFirewall === 0) {
        const nextSecured = securedHosts.includes(host.ip) ? securedHosts : [...securedHosts, host.ip];
        setSecuredHosts(nextSecured);
        if (nextSecured.length < OPERATION_HOSTS_REQUIRED) {
          addLog(`HOST ASEGURADO: ${host.name}. Fase ${nextSecured.length}/${OPERATION_HOSTS_REQUIRED} completada. Encuentra y supera otro host distinto.`);
        } else {
          addLog(`CADENA DE ACCESO COMPLETA: ${OPERATION_HOSTS_REQUIRED}/${OPERATION_HOSTS_REQUIRED}. Solicitando la conquista de ${nodeName} al servidor...`);
          try {
            const result = await onWin?.({ host, nodo });
            if (result?.success === false) addLog('El servidor no confirmó la conquista; los accesos quedan listos para reintentar cuando cumplas sus requisitos.');
            else addLog('Nodo conquistado. Recompensas verificadas por el servidor.');
          } catch (error) {
            addLog(error?.message || 'La cadena quedó lista, pero no se pudo guardar la conquista. Ejecuta attack en este host para reintentar.');
          }
        }
      }
      setBusy(false);
      return;
    }
    addLog(`Comando desconocido: ${verb}. Escribe help.`);
  };

  return (
    <section style={{ background: '#080d18', border: '1px solid #00ff41', borderRadius: 8, padding: 14, color: '#b9ffca', fontFamily: 'monospace' }} aria-label="Terminal simulada de Red-Obscura">
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ color: '#00ff41', margin: '0 0 4px' }}>⌨ Terminal de intrusión simulada</h3>
          <div style={{ fontSize: 12, color: '#9ca3af' }}>Objetivo: {nodeName} · {player?.credits ?? 0} CR</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => execute('stance stealth')} disabled={busy || stance === 'stealth'} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>🫥 Sigilo</button>
          <button type="button" onClick={() => execute('stance balanced')} disabled={busy || stance === 'balanced'} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>⚖️ Equilibrada</button>
          <button type="button" onClick={() => execute('stance overdrive')} disabled={busy || stance === 'overdrive'} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>⚡ Sobrecarga</button>
          <button type="button" onClick={() => execute('decoy')} disabled={busy || decoyUsed || trace === 0} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>🎭 {decoyUsed ? 'Señuelo usado' : 'Desplegar señuelo (−25%)'}</button>
          <button type="button" onClick={onFail} disabled={busy} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>Volver al mapa</button>
        </div>
      </header>
      <div aria-label={`Progreso de operación: ${securedHosts.length} de ${OPERATION_HOSTS_REQUIRED} hosts; rastreo ${trace}%`} style={{ margin: '12px 0', padding: 9, border: '1px solid #00ff41', borderRadius: 5, color: '#b9ffca', fontSize: 12 }}>
        <strong>Operación: {Math.min(securedHosts.length, OPERATION_HOSTS_REQUIRED)}/{OPERATION_HOSTS_REQUIRED} hosts · táctica {getOperationStance(stance).label}</strong>
        <div style={{ height: 6, marginTop: 6, background: '#17221c', borderRadius: 4 }}><div style={{ width: `${Math.min(100, securedHosts.length / OPERATION_HOSTS_REQUIRED * 100)}%`, height: '100%', background: '#00ff41', borderRadius: 4 }} /></div>
        <strong style={{ display: 'block', marginTop: 8, color: trace >= 70 ? '#ff8585' : '#ffd166' }}>Rastreo enemigo: {trace}% / 100% · señuelo {decoyUsed ? 'usado' : 'disponible'}</strong>
        <div style={{ height: 5, marginTop: 4, background: '#17221c', borderRadius: 4 }}><div style={{ width: `${trace}%`, height: '100%', background: trace >= 70 ? '#ff4545' : '#ffd166', borderRadius: 4 }} /></div>
      </div>
      <div role="note" style={{ margin: '12px 0', padding: 9, border: '1px solid #52606d', borderRadius: 5, color: '#b6c8d6', fontSize: 12 }}>
        Simulación ficticia: asegura tres hosts distintos. Elige Sigilo (menos daño y rastreo), Equilibrada o Sobrecarga (más daño y exposición); cambia entre ataques. El señuelo reduce 25 puntos una vez. Al 100% hay lockdown; la conquista la confirma el servidor.
      </div>
      <div role="log" aria-live="polite" style={{ height: 280, overflowY: 'auto', background: '#020508', border: '1px solid #1f5134', padding: 10, borderRadius: 5, fontSize: 12, lineHeight: 1.55, overflowWrap: 'anywhere' }}>
        {logs.map((line, index) => <div key={`${index}-${line}`} style={{ color: line.startsWith('>') ? '#fff' : line.includes('ERROR') ? '#ff8585' : '#a7f3b6' }}>{line}</div>)}
        <div ref={logEndRef} />
      </div>
      <form onSubmit={(event) => { event.preventDefault(); execute(command); }} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <label htmlFor="red-obscura-command" style={{ alignSelf: 'center', color: '#00ff41' }}>root@red-obscura:~$</label>
        <input id="red-obscura-command" value={command} onChange={(event) => setCommand(event.target.value)} disabled={busy} autoComplete="off" spellCheck="false" aria-label="Comando de terminal" style={{ flex: 1, minWidth: 0, background: '#020508', color: '#fff', border: '1px solid #00ff41', borderRadius: 4, padding: 9, fontFamily: 'monospace' }} />
        <button type="submit" disabled={busy || !command.trim()} style={{ padding: '8px 12px', cursor: busy ? 'wait' : 'pointer' }}>{busy ? '...' : 'Ejecutar'}</button>
      </form>
      {nodo?.owner === player?.uid && <p style={{ color: '#ffd166', fontSize: 12 }}>Este nodo ya está bajo tu control; completar otra intrusión no dará recompensa.</p>}
    </section>
  );
}
