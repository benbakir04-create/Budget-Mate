import { spawn } from 'node:child_process';

const child = spawn('npm', ['--prefix', 'frontend', 'run', 'dev'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, VITE_DEMO_MODE: 'true' },
});

child.on('exit', code => process.exit(code ?? 0));
