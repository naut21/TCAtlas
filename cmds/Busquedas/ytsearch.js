export default {
  command: ["ytsearch", "yts"],
  help: ["Ytsearch"],
  desc: ["Busca videos en YouTube."],
  usage: ["<búsqueda>"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(`🍂 Ingresa lo que deseas buscar en YouTube.\n\n*Uso:* \`${p}ytsearch <búsqueda>\` | Alias: \`${p}yts\`\n> Ej: \`${p}yts car\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const res = await api.search.ytsearch(query)
      const list = (Array.isArray(res?.results?.videos) ? res.results.videos : []).filter((v) => v?.url).slice(0, 10)
      if (!list.length) return m.reply("🍂 No se encontraron videos en YouTube.")

      const body = list.map((v, i) => {
        const meta = [v.channel, v.views, v.duration].filter(Boolean).join(" • ")
        return `${i + 1}. *${v.title || "Sin título"}*${meta ? `\n  ${meta}` : ""}\n> ${v.url}`
      }).join("\n\n")

      const caption = `\`乂 YouTube Search\` 🌿\n\n${body}\n\n> ${botName}`
      const thumb = list[0]?.thumbnail
      if (thumb) await sock.sendMessage(m.chat, { image: { url: thumb }, caption }, { quoted: m.raw })
      else await m.reply(caption)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en YouTube: ${e?.message || e}`)
    }
  }
}
