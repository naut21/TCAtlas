export default {
  command: ["setprimary"],
  help: ["Setprimary"],
  desc: ["Establece un bot como primario en el grupo."],
  usage: "@bot",
  group: true,
  admin: true,
  run: async ({ m, sock, groupMetadata }) => {
    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (!target) return m.reply("🍂 Menciona o responde al bot que quieres establecer como primario.")

    const botKey = findBot(target)
    if (!botKey) return m.reply("🍂 Ese usuario no es un bot conectado.")
    if (!inGroup(groupMetadata, conns.get(botKey))) {
      return m.reply("🍂 Ese bot no está en este grupo.")
    }
    if (primary.get(m.chat) === botKey) {
      return sock.sendMessage(m.chat, { text: `🌿 @${botKey.split("@")[0]} ya es el bot primario de este grupo.`, mentions: [botKey] }, { quoted: m.raw })
    }

    primary.set(m.chat, botKey)
    m.react("✅").catch(() => {})
    await sock.sendMessage(
      m.chat,
      { text: `🌿 @${botKey.split("@")[0]} ahora es el bot primario de este grupo.`, mentions: [botKey] },
      { quoted: m.raw }
    )
  }
}
