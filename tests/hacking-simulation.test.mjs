import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateExploitDamage, calculateTraceGain, getExploitProfile, hasOpenPort, rankOpenPortExploits, useTraceDecoy, getOperationStance} from '../src/hackingSimulation.js';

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
  assert.equal(calculateTraceGain({difficulty: 1}), 12);
  assert.equal(calculateTraceGain({difficulty: 2}), 15);
  assert.equal(calculateTraceGain({difficulty: 4}), 21);
  assert.equal(calculateTraceGain({difficulty: 4, comboBonus: 8}), 13);
  assert.equal(calculateTraceGain({difficulty: 99}), 30);
});

test('one-use decoy reduces trace without allowing reuse', () => {
  assert.deepEqual(useTraceDecoy(60, false), {trace: 35, used: true, applied: true});
  assert.deepEqual(useTraceDecoy(60, true), {trace: 60, used: true, applied: false});
  assert.deepEqual(useTraceDecoy(0, false), {trace: 0, used: false, applied: false});
});

test('starter route across two easy hosts and one medium host stays below lockdown', () => {
  const attacks = [{difficulty: 1}, {difficulty: 1}, {difficulty: 2}];
  const gains = attacks.flatMap(({difficulty}) => [calculateTraceGain({difficulty}), calculateTraceGain({difficulty, comboBonus: 8})]);
  const total = gains.reduce((sum, gain) => sum + gain, 0);
  assert.equal(total, 56);
  assert.ok(total < 100);
  const withSingleDecoy = total - 25;
  assert.ok(withSingleDecoy < total);
  assert.ok(withSingleDecoy < 100);
});

test('operation stances create a real bounded damage and trace tradeoff', () => {
  const stealth = getOperationStance('stealth');
  const balanced = getOperationStance('balanced');
  const overdrive = getOperationStance('overdrive');
  const options = {port: 80, difficulty: 2, attackLevel: 0, nodeDifficulty: 1};
  const stealthDamage = calculateExploitDamage({...options, stanceBonus: stealth.damageBonus});
  const balancedDamage = calculateExploitDamage(options);
  const overdriveDamage = calculateExploitDamage({...options, stanceBonus: overdrive.damageBonus});
  assert.ok(stealthDamage < balancedDamage);
  assert.equal(balancedDamage, calculateExploitDamage({...options, stanceBonus: balanced.damageBonus}));
  assert.ok(overdriveDamage > balancedDamage);
  const stealthTrace = calculateTraceGain({difficulty: 2, stanceBonus: stealth.traceBonus});
  const normalTrace = calculateTraceGain({difficulty: 2});
  const overdriveTrace = calculateTraceGain({difficulty: 2, stanceBonus: overdrive.traceBonus});
  assert.ok(stealthTrace < normalTrace);
  assert.ok(overdriveTrace > normalTrace);
  assert.ok(calculateTraceGain({difficulty: 99, stanceBonus: 999}) <= 30);
});

test('unknown operation stance safely falls back to balanced', () => {
  assert.deepEqual(getOperationStance('unknown'), getOperationStance('balanced'));
});
