#!/usr/bin/env bash
# Версия: 1.1 (21.12) — нет сертификата: обычная строка в журнале вместо аннотации ::notice:: (она висела на каждой сборке). Откат: sign.sh 1.0.
# Версия: 1.0 (20.12) — подпись файлов Windows-клиента (exe, установщик), PLAN_WINDOWS.md, этап 4.
# Использование: bash windows/installer/sign.sh <файл> [<файл>...]
# Нужны секреты репозитория (передаются в окружение шагом workflow):
#   WIN_CERT_PFX_BASE64 — сертификат подписи кода (.pfx), закодированный в base64 одной строкой;
#   WIN_CERT_PASSWORD   — пароль к .pfx;
#   WIN_CERT_TIMESTAMP_URL — необязательно, сервер меток времени (по умолчанию DigiCert).
# Нет WIN_CERT_PFX_BASE64 — файлы остаются неподписанными, сборка продолжается (так сейчас и есть).
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "Использование: sign.sh <файл> [<файл>...]" >&2
  exit 2
fi

if [ -z "${WIN_CERT_PFX_BASE64:-}" ]; then
  echo "Сертификат подписи не задан (секрет WIN_CERT_PFX_BASE64): $* остаётся без подписи"
  exit 0
fi

# git bash не должен «переводить» ключи вида /fd в пути.
export MSYS2_ARG_CONV_EXCL='*'

SIGNTOOL="$(ls -d "/c/Program Files (x86)/Windows Kits/10/bin/"*/x64/signtool.exe 2>/dev/null | sort -V | tail -n 1 || true)"
if [ -z "$SIGNTOOL" ]; then
  echo "::error::signtool.exe не найден (Windows SDK на раннере)"
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
printf '%s' "$WIN_CERT_PFX_BASE64" | tr -d '\r\n ' | base64 -d > "$TMP/cert.pfx"
PFX_WIN="$(cygpath -w "$TMP/cert.pfx")"
TS="${WIN_CERT_TIMESTAMP_URL:-http://timestamp.digicert.com}"

for f in "$@"; do
  test -f "$f"
  F_WIN="$(cygpath -w "$f")"
  "$SIGNTOOL" sign /fd SHA256 /f "$PFX_WIN" /p "${WIN_CERT_PASSWORD:-}" /tr "$TS" /td SHA256 /d "LifeTracker" "$F_WIN"
  # Проверка цепочки доверия: для сертификата не от публичного центра может не пройти — это предупреждение, а не ошибка.
  "$SIGNTOOL" verify /pa "$F_WIN" || echo "::warning::Подпись $f поставлена, но цепочка доверия на раннере не подтверждена"
  echo "Подписан: $f"
done
