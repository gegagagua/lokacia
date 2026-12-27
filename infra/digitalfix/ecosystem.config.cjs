// pm2 processes of lokacia.ge. Secrets come from shared/api.env on the server.
const fs = require('node:fs');
const ROOT = '/var/www/digitalfix/projects/lokacia';
const secrets = Object.fromEntries(
  fs
    .readFileSync(`${ROOT}/shared/api.env`, 'utf8')
    .split('\n')
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map(([, k, v]) => [k, v.replace(/^(['"])(.*)\1$/, '$2')]),
);
const common = { exec_mode: 'fork', instances: 1, max_memory_restart: '320M', time: true };
module.exports = {
  apps: [
    { ...common, name: 'lokacia-api', cwd: `${ROOT}/current/api`, script: 'bin/main.js', node_args: '--max-old-space-size=192', env: secrets },
    {
      ...common,
      name: 'lokacia-web',
      cwd: `${ROOT}/current/web/apps/web`,
      script: 'server.js',
      node_args: '--max-old-space-size=224',
      // must be localhost: Next normalises 127.0.0.1 to localhost and would treat the /en and /ru rewrites as another site
      env: { NODE_ENV: 'production', HOSTNAME: 'localhost', PORT: '3111', APP_URL: 'https://lokacia.ge', API_URL: 'http://127.0.0.1:4110', LEGACY_PORTAL: 'false', GTM_ID: 'GTM-W5ZTZ6KK' },
    },
  ],
};
