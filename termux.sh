#!/usr/bin/env bash
set -euo pipefail

main() {
  local repo="https://github.com/naut21/TCAtlas.git"
  local branch="main"
  local dir="${BOT_DIR:-$HOME/TCAtlas}"

  local rst="" dim="" gray="" white="" cyan="" green="" bgreen="" byellow="" bred="" g1="" g2="" g3="" g4=""
  if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
    rst=$'\033[0m'
    dim=$'\033[2m'
    gray=$'\033[90m'
    white=$'\033[97m'
    cyan=$'\033[36m'
    green=$'\033[32m'
    bgreen=$'\033[1;92m'
    byellow=$'\033[1;93m'
    bred=$'\033[1;91m'
    g1=$'\033[38;5;121m'
    g2=$'\033[38;5;117m'
    g3=$'\033[38;5;147m'
    g4=$'\033[38;5;183m'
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
  rule() { printf "%s───────────────────────────────────────────────────%s\n" "$dim" "$rst"; }

  banner() {
    clear 2>/dev/null || true
    printf "%s╭─────────────────────  🤖  ──────────────────────╮%s\n" "$cyan" "$rst"
    printf "%s│%s  %s _____ ___     ____    _ _____ _      _   ___ %s %s│%s\n" "$cyan" "$rst" "$g1" "$rst" "$cyan" "$rst"
    printf "%s│%s  %s|_   _/ __|   / / /   /_\\_   _| |    /_\\ / __|%s %s│%s\n" "$cyan" "$rst" "$g2" "$rst" "$cyan" "$rst"
    printf "%s│%s  %s  | || (__   / / /   / _ \\| | | |__ / _ \\\\\\__ \\%s %s│%s\n" "$cyan" "$rst" "$g3" "$rst" "$cyan" "$rst"
    printf "%s│%s  %s  |_| \\___| /_/_/   /_/ \\_\\_| |____/_/ \\_\\___/%s %s│%s\n" "$cyan" "$rst" "$g4" "$rst" "$cyan" "$rst"
    printf "%s│%s %sWhatsApp bot%s %s•%s %sTermux Auto-Updater%s              %s│%s\n" "$cyan" "$rst" "$gray" "$rst" "$dim" "$rst" "$cyan" "$rst" "$cyan" "$rst"
    printf "%s╰─────────────────────────────────────────────────╯%s\n\n" "$cyan" "$rst"
  }

  status_box() {
    local state="$1" rev="$2" node_v="$3"
    local inner=47
    local pad_state=$((inner - 2 - ${#state}))
    local pad_node=$((inner - 6 - ${#node_v}))
    local pad_rev=$((inner - 9 - ${#rev}))
    [ "$pad_state" -lt 0 ] && pad_state=0
    [ "$pad_node" -lt 0 ] && pad_node=0
    [ "$pad_rev" -lt 0 ] && pad_rev=0

    printf "%s╭─ Termux ────────────────────────────────────────╮%s\n" "$green" "$rst"
    printf "%s│%s %s● %s%s%*s %s│%s\n" "$green" "$rst" "$bgreen" "$state" "$rst" "$pad_state" "" "$green" "$rst"
    printf "%s│%s %sNode:%s %s%s%s%*s %s│%s\n" "$green" "$rst" "$gray" "$rst" "$white" "$node_v" "$rst" "$pad_node" "" "$green" "$rst"
    printf "%s│%s %sVersión:%s %s%s%s%*s %s│%s\n" "$green" "$rst" "$gray" "$rst" "$white" "$rev" "$rst" "$pad_rev" "" "$green" "$rst"
    printf "%s╰─────────────────────────────────────────────────╯%s\n" "$green" "$rst"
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
    rule
    if command -v pkg >/dev/null 2>&1; then
      info "Instalando paquetes base en Termux (git, nodejs-lts, ffmpeg)..."
      pkg update -y && pkg install -y git nodejs-lts ffmpeg
    else
      error "Faltan dependencias (git, node, npm o ffmpeg). Instálalas primero."
      exit 1
    fi
  fi

  local node_ver major
  node_ver="$(node -v 2>/dev/null || echo 'v0')"
  major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$major" -lt 22 ]; then
    error "Se requiere Node.js 22 o superior (actual: $node_ver)."
    exit 1
  fi

  if [ -f "package.json" ] && [ -d ".git" ]; then
    dir="$PWD"
  elif [ ! -d "$dir/.git" ]; then
    rule
    info "Clonando repositorio en $dir..."
    git clone --depth 1 --branch "$branch" "$repo" "$dir"
  fi

  cd "$dir"

  while true; do
    rule
    info "Verificando actualizaciones en GitHub..."

    local before after state_label rev_label
    before="$(git rev-parse HEAD 2>/dev/null || echo "")"
    state_label="Repositorio sincronizado"
    rev_label="${before:0:7}"

    if git fetch --quiet --prune origin "$branch" 2>/dev/null; then
      local target
      target="$(git rev-parse "origin/$branch" 2>/dev/null || echo "$before")"
      if [ -n "$before" ] && [ "$before" != "$target" ]; then
        if git merge --ff-only --quiet "origin/$branch" 2>/dev/null; then
          after="$(git rev-parse HEAD)"
          local count
          count="$(git rev-list --count "$before..$after" 2>/dev/null || echo "?")"
          state_label="Actualizado correctamente"
          rev_label="${before:0:7} -> ${after:0:7} (+${count})"
          info "Nuevos cambios aplicados ($rev_label)."
        else
          state_label="Cambios locales activos"
          warn "Cambios locales detectados; omitiendo fast-forward."
        fi
      else
        info "Sin cambios pendientes (${before:0:7})."
      fi
    else
      state_label="Modo local sin red"
      warn "No se pudo contactar a GitHub; usando copia local."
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
      info "Instalando dependencias NPM..."
      GYP_DEFINES="android_ndk_path=''" npm_config_allow_git=all npm install --no-audit --no-fund
    fi

    status_box "$state_label" "${rev_label:-local}" "$node_ver"
    info "Iniciando ▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂..."

    local code=0
    node index.js || code=$?

    if [ "$code" -eq 0 ] || [ "$code" -eq 130 ] || [ "$code" -eq 143 ]; then
      info "Proceso finalizado correctamente."
      break
    fi

    warn "El bot se cerró (código: $code). Reiniciando en 3s..."
    sleep 3
  done
}

main "$@"
