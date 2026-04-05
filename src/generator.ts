import { mkdir, cp, readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { spawnSync } from 'bun';
import Handlebars from 'handlebars';
import { glob } from 'glob';

interface GenerateProjectOptions {
  projectName: string;
  structure: 'monorepo' | 'separate';
  packageManager: 'npm' | 'yarn' | 'bun' | 'pnpm';
  withAuth: boolean;
  withDocker: boolean;
  withLint: boolean;
}

async function generateProject(options: GenerateProjectOptions) {
  const {
    projectName,
    structure,
    packageManager,
    withAuth,
    withDocker,
    withLint,
  } = options;

  const cwd = process.cwd();
  const templatesDir = join(import.meta.dir, '../templates');
  const extrasDir = join(templatesDir, 'extras');

  const targets =
    structure === 'monorepo'
      ? {
          root: join(cwd, projectName),
          backend: join(cwd, projectName, 'backend'),
          frontend: join(cwd, projectName, 'frontend'),
        }
      : {
          root: null,
          backend: join(cwd, `${projectName}-backend`),
          frontend: join(cwd, `${projectName}-frontend`),
        };

  if (targets.root) await mkdir(targets.root, { recursive: true });

  await copyAndProcess(
    join(templatesDir, 'backend'),
    targets.backend,
    projectName,
  );
  await copyAndProcess(
    join(templatesDir, 'frontend'),
    targets.frontend,
    projectName,
  );

  if (withAuth) {
    await copyAndProcess(
      join(extrasDir, 'auth/backend'),
      targets.backend,
      projectName,
    );
    await appendAuthDeps(targets.backend, packageManager);
  }

  if (withDocker) {
    if (structure === 'monorepo') {
      await copyAndProcess(
        join(extrasDir, 'docker/monorepo'),
        targets.root!,
        projectName,
      );
    } else {
      const devopsDir = join(cwd, `${projectName}-devops`);
      await mkdir(devopsDir, { recursive: true });
      await copyAndProcess(
        join(extrasDir, 'docker/separate'),
        devopsDir,
        projectName,
      );
    }
  }

  if (withLint) {
    await copyAndProcess(join(extrasDir, 'lint'), targets.backend, projectName);
    await copyAndProcess(
      join(extrasDir, 'lint'),
      targets.frontend,
      projectName,
    );
    await appendLintDeps(targets.frontend, packageManager);
    await appendLintDeps(targets.backend, packageManager);
  }
}

async function copyAndProcess(src: string, dest: string, projectName: string) {
  await cp(src, dest, { recursive: true });

  const files = await glob('**/*', { cwd: dest, nodir: true });

  for (const file of files) {
    const filePath = join(dest, file);
    const content = await readFile(filePath, 'utf-8');
    const compiled = Handlebars.compile(content);
    const result = compiled({ projectName });
    await writeFile(filePath, result, 'utf-8');
  }
}

function install(packageManager: string, cwd: string) {
  spawnSync([packageManager, 'install'], {
    cwd,
    stdio: ['inherit', 'inherit', 'inherit'],
  });
}

async function appendAuthDeps(backendDir: string, packageManager: string) {
  const pkgPath = join(backendDir, 'package.json');
  const raw = await readFile(pkgPath, 'utf-8');
  const pkg = JSON.parse(raw);

  pkg.dependencies = {
    ...pkg.dependencies,
    '@nestjs/jwt': '^10.0.0',
    '@nestjs/passport': '^10.0.0',
    passport: '^0.6.0',
    'passport-jwt': '^4.0.0',
  };

  pkg.devDependencies = {
    ...pkg.devDependencies,
    '@types/passport-jwt': '^3.0.6',
  };

  await writeFile(pkgPath, JSON.stringify(pkg, null, 2), 'utf-8');
  await install(packageManager, backendDir);
}

async function appendLintDeps(repoDir: string, packageManager: string) {
  const pkgPath = join(repoDir, 'package.json');
  const raw = await readFile(pkgPath, 'utf-8');
  const pkg = JSON.parse(raw);

  pkg.devDependencies = {
    ...pkg.devDependencies,
    eslint: '^9.0.0',
    'typescript-eslint': '^8.0.0',
    'eslint-config-prettier': '^9.0.0',
    prettier: '^3.0.0',
  };

  await writeFile(pkgPath, JSON.stringify(pkg, null, 2), 'utf-8');
  await install(packageManager, repoDir);
}

export { generateProject };
