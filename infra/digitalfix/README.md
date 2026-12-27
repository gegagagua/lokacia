# lokacia.ge on the digitalfix server

`infra/digitalfix/deploy.sh` builds on a developer machine and uploads finished files. The server (1 CPU, 2 GB) never builds.

| what | where |
|---|---|
| release | `/var/www/digitalfix/projects/lokacia/current` (previous one in `prev`) |
| secrets | `/var/www/digitalfix/projects/lokacia/shared/api.env` (mode 600, never in git) |
| photos | `/var/www/digitalfix/projects/lokacia/shared/storage` |
| processes | pm2 `lokacia-api` (127.0.0.1:4110), `lokacia-web` (localhost:3111) |
| nginx | `/etc/nginx/sites-available/lokacia.ge`, copy of `nginx.conf` here |
| database | PostgreSQL `df_lokacia`, role `df_lokacia` |

A release that does not answer within 40 seconds is replaced by the previous one.

## api.env

```
NODE_ENV=production
PORT=4110
HOST=127.0.0.1                 # only nginx may reach the API
APP_URL=https://lokacia.ge
API_URL=http://127.0.0.1:4110
DATABASE_URL=postgres://df_lokacia:...@127.0.0.1:5432/df_lokacia
QUEUE_DRIVER=inline            # the shared Redis may evict keys, so it is not used for jobs
JOBS_ENABLED=true
STORAGE_DRIVER=local
STORAGE_DIR=/var/www/digitalfix/projects/lokacia/shared/storage
JWT_ACCESS_SECRET= JWT_REFRESH_SECRET= IP_HASH_SALT= PAYMENTS_WEBHOOK_SECRET=   # openssl rand -hex 32, one per line
SMS_PROVIDER=sendivos
SMS_API_KEY=                   # Sendivos API key; must not be empty, without a real one nobody can log in
SMS_SENDER=
DODO_MODE=live                 # the pay button appears when all four DODO_ values are set (set on 2026-12-27)
DODO_API_KEY=
DODO_WEBHOOK_SECRET=           # webhook: https://lokacia.ge/api/v1/places/webhooks/dodo
DODO_PRODUCT_STANDARD=         # 39 GEL, one-time
DODO_PRODUCT_BUSINESS=         # 79 GEL, one-time
```

After a change: `pm2 startOrReload /var/www/digitalfix/projects/lokacia/current/ecosystem.config.cjs --update-env`.

## First admin

Log in once at `/login`, then on the server:
`sudo -u postgres psql df_lokacia -c "update users set role='admin' where phone='+995...'"` and log in again.
