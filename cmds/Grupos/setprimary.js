if (!globalThis.hasSub) await import("../../lib/subbot.js")

export default {
  command: ["setprimary"],
  help: ["Setprimary"],
  desc: ["Establece un bot como primario en el grupo."],
  usage: "@bot",
  group: true,
  admin: true,
  run: async ({ m, sock, groupMetadata }) => {
    if (globalThis.claim && !claim(m.id)) return

    const me = botJid(sock)
    if (me && !conns.has(me)) {
      sock.main ??= !sock.subId
      conns.set(me, sock)
    }

    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (!target) return m.reply("🍂 Menciona o responde al bot que quieres establecer como primario.")

    const botKey = findBot(target)
    if (!botKey) return m.reply("🍂 Ese usuario no es un bot conectado.")

    const targetBot = conns.get(botKey)
    if (!inGroup(groupMetadata, targetBot)) {
      return m.reply("🍂 Ese bot no está en este grupo.")
    }
    const info = await Chat(m.chat)
    if (info.system?.primaryBot === botKey) {
      return sock.sendMessage(m.chat, { text: `🌿 @${botKey.split("@")[0]} ya es el bot primario de este grupo.`, mentions: [botKey] }, { quoted: m.raw })
    }

    targetBot?.groups?.add(m.chat)
    await Chat(m.chat, "system.primaryBot", botKey)
    m.react("✅").catch(() => {})
    await sock.sendMessage(
      m.chat,
      { text: `🌿 @${botKey.split("@")[0]} ahora es el bot primario de este grupo.`, mentions: [botKey] },
      { quoted: m.raw }
    )
  }
}
