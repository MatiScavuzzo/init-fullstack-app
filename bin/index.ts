#!/usr/bin/env bun

import {
  cancel,
  confirm,
  intro,
  isCancel,
  outro,
  select,
  spinner,
  text,
} from '@clack/prompts';
import { generateProject } from '../src/generator';

async function main() {
  intro('init-fullstack-app: A CLI tool to initialize a new fullstack project');

  const projectName = await text({
    message: "What's the name of your project?",
    placeholder: 'my-new-project',
    validate: (value) => {
      if (!value) return 'Project name is required';
    },
  });

  if (typeof projectName !== 'string') {
    cancel('Operation cancelled');
    process.exit(0);
  }

  const structure = await select({
    message: 'Choose the project structure',
    options: [
      {
        value: 'monorepo',
        label: 'Monorepo (with Turborepo)',
        hint: 'backend/ and frontend/ in the same folder (Recommended for larger projects)',
      },
      {
        value: 'separate',
        label: 'Separate repositories',
        hint: 'backend-[name] and frontend-[name] as siblings (Recommended for smaller projects)',
      },
    ],
  });

  if (isCancel(structure)) {
    cancel('Operation cancelled');
    process.exit(0);
  }

  const packageManager = await select({
    message: 'Choose your package manager',
    options: [
      { value: 'npm', label: 'npm' },
      { value: 'yarn', label: 'yarn' },
      { value: 'bun', label: 'bun' },
      { value: 'pnpm', label: 'pnpm' },
    ],
  });

  if (isCancel(packageManager)) {
    cancel('Operation cancelled');
    process.exit(0);
  }

  const withAuth = await confirm({
    message: 'Do you want to include authentication with JWT?',
  });
  if (isCancel(withAuth)) {
    cancel('Operation cancelled');
    process.exit(0);
  }

  const withDocker = await confirm({
    message: 'Do you want to include Docker compose configuration?',
  });
  if (isCancel(withDocker)) {
    cancel('Operation cancelled');
    process.exit(0);
  }
  const withLint = await confirm({
    message: 'Do you want to include ESLint + Prettier configuration?',
  });
  if (isCancel(withLint)) {
    cancel('Operation cancelled');
    process.exit(0);
  }

  const s = spinner();
  s.start('Initializing project...');

  await generateProject({
    projectName,
    structure: structure as 'monorepo' | 'separate',
    packageManager: packageManager as 'npm' | 'yarn' | 'bun' | 'pnpm',
    withAuth: (withAuth as boolean) ?? false,
    withDocker: (withDocker as boolean) ?? false,
    withLint: (withLint as boolean) ?? false,
  });

  s.stop('Project initialized successfully!');

  const cdInstructions =
    structure === 'monorepo'
      ? `cd ${projectName}/(backend|frontend)`
      : `cd ${projectName}-backend  or  cd ${projectName}-frontend`;

  outro(`Ready to start coding!:
    ${cdInstructions}
    ${packageManager} run dev`);
}

main().catch((error) => {
  console.error('An error occurred:', error);
  process.exit(1);
});
