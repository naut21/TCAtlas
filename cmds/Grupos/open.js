export default {
  command: ["open", "abrir"],
  help: ["Open"],
  desc: ["Abre el grupo para que todos puedan escribir."],
  admin: true,
  botAdmin: true,
  run: async ({ m, msg, sock }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    await sock.groupSettingUpdate(msg.chat, "not_announcement")
    m.react("✅").catch(() => {})
    await sock.sendMessage(
      msg.chat,
      {
        text: `\`乂 Grupo Abierto\` 🌿

- *Estado ::* Abierto para todos
- *Por ::* @${msg.sender.split("@")[0]}

> ${botName}`,
        mentions: [msg.sender]
      },
      { quoted: msg.raw }
    )
  }
}
