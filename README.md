# ▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂 🌿

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&duration=2800&pause=1000&color=22C55E&center=true&vCenter=true&width=520&lines=WhatsApp+Bot+%E2%80%A2+Sub-Bots+%E2%80%A2+SQLite+Nativo;Ligero%2C+R%C3%A1pido%2C+Estable+y+Minimalista" alt="▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂">
</p>

<p align="center">
  <img src="https://u.pone.rs/bjvydwdi.jpg" width="75%" alt="▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂">
</p>

> Bot de WhatsApp estético, minimalista y modular, desarrollado con **Bugleys** y **SQLite nativo** de Node.js 22 para el bot principal, sub-bots multi-cuenta y plugins.

<p align="center">
  <img src="https://img.shields.io/badge/Status-Activo-22c55e?style=flat" alt="Status">
  <img src="https://img.shields.io/badge/Node.js-v22+-16a34a?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Database-SQLite-2563eb?style=flat&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Engine-Bugleys-0f172a?style=flat&logo=whatsapp&logoColor=22c55e" alt="Bugleys">
</p>

<p align="center">
  <a href="https://chat.whatsapp.com/HEzprLJ2v5NI0imkAsg1kc">
    <img src="https://img.shields.io/badge/Grupo%20Oficial-WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Grupo Oficial">
  </a>
  <a href="https://github.com/naut21/TCAtlas">
    <img src="https://img.shields.io/badge/Repositorio-TC%20%2F%2F%20ATLAS-0f172a?style=for-the-badge&logo=github&logoColor=white" alt="Repositorio">
  </a>
</p>

> [!NOTE]
> **▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂** prioriza velocidad, bajo consumo de memoria y código limpio sin dependencias pesadas. Todo el estado de mensajes, sesiones y sub-bots corre sobre `node:sqlite` integrado.

---

## 🌱 Descripción

**▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂** es un bot de WhatsApp modular con soporte nativo para **sub-bots**, control de bot primario por grupo, stickers con audio, descargas multimedia y administración avanzada de grupos.

Su arquitectura comparte cachés en memoria entre instancias y concentra todas las sesiones de sub-bots en una sola base SQLite en modo `WAL`, logrando respuestas inmediatas y reconexión automática.

---

## 🪴 Requisitos

| Requisito | Descripción |
| --- | --- |
| **Git** | Clonar y actualizar el repositorio |
| **Node.js v22+** | Motor de ejecución con `node:sqlite` nativo |
| **FFmpeg** | Conversión de audio, video y stickers |

<p>
  <a href="https://git-scm.com/downloads"><img src="https://img.shields.io/badge/Git-0f172a?style=flat&logo=git&logoColor=22c55e" alt="Git"></a>
  <a href="https://nodejs.org/en/download"><img src="https://img.shields.io/badge/Node.js%2022+-1e3a8a?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js"></a>
  <a href="https://ffmpeg.org/download.html"><img src="https://img.shields.io/badge/FFmpeg-14532d?style=flat&logo=ffmpeg&logoColor=white" alt="FFmpeg"></a>
</p>

---

## 🌵 Instalación

<details open>
<summary><strong>🌾 Termux (Auto-Actualización)</strong></summary>

<br>

Instala paquetes base, clona el repositorio, actualiza automáticamente desde GitHub e inicia el bot con un solo comando:

```bash
curl -sL https://raw.githubusercontent.com/naut21/TCAtlas/main/termux.sh | bash
```

Si ya tienes el repositorio descargado, ejecútalo desde su carpeta:

```bash
bash termux.sh
```

> `termux.sh` verifica commits nuevos en cada arranque, sincroniza `npm install` únicamente si cambió `package.json` y reinicia el proceso automáticamente ante caídas.

</details>

<details>
<summary><strong>🍃 Linux / Ubuntu</strong></summary>

<br>

```bash
sudo apt update && sudo apt install -y git ffmpeg curl
```

```bash
git clone https://github.com/naut21/TCAtlas.git
cd TCAtlas
npm install
npm start
```

</details>

<details>
<summary><strong>🍀 Mantener el bot activo con PM2</strong></summary>

<br>

```bash
npm i -g pm2
pm2 start index.js --name atlas
pm2 save
pm2 logs atlas
```

Comandos útiles:

```bash
pm2 restart atlas
pm2 stop atlas
pm2 delete atlas
```

</details>

> 🦎 Al iniciar por primera vez podrás elegir en consola entre **Código QR** o **Pairing Code**.

---

## 🐸 Comandos principales

| Comando | Descripción |
| --- | --- |
| `.menu` | Muestra el menú interactivo por categorías |
| `.status` / `.ping` | Estado del sistema y latencia de respuesta |
| `.code [número]` | Vincula un sub-bot por código (detecta tu número automáticamente) |
| `.qr` | Vincula un sub-bot escaneando código QR |
| `.bots` | Lista el bot principal y los sub-bots activos (`★` primario) |
| `.bot on \| off` | Enciende o apaga tu sub-bot en el chat o grupo actual |
| `.logout` | Cierra y elimina la sesión del sub-bot actual |
| `.setprimary @bot` | Establece qué bot responderá en el grupo *(admins)* |
| `.delprimary` | Elimina el bot primario del grupo *(admins)* |
| `.s` / `.stickers` | Crea stickers (conserva audio en videos) y descarga packs |
| `.play` / `.play2` | Descarga audio o video de YouTube |
| `.tt` / `.ig` / `.fb` / `.sp` | Descargas de TikTok, Instagram, Facebook y Spotify |

---

## 🌳 Estructura del proyecto

```txt
TCAtlas/
├── cmds/
│   ├── Creator/
│   ├── Descargas/
│   ├── Grupos/
│   ├── Main/
│   ├── Stickers/
│   └── Subbots/
├── lib/
│   ├── api.js
│   ├── cache.js
│   ├── db.js
│   ├── handler.js
│   ├── logger.js
│   ├── serialize.js
│   ├── socket.js
│   └── subbot.js
├── config.js
├── index.js
├── termux.sh
└── package.json
```

---

## 🤖 Sistema de Sub-Bots

- **Multi-cuenta en un solo archivo**: todas las sesiones viven en `data/subbots.sqlite` sobre `node:sqlite`.
- **Detección automática de número**: `.code` resuelve el número real (`PN` / `LID`) automáticamente o permite indicarlo con `.code 50493059810`.
- **Enrutamiento inteligente**: si el bot primario asignado con `.setprimary` se desconecta, se apaga con `.bot off` o sale del grupo, los demás bots retoman respuesta sin bloquear el grupo.
- **Reconexión automática**: reconecta caídas de red con backoff y restaura todos los sub-bots al reiniciar el proceso principal.

---

## 🍃 API utilizada

Las funciones de búsqueda y descarga multimedia utilizan **Sylphy API**:

<table align="center">
  <tr>
    <td align="center" width="220">
      <a href="https://sylphyy.xyz">
        <img src="https://u.pone.rs/bjvydwdi.jpg" width="64" alt="Sylphy API"><br>
        <sub><b>sylphyy.xyz</b></sub>
      </a>
    </td>
  </tr>
</table>

> [!TIP]
> Si algún servicio externo presenta mantenimiento temporal, únicamente los comandos que dependan de ese endpoint se verán afectados.

---

## 🌲 Desarrolladores

<table align="center">
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/naut21">
        <img src="https://github.com/naut21.png?size=120" width="110" alt="naut21"><br>
        <sub><b>Naut</b></sub>
      </a>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/tesissqs">
        <img src="https://github.com/tesissqs.png?size=120" width="110" alt="tesissqs"><br>
        <sub><b>I'm Fz ~</b></sub>
      </a>
    </td>
  </tr>
</table>

---

## 🌴 Aclaración legal

> Este proyecto **no está afiliado a WhatsApp ni a Meta**. Es un desarrollo independiente con fines educativos y de automatización.

<p align="center">
  <a href="https://github.com/naut21/TCAtlas">
    <img src="https://img.shields.io/badge/Powered%20by-%E2%96%B8%20TC%20%2F%2F%20ATLAS-16a34a?style=for-the-badge&logo=github&logoColor=white" alt="Powered by TC // ATLAS">
  </a>
</p>
