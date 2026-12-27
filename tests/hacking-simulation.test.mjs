import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateExploitDamage, calculateTraceGain, getExploitProfile, hasOpenPort, rankOpenPortExploits} from '../src/hackingSimulation.js';

test('supported exploits map to named simulated services', () => {
  assert.equal(getExploitProfile(22).name, 'SSH');
  assert.equal(getExploitProfile('3306').name, 'MySQL');
  assert.equal(getExploitProfile(9999), null);
});

test('only ports listed on a discovered simulated host are open', () => {
  const host = {ports: '22, 80, 443'};
  assert.equal(hasOpenPort(host, 80), true);
  assert.equal(hasOpenPort(host, '443'), true);
  assert.equal(hasOpenPort(host, 3306), false);
});

test('exploit damage is deterministic and scales with script level', () => {
  const base = calculateExploitDamage({port: 80, difficulty: 1, attackLevel: 0, nodeDifficulty: 1});
  const upgraded = calculateExploitDamage({port: 80, difficulty: 1, attackLevel: 2, nodeDifficulty: 1});
  assert.equal(base, 24);
  assert.equal(upgraded, 36);
  assert.ok(upgraded > base);
  const combo = calculateExploitDamage({port: 80, difficulty: 1, attackLevel: 0, nodeDifficulty: 1, comboBonus: 8});
  assert.equal(combo, base + 8);
  assert.equal(calculateExploitDamage({port: 80, difficulty: 1, attackLevel: 0, nodeDifficulty: 1, comboBonus: 50}), base + 12);
});

test('unsupported ports cannot damage firewalls', () => {
  assert.equal(calculateExploitDamage({port: 25, difficulty: 1, attackLevel: 99, nodeDifficulty: 1}), 0);
});

test('open-port recommendations are ranked by estimated damage', () => {
  const ranked = rankOpenPortExploits(
    {ports: '22, 80, 443'},
    {difficulty: 1, attackLevel: 0, nodeDifficulty: 1},
  );
  assert.deepEqual(ranked.map(({port}) => port), ['22', '80', '443']);
  assert.ok(ranked[0].damage >= ranked[1].damage);
});

test('combo damage is bounded and finite', () => {
  const damage = calculateExploitDamage({port: 22, difficulty: 1, attackLevel: 0, nodeDifficulty: 1, comboBonus: 999});
  assert.equal(damage, calculateExploitDamage({port: 22, difficulty: 1, attackLevel: 0, nodeDifficulty: 1, comboBonus: 12}));
});

test('trace increases with harder hosts, combos reduce it, and values stay bounded', () => {
  assert.equal(calculateTraceGain({difficulty: 1}), 22);
  assert.equal(calculateTraceGain({difficulty: 4}), 34);
  assert.equal(calculateTraceGain({difficulty: 4, comboBonus: 8}), 26);
  assert.equal(calculateTraceGain({difficulty: 99}), 35);
});
