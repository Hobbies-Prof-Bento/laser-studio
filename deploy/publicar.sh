#!/usr/bin/env bash
# Atualiza o site na VPS: baixa a versão nova do repositório e reinicia só o container do Laser Studio.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
docker compose -f deploy/docker-compose.yml up -d
sleep 2
curl -fsS -o /dev/null -w "laser-studio local: HTTP %{http_code}\n" http://127.0.0.1:8009/
