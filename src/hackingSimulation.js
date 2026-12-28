const EXPLOIT_PROFILES = {
  '22': {name: 'SSH', base: 30, scale: 6},
  '53': {name: 'DNS', base: 24, scale: 5},
  '80': {name: 'HTTP', base: 28, scale: 6},
  '443': {name: 'HTTPS', base: 22, scale: 5},
  '3306': {name: 'MySQL', base: 34, scale: 4},
  '5432': {name: 'PostgreSQL', base: 32, scale: 4},
  '8080': {name: 'Panel web', base: 36, scale: 5},
};

export function getExploitProfile(port) {
  return EXPLOIT_PROFILES[String(port)] || null;
}

export function calculateExploitDamage({port, difficulty, attackLevel, nodeDifficulty, comboBonus = 0}) {
  const profile = getExploitProfile(port);
  if (!profile) return 0;
  const safeDifficulty = Math.max(1, Number(difficulty) || 1);
  const safeAttackLevel = Math.max(0, Number(attackLevel) || 0);
  const safeNodeDifficulty = Math.max(1, Number(nodeDifficulty) || 1);
  const safeComboBonus = Math.max(0, Math.min(12, Math.floor(Number(comboBonus) || 0)));
  return Math.max(8, profile.base + safeAttackLevel * profile.scale + safeComboBonus - safeDifficulty * 3 - safeNodeDifficulty);
}

export function hasOpenPort(host, port) {
  return String(host?.ports || '').split(',').map((item) => item.trim()).includes(String(port));
}

export function rankOpenPortExploits(host, options) {
  return String(host?.ports || '')
    .split(',')
    .map((port) => port.trim())
    .filter((port) => getExploitProfile(port))
    .map((port) => ({
      port,
      name: getExploitProfile(port).name,
      damage: calculateExploitDamage({...options, port}),
    }))
    .sort((left, right) => right.damage - left.damage || Number(left.port) - Number(right.port));
}

export function calculateTraceGain({difficulty, comboBonus = 0}) {
  const safeDifficulty = Math.max(1, Number(difficulty) || 1);
  const safeComboBonus = Math.max(0, Math.min(12, Math.floor(Number(comboBonus) || 0)));
  return Math.max(8, Math.min(24, 9 + safeDifficulty * 3 - safeComboBonus));
}

export function useTraceDecoy(trace, alreadyUsed) {
  const safeTrace = Math.max(0, Math.min(100, Number(trace) || 0));
  if (alreadyUsed || safeTrace === 0) return {trace: safeTrace, used: alreadyUsed, applied: false};
  return {trace: Math.max(0, safeTrace - 25), used: true, applied: true};
}
