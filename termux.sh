#!/usr/bin/env bash
set -euo pipefail

main() {
  local repo="https://github.com/naut21/TCAtlas.git"
  local branch="main"
  local dir="${BOT_DIR:-$HOME/TCAtlas}"

  local rst="" dim="" gray="" cyan="" bcyan="" bgreen="" byellow="" bred=""
  if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
    rst=$'\033[0m'
    dim=$'\033[2m'
    gray=$'\033[90m'
    cyan=$'\033[36m'
    bcyan=$'\033[1;36m'
    bgreen=$'\033[1;92m'
    byellow=$'\033[1;93m'
    bred=$'\033[1;91m'
  fi

  log() {
    printf "%s%s%s %s│%s %s%s%s %s\n" \
      "$dim" "$(date +%H:%M:%S)" "$rst" \
      "$gray" "$rst" \
      "$1" "$2" "$rst" "$3"
  }
  info() { log "$bgreen" "[ INFO ]" "$*"; }
  warn() { log "$byellow" "[ WARN ]" "$*"; }
  error() { log "$bred" "[ ERROR ]" "$*"; }
  rule() { printf "%s──────────────────────────────────────────────%s\n" "$dim" "$rst"; }

  banner() {
    clear 2>/dev/null || true
    printf "%s╭────────────── 🤖 ──────────────╮%s\n" "$cyan" "$rst"
    printf "%s│%s  %s▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂%s                 %s│%s\n" "$cyan" "$rst" "$bcyan" "$rst" "$cyan" "$rst"
    printf "%s│%s  %sWhatsApp bot%s %s•%s %sTermux Updater%s %s│%s\n" "$cyan" "$rst" "$gray" "$rst" "$dim" "$rst" "$cyan" "$rst" "$cyan" "$rst"
    printf "%s╰────────────────────────────────╯%s\n\n" "$cyan" "$rst"
  }

  on_exit() {
    printf "\n"
    warn "Cerrando monitor de Termux..."
    exit 0
  }
  trap on_exit INT TERM

  if [ ! -t 0 ] && [ -r /dev/tty ]; then
    exec < /dev/tty
  fi

  banner

  local missing=0
  for bin in git node npm ffmpeg; do
    if ! command -v "$bin" >/dev/null 2>&1; then
      missing=1
      break
    fi
  done

  if [ "$missing" -eq 1 ]; then
    if command -v pkg >/dev/null 2>&1; then
      info "Instalando paquetes base en Termux (git, nodejs-lts, ffmpeg)..."
      pkg update -y && pkg install -y git nodejs-lts ffmpeg
    else
      error "Faltan dependencias (git, node, npm o ffmpeg). Instálalas primero."
      exit 1
    fi
  fi

  local major
  major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$major" -lt 22 ]; then
    error "Se requiere Node.js 22 o superior (actual: $(node -v 2>/dev/null || echo 'desconocido'))."
    exit 1
  fi

  if [ -f "package.json" ] && [ -d ".git" ]; then
    dir="$PWD"
  elif [ ! -d "$dir/.git" ]; then
    info "Clonando repositorio en $dir..."
    git clone --depth 1 --branch "$branch" "$repo" "$dir"
  fi

  cd "$dir"

  while true; do
    rule
    info "Buscando actualizaciones en GitHub..."

    local before after
    before="$(git rev-parse HEAD 2>/dev/null || echo "")"

    if git fetch --quiet --prune origin "$branch" 2>/dev/null; then
      local target
      target="$(git rev-parse "origin/$branch" 2>/dev/null || echo "$before")"
      if [ -n "$before" ] && [ "$before" != "$target" ]; then
        if git merge --ff-only --quiet "origin/$branch" 2>/dev/null; then
          after="$(git rev-parse HEAD)"
          local count
          count="$(git rev-list --count "$before..$after" 2>/dev/null || echo "?")"
          info "Bot actualizado (${before:0:7} → ${after:0:7}, +${count} commit(s))."
        else
          warn "Hay cambios locales que impiden fast-forward; iniciando versión actual."
        fi
      else
        info "El repositorio ya está al día (${before:0:7})."
      fi
    else
      warn "Sin conexión a GitHub; iniciando con la versión local."
    fi

    after="$(git rev-parse HEAD 2>/dev/null || echo "")"
    local need_install=0
    if [ ! -d "node_modules" ]; then
      need_install=1
    elif [ -n "$before" ] && [ -n "$after" ] && [ "$before" != "$after" ]; then
      if git diff --name-only "$before" "$after" | grep -qE '^package(-lock)?\.json$'; then
        need_install=1
      fi
    fi

    if [ "$need_install" -eq 1 ]; then
      info "Sincronizando dependencias NPM..."
      npm_config_allow_git=all npm install --no-audit --no-fund
    fi

    info "Iniciando ▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂..."
    local code=0
    node index.js || code=$?

    if [ "$code" -eq 0 ] || [ "$code" -eq 130 ] || [ "$code" -eq 143 ]; then
      info "Bot detenido limpiamente."
      break
    fi

    warn "El proceso terminó con código $code. Reiniciando en 3s..."
    sleep 3
  done
}

main "$@"
