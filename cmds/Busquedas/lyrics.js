export default {
  command: ["lyrics", "letra"],
  help: ["Lyrics"],
  desc: ["Busca la letra de una canción."],
  usage: "<canción>",
  run: async ({ m, text, usedPrefix = "." }) => {
    const p = usedPrefix || "."
    const query = text.trim()
    if (!query) {
      return m.reply(
        `\`乂 Lyrics\` 🍂\n\n` +
        `- *Uso ::* \`${p}lyrics <canción>\`\n` +
        `- *Alias ::* \`${p}letra\`\n` +
        `- *Ejemplo ::* \`${p}lyrics thriller\`\n\n` +
        `> ${cf.bot_name}`
      )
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

      await m.reply(`${header}\n\n${res.lyrics.trim()}\n\n> ${cf.bot_name}`)
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al buscar la letra: ${e?.message || e}`)
    }
  }
}
