export default {
  command: ["pinterest", "pin"],
  help: ["Pinterest"],
  desc: ["Busca imágenes o videos en Pinterest."],
  usage: ["<búsqueda> [cantidad] [--image | --video]"],
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const usage =
      `\`乂 Pinterest\` 🍂\n\n` +
      `- *Uso ::* \`${p}pin <búsqueda> [1-10] [--image | --video]\`\n` +
      `- *Por defecto ::* 5 imágenes en álbum\n` +
      `- *Imágenes ::* \`${p}pin gatos 3 --image\`\n` +
      `- *Videos ::* \`${p}pin dog 4 --video\`\n\n` +
      `> ${cf.bot_name}`

    let raw = text.trim()
    if (!raw) return m.reply(usage)

    const flagMatch = raw.match(/\s+--(image|video)$/i)
    const isVideo = flagMatch?.[1]?.toLowerCase() === "video"
    if (flagMatch) raw = raw.slice(0, -flagMatch[0].length).trim()

    const countMatch = raw.match(/\s+(\d+)$/)
    const count = countMatch ? Math.min(Math.max(Number(countMatch[1]), 1), 10) : 5
    const query = countMatch ? raw.slice(0, -countMatch[0].length).trim() : raw
    if (!query) return m.reply(usage)

    m.react("⏳").catch(() => {})
    try {
      const res = await api.search.pinterest(query, isVideo ? "video" : "image")
      const files = (Array.isArray(res?.files) ? res.files : []).filter(Boolean).slice(0, count)
      if (!files.length) return m.reply("🍂 No se encontraron resultados en Pinterest.")

      const title = `🌿 *Pinterest:* ${res?.query || query}`
      if (files.length === 1) {
        const media = isVideo ? { video: { url: files[0] }, caption: title } : { image: { url: files[0] }, caption: title }
        await sock.sendMessage(m.chat, media, { quoted: m.raw })
      } else {
        const album = await sock.sendMessage(m.chat, {
          album: {
            expectedImageCount: isVideo ? 0 : files.length,
            expectedVideoCount: isVideo ? files.length : 0
          }
        }, { quoted: m.raw })

        for (let i = 0; i < files.length; i++) {
          const caption = i === 0 ? title : undefined
          const media = isVideo ? { video: { url: files[i] }, caption } : { image: { url: files[i] }, caption }
          await sock.sendMessage(m.chat, { ...media, albumParentKey: album.key })
        }
      }
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar en Pinterest: ${e?.message || e}`)
    }
  }
}
