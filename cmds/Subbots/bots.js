if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["bots", "sockets"],
  help: ["Bots"],
  desc: ["Muestra los bots y sub-bots conectados."],
  run: async ({ m, sock }) => {
    if (globalThis.claim && !claim(m.id)) return

    const me = botJid(sock)
    if (me && !conns.has(me)) {
      sock.main ??= !sock.subId
      conns.set(me, sock)
    }

    const activePrimary = m.isGroup ? primary.get(m.chat) : undefined
    const mentions = []
    const lines = []

    for (const [jid, bot] of conns) {
      mentions.push(jid)
      const tag = bot.main ? "Principal" : "Sub-Bot"
      const star = jid === activePrimary ? " ★" : ""
      lines.push(`- @${jid.split("@")[0]} *(${tag})*${star}`)
    }

    const limit = cf.max_subbots ?? 30
    const text =
      "`乂 Bots Conectados` 🤖\n\n" +
      `- *Total ::* ${conns.size}\n` +
      `- *Sub-Bots ::* ${subCount()} / ${limit}\n\n` +
      (lines.length ? lines.join("\n") : "_Ninguno_") +
      `\n\n> ${cf.bot_name}`

    await sock.sendMessage(m.chat, { text, mentions }, { quoted: m.raw })
  }
}
