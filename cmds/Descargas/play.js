import yts from "yt-search"

const idRe = /(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|v\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/
const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"

export default {
  command: ["play", "playaudio"],
  help: ["Play"],
  desc: ["Descarga audio de YouTube por nombre o enlace."],
  run: async ({ m, msg, sock, text }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const input = text?.trim()
    if (!input) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🌾 *Ingresa el nombre de una canción o la URL de un vídeo de YouTube para realizar la descarga.*"
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})

    try {
      const video = await resolve(input)
      const info = `\`乂 YouTube Audio\` 🌿

- *Title ::* ${video.title}
- *Duration ::* ${video.timestamp || "Desconocido"}
- *Artist ::* ${video.author?.name || "Desconocido"}
- *URL ::* ${video.url}

> ${botName}`

      await sock.sendMessage(msg.chat, {
        image: { url: video.thumbnail || video.image },
        caption: info
      }, { quoted: msg.raw })

      const result = await api.dl.ytmp3v2(video.url)
      if (!result?.dl_url) throw new Error("Sin URL de descarga.")

      const res = await fetch(result.dl_url, {
        headers: {
          Referer: "https://rapidapi.com/",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        },
        redirect: "follow",
        signal: AbortSignal.timeout(180000)
      })
      if (!res.ok) throw new Error(`Error al descargar audio (HTTP ${res.status}).`)

      const audio = Buffer.from(await res.arrayBuffer())
      if (!audio.length) throw new Error("Archivo vacío.")

      await sock.sendMessage(msg.chat, {
        audio,
        mimetype: "audio/mpeg",
        fileName: `${result.title || video.title || "audio"}.mp3`
      }, { quoted: msg.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await sock.sendMessage(msg.chat, {
        text: `🍃 *Ocurrió un error al intentar descargar :* ${errorText(e)}`
      }, { quoted: msg.raw })
    }
  }
}

const resolve = async (input) => {
  const id = /^[a-zA-Z0-9_-]{11}$/.test(input) ? input : input.match(idRe)?.[1]

  if (id) {
    const video = await yts({ videoId: id }).catch(() => null)
    if (!video?.videoId) throw new Error("No se encontró el vídeo.")
    return video
  }

  const { videos } = await yts(input)
  if (!videos?.length) throw new Error("No se encontraron resultados.")
  return videos[0]
}
