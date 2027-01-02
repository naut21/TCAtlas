const errorText = (e) => String(e?.message || "Fallo desconocido").split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160) || "Fallo desconocido"

export default {
  command: ["xnxxs"],
  help: ["Xnxxs"],
  desc: ["Busca vídeos en XNXX y muestra los resultados."],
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
      const results = await api.search.xnxx(input)
      if (!Array.isArray(results) || !results.length) throw new Error("No se encontraron resultados.")

      const list = results.slice(0, 10).map((item, i) => {
        const title = item.title || "Sin título"
        const url = item.url || "Sin URL"
        const duration = item.duration || "Desconocido"
        const views = item.views ?? "Desconocido"
        const resolution = item.resolution || "Desconocido"
        return `*${i + 1}.* ${title}
- *Duration ::* ${duration}
- *Views ::* ${views}
- *Quality ::* ${resolution}
- *URL ::* ${url}`
      }).join("\n\n")

      const info = `\`乂 XNXX Search\` 🌿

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
