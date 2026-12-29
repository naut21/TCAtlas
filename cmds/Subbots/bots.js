export default {
  command: ["bots", "sockets"],
  help: ["Bots"],
  desc: ["Muestra los bots y sub-bots conectados."],
  run: async ({ m, sock }) => {
    const activePrimary = m.isGroup ? primary.get(m.chat) : undefined
    const mentions = []
    const lines = []

    for (const [jid, bot] of conns) {
      mentions.push(jid)
      const tag = bot.main ? "Principal" : "Sub-Bot"
      const star = jid === activePrimary ? " ★" : ""
      lines.push(`- @${jid.split("@")[0]} *(${tag})*${star}`)
    }

    const text =
      "`乂 Bots Conectados` 🤖\n\n" +
      `- *Total ::* ${conns.size}\n` +
      `- *Sub-Bots ::* ${subCount()} / ${cf.max_subbots}\n\n` +
      (lines.length ? lines.join("\n") : "_Ninguno_") +
      `\n\n> ${cf.bot_name}`

    await sock.sendMessage(m.chat, { text, mentions }, { quoted: m.raw })
  }
}
