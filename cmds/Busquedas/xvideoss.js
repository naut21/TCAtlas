const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"
const cleanResolution = (value) => String(value || "").match(/\d+p/i)?.[0] || value || "Desconocido"

export default {
  command: ["xvideoss", "xvs", "xvids"],
  help: ["Xvideoss"],
  desc: ["Busca vídeos en XVideos y muestra los resultados."],
  run: async ({ m, msg, sock, text }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const input = text?.trim()
    if (!input) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(msg.chat, {
        text: "🍃 Ingresa un texto para realizar la búsqueda."
      }, { quoted: msg.raw })
    }

    m.react("⏳").catch(() => {})

    try {
      const results = await api.search.xvideos(input)
      if (!Array.isArray(results) || !results.length) throw new Error("No se encontraron resultados.")

      const list = results.slice(0, 10).map((item, i) => {
        const title = item.title || "Sin título"
        const url = item.url || "Sin URL"
        const duration = item.duration || "Desconocido"
        const artist = item.artist || "Desconocido"
        const resolution = cleanResolution(item.resolution)
        return `*${i + 1}.* ${title}
- *Artist ::* ${artist}
- *Duration ::* ${duration}
- *Quality ::* ${resolution}
- *URL ::* ${url}`
      }).join("\n\n")

      const info = `\`乂 XVideos Search\` 🌿

- *Query ::* ${input}
- *Results ::* ${results.slice(0, 10).length}

${list}

> ${botName}`

      await sock.sendMessage(msg.chat, { text: info }, { quoted: msg.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await sock.sendMessage(msg.chat, {
        text: `🍃 *Ocurrió un error al intentar buscar :* ${errorText(e)}`
      }, { quoted: msg.raw })
    }
  }
}
