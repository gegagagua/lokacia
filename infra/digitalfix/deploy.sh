#!/usr/bin/env bash
# Build on this machine and deploy to https://lokacia.ge (server: digitalfix VPS).
# The server (1 CPU / 2 GB) is too small to build, so it only receives finished files:
# a Next.js standalone folder and the API bundled into one file.
#
#   infra/digitalfix/deploy.sh            # build, upload, migrate, restart, verify
#   infra/digitalfix/deploy.sh --build    # only build into .deploy/
#   infra/digitalfix/deploy.sh --upload   # send what --build made
#
# Secrets live only on the server, in $DEST/shared/api.env (see infra/digitalfix/README.md).
set -euo pipefail

HOST=${DEPLOY_HOST:-digitalfix@92.205.184.159}
DEST=/var/www/digitalfix/projects/lokacia
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/.deploy"
API_PORT=4110
WEB_PORT=3111
SHARP_VERSION=$(node -p "require('$ROOT/apps/api/node_modules/sharp/package.json').version")

cd "$ROOT"
if [[ "${1:-}" != "--upload" ]]; then
rm -rf "$OUT" && mkdir -p "$OUT/api/bin"

echo "▸ building packages and API"
pnpm exec turbo run build --filter=@lokacia/api --concurrency=4 --output-logs=errors-only
OPTIONAL=(@nestjs/microservices @nestjs/microservices/microservices.module class-validator class-transformer class-transformer/storage @fastify/static @nestjs/platform-fastify bufferutil utf-8-validate pino-pretty)
EXT=(--external:sharp); for m in "${OPTIONAL[@]}"; do EXT+=("--external:$m"); done
ESBUILD="$(ls -d "$ROOT"/node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | sort -V | tail -1)"
bundle() { "$ESBUILD" "$1" --bundle --platform=node --target=node22 --format=cjs --keep-names --log-level=error "${EXT[@]}" --outfile="$2"; }
bundle apps/api/dist/src/main.js "$OUT/api/bin/main.js"
bundle packages/db/src/migrate.ts "$OUT/api/bin/migrate.js"
cp -R packages/db/drizzle "$OUT/api/drizzle"
echo "{\"private\":true,\"dependencies\":{\"sharp\":\"$SHARP_VERSION\"}}" > "$OUT/api/package.json"

echo "▸ building web"
# Real environment variables win over the local .env, so nothing from this machine leaks into the build.
(cd apps/web && APP_URL=https://lokacia.ge NEXT_PUBLIC_APP_URL=https://lokacia.ge API_URL="http://127.0.0.1:$API_PORT" NEXT_PUBLIC_WS_URL= \
  NEXT_BASE_PATH= LEGACY_PORTAL=false NEXT_STANDALONE=1 NEXT_DIST_DIR=.next-prod pnpm build)
S=apps/web/.next-prod/standalone
cp -R "$S" "$OUT/web"
cp -R apps/web/.next-prod/static "$OUT/web/apps/web/.next-prod/static"
cp -R apps/web/public "$OUT/web/apps/web/public"
rm -rf "$OUT"/web/node_modules/.pnpm/@img+sharp-*darwin* "$OUT"/web/node_modules/@img/*darwin*
find "$OUT/web" -maxdepth 3 -name '.env*' -delete
cp infra/digitalfix/ecosystem.config.cjs "$OUT/ecosystem.config.cjs"
du -sh "$OUT/api" "$OUT/web"
fi
[[ "${1:-}" == "--build" ]] && exit 0

echo "▸ uploading"
ssh "$HOST" "mkdir -p $DEST/shared/storage $DEST/next $DEST/current; test -f $DEST/shared/api.env" || { echo "missing $DEST/shared/api.env on the server"; exit 1; }
# unchanged files are linked from the running release: quick upload, little disk space
rsync -az --delete --exclude node_modules/sharp --link-dest="$DEST/current" "$OUT/" "$HOST:$DEST/next/"

echo "▸ migrating and restarting"
ssh "$HOST" bash -s <<REMOTE
set -euo pipefail
cd $DEST/next/api
if [ -d $DEST/current/api/node_modules/sharp ] && cmp -s package.json $DEST/current/api/package.json; then
  cp -al $DEST/current/api/node_modules ./node_modules
else
  npm install --omit=dev --no-audit --no-fund --silent
fi
set -a; . $DEST/shared/api.env; set +a
node bin/migrate.js
rm -rf $DEST/prev && mv $DEST/current $DEST/prev && mv $DEST/next $DEST/current
cd $DEST/current
pm2 startOrReload ecosystem.config.cjs --update-env >/dev/null
pm2 save >/dev/null
ok() { curl -sf -o /dev/null --max-time 5 "\$1"; }
for i in \$(seq 40); do ok http://127.0.0.1:$API_PORT/v1/health && ok http://localhost:$WEB_PORT/en && exit 0; sleep 1; done
echo "new release is not healthy, putting the previous one back"
pm2 logs lokacia-api --lines 30 --nostream || true
if [ -f $DEST/prev/ecosystem.config.cjs ]; then
  rm -rf $DEST/failed && mv $DEST/current $DEST/failed && mv $DEST/prev $DEST/current
  cd $DEST/current && pm2 startOrReload ecosystem.config.cjs --update-env >/dev/null
fi
exit 1
REMOTE

echo "▸ verify"
for u in https://lokacia.ge/ https://lokacia.ge/api/v1/health https://lokacia.ge/sitemap.xml https://www.lokacia.ge/; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "$u")" "$u"
done
