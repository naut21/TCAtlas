export default {
  command: ["revoke", "restablecer"],
  help: ["Revoke"],
  desc: ["Restablece el enlace de invitación del grupo."],
  admin: true,
  botAdmin: true,
  run: async ({ m, msg, sock }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const code = await sock.groupRevokeInvite(msg.chat)
    m.react("✅").catch(() => {})
    await sock.sendMessage(
      msg.chat,
      {
        text: `\`乂 Enlace Restablecido\` 🌱

- *Por ::* @${msg.sender.split("@")[0]}
- *Nuevo enlace ::* https://chat.whatsapp.com/${code}

> ${botName}`,
        mentions: [msg.sender]
      },
      { quoted: msg.raw }
    )
  }
}
