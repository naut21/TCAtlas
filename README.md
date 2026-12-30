<div align="center">

# ▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=18&duration=2800&pause=1000&color=22C55E&center=true&vCenter=true&width=500&lines=WhatsApp+Bot+%E2%80%A2+Sub-Bots+%E2%80%A2+SQLite+Nativo;Ligero%2C+R%C3%A1pido%2C+Estable+y+Minimalista" alt="▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂">

<img src="https://u.pone.rs/bjvydwdi.jpg" width="75%" alt="▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂">

<p>
  <img src="https://img.shields.io/badge/Status-Activo-22c55e?style=flat" alt="Status">
  <img src="https://img.shields.io/badge/Node.js-v22+-16a34a?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Database-SQLite-2563eb?style=flat&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Engine-Bugleys-0f172a?style=flat&logo=whatsapp&logoColor=22c55e" alt="Bugleys">
</p>

<p>
  <a href="https://chat.whatsapp.com/HEzprLJ2v5NI0imkAsg1kc">
    <img src="https://img.shields.io/badge/Grupo%20Oficial-WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Grupo Oficial">
  </a>
</p>

</div>

> [!NOTE]
> **▸ 𝚃𝙲 // 𝙰𝚃𝙻𝙰𝚂** está construido sobre **Bugleys** y `node:sqlite` nativo de Node.js 22, priorizando velocidad, bajo consumo de memoria y una base minimalista sin dependencias pesadas.

---

## Descripción

Bot de WhatsApp modular con soporte integrado para **sub-bots multi-cuenta**, control de bot primario por grupo, stickers con audio, descargas multimedia y herramientas de administración.

---

## Requisitos

| Requisito | Descripción |
| :--- | :--- |
| **Git** | Clonar y actualizar el repositorio |
| **Node.js v22+** | Ejecución del proyecto y `node:sqlite` integrado |
| **FFmpeg** | Procesamiento de audio, video y stickers |

<p>
  <a href="https://git-scm.com/downloads"><img src="https://img.shields.io/badge/Git-0f172a?style=flat&logo=git&logoColor=22c55e" alt="Git"></a>
  <a href="https://nodejs.org/en/download"><img src="https://img.shields.io/badge/Node.js%2022+-1e3a8a?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js"></a>
  <a href="https://ffmpeg.org/download.html"><img src="https://img.shields.io/badge/FFmpeg-14532d?style=flat&logo=ffmpeg&logoColor=white" alt="FFmpeg"></a>
</p>

---

## Instalación

<details open>
<summary><b>Termux (Auto-Actualización)</b></summary>

Instala dependencias base, clona el repositorio, actualiza desde GitHub e inicia el bot en un solo paso:

```bash
curl -sL https://raw.githubusercontent.com/naut21/TCAtlas/main/termux.sh | bash
```

Si ya clonaste el repositorio, ejecútalo dentro de la carpeta:

```bash
bash termux.sh
```

> `termux.sh` comprueba actualizaciones en cada arranque, ejecuta `npm install` solo cuando cambia `package.json` y reinicia el bot automáticamente si el proceso se detiene.

</details>

<details>
<summary><b>Linux / Ubuntu</b></summary>

```bash
sudo apt update && sudo apt install -y git ffmpeg curl
git clone https://github.com/naut21/TCAtlas.git
cd TCAtlas
npm install
npm start
```

</details>

<details>
<summary><b>Mantener activo con PM2</b></summary>

```bash
npm i -g pm2
pm2 start index.js --name atlas
pm2 save
pm2 logs atlas
```

Gestión del proceso:

```bash
pm2 restart atlas
pm2 stop atlas
pm2 delete atlas
```

</details>

> Al iniciar por primera vez podrás vincular el dispositivo mediante **Código QR** o **Pairing Code**.

---

## Estructura

```txt
TCAtlas/
├── cmds/                  # Plugins organizados por categoría
│   ├── Creator/           # Administración global, eval, shell y actualización
│   ├── Descargas/         # YouTube, TikTok, Instagram, Facebook, Spotify, Mega y MediaFire
│   ├── Grupos/            # Moderación, configuración, bot primario y llamadas grupales
│   ├── Main/              # Menú interactivo, latencia y estado del servidor
│   ├── Stickers/          # Conversión multimedia (con audio) y paquetes de Sticker.ly
│   └── Subbots/           # Vinculación (.code / .qr), listado, control por chat y cierre
├── lib/                   # Núcleo del sistema
│   ├── api.js             # Cliente HTTP para Sylphy API
│   ├── cache.js           # Caché híbrida de mensajes (RAM + SQLite)
│   ├── code.js            # Utilidades de formato para bloques de código
│   ├── db.js              # Persistencia nativa en node:sqlite (primarios y estado por chat)
│   ├── handler.js         # Carga dinámica en caliente y validación de permisos
│   ├── logger.js          # Salida de consola con niveles y marcas de tiempo
│   ├── serialize.js       # Normalización de mensajes entrantes y helpers de respuesta
│   ├── shell.js           # Ejecución aislada de comandos del sistema
│   ├── socket.js          # Fábrica compartida de conexiones, cachés y enrutamiento
│   └── subbot.js          # Ciclo de vida y reconexión multi-cuenta sobre SQLite
├── data/                  # Sesiones y bases de datos locales (autogenerado)
├── config.js              # Identidad del bot, API y números creadores
├── index.js               # Arranque principal y gestión de señales
├── termux.sh              # Monitor con auto-actualización y reinicio para Termux
└── package.json           # Metadatos y dependencias del proyecto
```

---

## API

Las búsquedas y descargas multimedia funcionan con **Sylphy API**:

<div align="center">
  <table>
    <tr>
      <td align="center" width="220">
        <a href="https://sylphyy.xyz">
          <img src="https://files.sylphyy.xyz/d/image?key=176332d7bfbe2ecd" width="72" alt="Sylphy API"><br>
          <sub><b>sylphyy.xyz</b></sub>
        </a>
      </td>
    </tr>
  </table>
</div>

> [!TIP]
> Si algún endpoint externo entra en mantenimiento temporal, solo los comandos asociados a ese servicio se verán afectados.

---

## Desarrolladores

<div align="center">
  <table>
    <tr>
      <td align="center" width="160">
        <a href="https://github.com/naut21">
          <img src="https://github.com/naut21.png?size=120" width="105" alt="naut21"><br>
          <sub><b>Naut</b></sub>
        </a>
      </td>
      <td align="center" width="160">
        <a href="https://github.com/tesissqs">
          <img src="https://github.com/tesissqs.png?size=120" width="105" alt="tesissqs"><br>
          <sub><b>I'm Fz ~</b></sub>
        </a>
      </td>
    </tr>
  </table>
</div>

---

## Aviso legal

> Proyecto independiente **no afiliado a WhatsApp ni a Meta**, desarrollado con fines educativos y de automatización.

<div align="center">
  <a href="https://github.com/naut21/TCAtlas">
    <img src="https://img.shields.io/badge/Powered%20by-%E2%96%B8%20TC%20%2F%2F%20ATLAS-16a34a?style=for-the-badge&logo=github&logoColor=white" alt="Powered by TC // ATLAS">
  </a>
</div>
