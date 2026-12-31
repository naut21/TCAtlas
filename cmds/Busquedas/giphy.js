export default {
  command: ["giphy", "gif"],
  help: ["Giphy"],
  desc: ["Busca GIFs en Giphy."],
  usage: ["<búsqueda> [1-5]"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const usage = `🍂 Ingresa lo que deseas buscar en Giphy.\n\n*Uso:* \`${p}giphy <búsqueda> [1-5]\` | Alias: \`${p}gif\`\n> Ej: \`${p}gif cat 2\``
    let raw = text.trim()
    if (!raw) return m.reply(usage)

    const countMatch = raw.match(/\s+(\d+)$/)
    const count = countMatch ? Math.min(Math.max(Number(countMatch[1]), 1), 5) : 1
    const query = countMatch ? raw.slice(0, -countMatch[0].length).trim() : raw
    if (!query) return m.reply(usage)

    m.react("⏳").catch(() => {})
    try {
      const res = await api.search.giphy(query)
      const list = (Array.isArray(res?.gifs) ? res.gifs : []).filter((g) => g?.download?.url).slice(0, count)
      if (!list.length) return m.reply("🍂 No se encontraron GIFs en Giphy.")

      for (let i = 0; i < list.length; i++) {
        const g = list[i]
        const caption = i === 0 ? `🌿 *Giphy:* ${g.title || query}` : undefined
        await sock.sendMessage(m.chat, { video: { url: g.download.url }, gifPlayback: true, caption }, { quoted: m.raw })
      }
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en Giphy: ${e?.message || e}`)
    }
  }
}
