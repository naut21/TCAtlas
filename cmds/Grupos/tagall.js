export default {
  command: ["tagall", "todos", "invocar"],
  help: ["Tagall"],
  desc: ["Menciona a todos los miembros del grupo en una lista."],
  usage: "[mensaje]",
  admin: true,
  run: async ({ m, msg, sock, text, participants }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const mentions = participants.map((p) => p.id).filter(Boolean)
    const list = mentions.map((id) => `- @${id.split("@")[0]}`).join("\n")
    const title = text?.trim() || "Revivan 🪴"

    m.react("🪴").catch(() => {})
    await sock.sendMessage(
      msg.chat,
      {
        text: `\`乂 Group Tag\` 🌿

- *Mensaje ::* ${title}
- *Miembros ::* ${mentions.length}
- *Por ::* @${msg.sender.split("@")[0]}

${list}

> ${botName}`,
        mentions: [...new Set([msg.sender, ...mentions])]
      },
      { quoted: msg.raw }
    )
  }
}
