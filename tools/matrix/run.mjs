// Angular version matrix: installs the packed library into fresh SSR apps on each supported
// Angular major, in zone.js and zoneless mode, builds them, starts the SSR server and runs
// e2e/smoke.spec.ts against it (server HTML, hydration, sliding, lightbox, no console errors).
//
// Usage:
//   npm run build:lib && npm pack ./dist/ng-media-slider --pack-destination <dir>
//   node tools/matrix/run.mjs --tarball <dir>/ng-media-slider-x.y.z.tgz [--majors 20,21,22] [--modes zone,zoneless] [--work <dir>]
//
// Exit code is non-zero if any cell fails. A summary table is printed at the end.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => (arg.startsWith('--') ? [...pairs, [arg.slice(2), all[i + 1]]] : pairs), []),
);
const tarball = args.tarball && resolve(args.tarball);
const majors = (args.majors ?? '20,21,22').split(',').map(Number);
const modes = (args.modes ?? 'zone,zoneless').split(',');
const work = resolve(args.work ?? join(tmpdir(), 'nms-matrix'));
const isWindows = process.platform === 'win32';

if (!tarball || !existsSync(tarball)) {
  console.error('Pass --tarball <path to packed ng-media-slider .tgz>');
  process.exit(2);
}

function run(cmd, cmdArgs, cwd, extraEnv = {}) {
  const result = spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit', shell: isWindows, env: { ...process.env, ...extraEnv } });
  if (result.status !== 0) throw new Error(`${cmd} ${cmdArgs.join(' ')} failed in ${cwd} (exit ${result.status})`);
}

/** Small inline SVG images, so the check needs no network. */
const svg = (hue, label) =>
  'data:image/svg+xml;base64,' +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="hsl(${hue},60%,55%)"/><text x="20" y="160" font-size="40" fill="#fff">${label}</text></svg>`,
  ).toString('base64');

function writeApp(appDir, mode) {
  const src = join(appDir, 'src', 'app');
  const componentFile = ['app.ts', 'app.component.ts'].map((f) => join(src, f)).find(existsSync);
  const configFile = join(src, 'app.config.ts');
  if (!componentFile || !existsSync(configFile)) throw new Error(`Unexpected app layout in ${src}`);

  const images = Array.from({ length: 8 }, (_, i) => ({ image: svg(i * 45, `Slide ${i + 1}`), thumbImage: svg(i * 45, `${i + 1}`), title: `Slide ${i + 1}` }));
  const className = readFileSync(componentFile, 'utf8').match(/export class (\w+)/)[1];
  const selector = readFileSync(componentFile, 'utf8').match(/selector: '([^']+)'/)[1];
  writeFileSync(
    componentFile,
    `import { Component } from '@angular/core';
import { NgImageSliderComponent, SliderItem } from 'ng-media-slider';

@Component({
  selector: '${selector}',
  imports: [NgImageSliderComponent],
  template: \`<h1>Matrix check</h1><ng-image-slider [images]="images" [paginationShow]="true" />\`,
})
export class ${className} {
  images: SliderItem[] = ${JSON.stringify(images)};
}
`,
  );
  // Remove the generated template/style files the component no longer uses (keeps the build tidy).
  for (const f of readdirSync(src)) {
    if (/^app(\.component)?\.(html|css)$/.test(f)) rmSync(join(src, f));
    if (/\.spec\.ts$/.test(f)) rmSync(join(src, f));
  }

  // Force the change detection mode, whatever this Angular version's default is.
  let config = readFileSync(configFile, 'utf8');
  config = config
    .replace(/,?\s*provideZoneChangeDetection\([^)]*\)/g, '')
    .replace(/,?\s*provideZonelessChangeDetection\(\)/g, '')
    .replace(/provideZoneChangeDetection,?\s*|provideZonelessChangeDetection,?\s*/g, '');
  const provider = mode === 'zone' ? 'provideZoneChangeDetection({ eventCoalescing: true })' : 'provideZonelessChangeDetection()';
  const providerImport = mode === 'zone' ? 'provideZoneChangeDetection' : 'provideZonelessChangeDetection';
  config = config.replace(/import \{([^}]*)\} from '@angular\/core';/, (_, names) => `import {${names.replace(/,\s*$/, '')}, ${providerImport} } from '@angular/core';`);
  config = config.replace(/providers:\s*\[/, `providers: [${provider}, `);
  writeFileSync(configFile, config);

  // Polyfills and SSR host allow-list in angular.json.
  const angularJson = join(appDir, 'angular.json');
  const ng = JSON.parse(readFileSync(angularJson, 'utf8'));
  const project = Object.values(ng.projects)[0];
  const options = project.architect.build.options;
  const polyfills = (options.polyfills ?? []).filter((p) => p !== 'zone.js');
  options.polyfills = mode === 'zone' ? ['zone.js', ...polyfills] : polyfills;
  if (!options.polyfills.length) delete options.polyfills;
  const schema = join(appDir, 'node_modules/@angular/build/src/builders/application/schema.json');
  if (existsSync(schema) && JSON.parse(readFileSync(schema, 'utf8')).properties.security?.properties?.allowedHosts) {
    options.security = { ...(options.security ?? {}), allowedHosts: ['localhost', '127.0.0.1'] };
  }
  writeFileSync(angularJson, JSON.stringify(ng, null, 2));
}

async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server at ${url} did not start`);
}

async function checkCell(major, mode, port) {
  const cellDir = join(work, `ng${major}-${mode}`);
  rmSync(cellDir, { recursive: true, force: true });
  mkdirSync(cellDir, { recursive: true });
  run('npx', ['-y', `@angular/cli@${major}`, 'new', 'app', '--ssr', '--style=css', '--skip-git', '--skip-install', '--interactive=false', '--package-manager=npm'], cellDir);
  const appDir = join(cellDir, 'app');
  // The check never runs the generated app's own unit tests, so drop the test runner before
  // installing. Besides being faster, this avoids an npm 10 crash ("Cannot read properties of
  // null (reading 'edgesOut')") while resolving vitest 4's peer dependencies in Angular 21's template.
  const pkgFile = join(appDir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
  for (const dep of ['vitest', 'jsdom', '@vitest/browser', 'karma', 'jasmine-core']) delete pkg.devDependencies?.[dep];
  writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
  run('npm', ['install'], appDir);
  if (mode === 'zone') run('npm', ['install', 'zone.js'], appDir);
  run('npm', ['install', tarball], appDir);
  const version = JSON.parse(readFileSync(join(appDir, 'node_modules/@angular/core/package.json'), 'utf8')).version;
  writeApp(appDir, mode);
  run('npx', ['ng', 'build'], appDir);

  const serverEntry = join(appDir, 'dist/app/server/server.mjs');
  const server = spawn(process.execPath, [serverEntry], { env: { ...process.env, PORT: String(port) }, stdio: 'inherit' });
  try {
    await waitForServer(`http://localhost:${port}/`);
    run('npx', ['playwright', 'test', 'e2e/smoke.spec.ts'], root, {
      E2E_BASE_URL: `http://localhost:${port}`,
      E2E_NO_SERVER: '1',
      E2E_EXPECT_MODE: mode,
    });
  } finally {
    server.kill();
  }
  return version;
}

const results = [];
let port = 4510;
for (const major of majors) {
  for (const mode of modes) {
    const label = `Angular ${major} / ${mode}`;
    console.log(`\n=== ${label} ===`);
    try {
      const version = await checkCell(major, mode, port++);
      results.push({ cell: label, version, result: 'pass' });
    } catch (err) {
      results.push({ cell: label, version: '?', result: `FAIL: ${err.message}` });
    }
  }
}

console.log('\nVersion matrix (SSR build + hydrated browser smoke test):');
console.table(results);
process.exit(results.every((r) => r.result === 'pass') ? 0 : 1);
