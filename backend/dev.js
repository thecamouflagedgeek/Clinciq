import { spawn } from 'node:child_process';

const children = [
  spawn('node', ['backend/server.js'], { stdio: 'inherit', shell: true }),
  spawn('node', ['backend/frontendDev.js'], { stdio: 'inherit', shell: true }),
];

const stop = (code = 0) => {
  children.forEach((child) => child.kill());
  process.exit(code);
};

children.forEach((child) => {
  child.on('exit', (code) => {
    if (code) stop(code);
  });
});

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
