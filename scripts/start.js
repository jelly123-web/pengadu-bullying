const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const docker = spawn('docker', ['compose', 'up', '-d', '--build', 'postgres', 'backend', 'frontend'], {
  cwd: root,
  stdio: 'inherit',
});

docker.on('error', (error) => {
  console.error(`Docker Compose tidak dapat dijalankan: ${error.message}`);
  process.exitCode = 1;
});

docker.on('exit', (code) => {
  if (code !== 0) {
    process.exitCode = code || 1;
    return;
  }

  console.log('\nRuang Aman aktif:');
  console.log('Frontend: http://localhost:5173');
  console.log('Backend:  http://localhost:3000');
  console.log('Untuk menghentikan layanan: docker compose stop backend frontend postgres');
});
