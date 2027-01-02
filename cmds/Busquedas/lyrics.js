export default {
  command: ["lyrics", "letra"],
  help: ["Lyrics"],
  desc: ["Busca la letra de una canción."],
  usage: "<canción>",
  run: async ({ m, sock, text, usedPrefix = "." }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(`🍂 Ingresa el nombre de la canción.\n\n*Uso:* \`${p}lyrics <canción>\` | Alias: \`${p}letra\`\n> Ej: \`${p}lyrics thriller\``)
    }

    m.react("⏳").catch(() => {})
    try {
      const res = await api.search.lyrics(query)
      if (!res?.lyrics) return m.reply("🍂 No se encontró la letra de esa canción.")

      const header = [
        "`乂 Lyrics` 🌿",
        res.album ? `- *Album ::* ${res.album}` : `- *Title ::* ${res.title || query}`,
        res.duration ? `- *Duration ::* ${res.duration}` : ""
      ].filter(Boolean).join("\n")

      await m.reply(`${header}\n\n${res.lyrics.trim()}\n\n> ${botName}`)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar la letra: ${e?.message || e}`)
    }
  }
}
