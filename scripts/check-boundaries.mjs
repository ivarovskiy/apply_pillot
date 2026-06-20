#!/usr/bin/env node
// Dependency-boundary guard (no external deps). Verifies the architectural
// import rules that lint can't fully express across packages.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function collect(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === 'build') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collect(full, acc);
    else if (['.ts', '.tsx'].includes(extname(full))) acc.push(full);
  }
  return acc;
}

const IMPORT_RE =
  /(?:import|export)[^'"]*from\s*['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)|import\(\s*['"]([^'"]+)['"]\s*\)/g;

function importsOf(file) {
  const content = readFileSync(file, 'utf8');
  const specs = [];
  let match;
  while ((match = IMPORT_RE.exec(content))) specs.push(match[1] ?? match[2] ?? match[3]);
  return specs;
}

const violations = [];

function checkScope(label, srcDir, predicate) {
  for (const file of collect(join(root, srcDir))) {
    for (const spec of importsOf(file)) {
      const reason = predicate(spec);
      if (reason)
        violations.push(`${label}: ${file.replace(root, '')} imports "${spec}" — ${reason}`);
    }
  }
}

// 1. Frontend may only use @applypilot/shared-types; no ai-contracts/prisma/backend.
checkScope('frontend', 'apps/frontend/src', (s) => {
  if (s.startsWith('@applypilot/') && s !== '@applypilot/shared-types')
    return 'frontend may only depend on @applypilot/shared-types';
  if (s.startsWith('@prisma/')) return 'frontend must not import @prisma/client';
  return null;
});

// 2. ai-contracts must stay framework-free and SDK-free.
const aiBanned = [
  /^@nestjs\//,
  /^openai$/,
  /^@anthropic-ai\//,
  /^@aws-sdk\//,
  /^bullmq$/,
  /^ioredis$/,
  /^express$/,
  /^@prisma\//,
];
checkScope('ai-contracts', 'packages/ai-contracts/src', (s) =>
  aiBanned.some((re) => re.test(s)) ? 'ai-contracts must stay framework-free / SDK-free' : null,
);

// 3. shared-utils must have no internal ApplyPilot dependencies.
checkScope('shared-utils', 'packages/shared-utils/src', (s) =>
  s.startsWith('@applypilot/') ? 'shared-utils must not depend on internal packages' : null,
);

// 4. Backend domain modules must not import provider SDKs directly (use infra/ai).
checkScope('backend-domain', 'apps/backend/src/modules', (s) =>
  s === 'openai' || s.startsWith('openai/') || s.startsWith('@anthropic-ai/')
    ? 'provider SDKs must be imported only in infra/ai'
    : null,
);

if (violations.length > 0) {
  console.error('Dependency boundary violations:\n' + violations.map((v) => `  - ${v}`).join('\n'));
  process.exit(1);
}
console.log('Dependency boundaries OK.');
