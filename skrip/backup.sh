#!/bin/sh
# Backup harian. Pasang di cron server: 0 1 * * * /jalur/proyek/skrip/backup.sh
# Kalau salah satu langkah gagal, tidak ada catatan backup berhasil dan pemantau mengirim peringatan.
set -eu
cd "$(dirname "$0")/.."
umask 077; t=$(mktemp); trap 'rm -f "$t"' EXIT
docker compose exec -T db pg_dump -U sekolah -Fc sekolah > "$t"
docker compose exec -T web npm run --silent backup < "$t"
