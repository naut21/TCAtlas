import QRCode from "qrcode"

const COOLDOWN_MS = 60_000
const cooldowns = new Map()

const digits = (v) => String(v || "").split("@")[0].split(":")[0].replace(/\D/g, "")

async function resolvePhone(m, sock, text) {
  const fromArg = digits(text)
  if (fromArg) return fromArg
  if (m.senderPn) return digits(m.senderPn)
  const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(m.sender).catch(() => null)
  return pn ? digits(pn) : ""
}

const autoDelete = (sock, chat, sent) => {
  if (sent?.key) setTimeout(() => sock.sendMessage(chat, { delete: sent.key }).catch(() => {}), COOLDOWN_MS)
}

export default {
  command: ["code", "qr"],
  help: ["Code", "Qr"],
  desc: ["Vincula un sub-bot con código de emparejamiento.", "Vincula un sub-bot escaneando un código QR."],
  usage: ["[número]", ""],
  run: async ({ m, sock, command, text }) => {
    const pairing = command === "code"
    const now = Date.now()
    const wait = (cooldowns.get(m.sender) || 0) - now
    if (wait > 0) return m.reply(`⏳ Espera *${Math.ceil(wait / 1000)}s* antes de volver a intentarlo.`)

    let id = await resolvePhone(m, sock, text)
    if (pairing && !/^\d{8,15}$/.test(id)) {
      return m.reply("🍂 Indica un número válido (con código de país, solo dígitos). Ej: `.code 50499999999`")
    }
    if (!id) id = digits(m.sender)
    if (!id) return m.reply("🍂 No pude identificar tu número.")

    if (!hasSub(id) && subCount() >= cf.max_subbots) {
      return m.reply(`🍂 Límite de sub-bots alcanzado (*${cf.max_subbots}*).`)
    }

    cooldowns.set(m.sender, now + COOLDOWN_MS)
    m.react("⏳").catch(() => {})

    await startSub(id, {
      pairing,
      onCode: async (raw) => {
        const code = raw.match(/.{1,4}/g)?.join("-") || raw
        const info = await m.reply(
          "`乂 Vincular Sub-Bot` 🔑\n\n" +
          "1. Abre WhatsApp → *Dispositivos vinculados*\n" +
          "2. Toca *Vincular con el número de teléfono*\n" +
          `3. Ingresa el código:\n\n*${code}*\n\n> Expira en 1 minuto.`
        )
        const onlyCode = await sock.sendMessage(m.chat, { text: code }, { quoted: m.raw })
        autoDelete(sock, m.chat, info)
        autoDelete(sock, m.chat, onlyCode)
      },
      onQr: async (qr) => {
        const image = await QRCode.toBuffer(qr, { type: "png", margin: 2, width: 512 })
        const sent = await sock.sendMessage(
          m.chat,
          { image, caption: "`乂 Vincular Sub-Bot` 📷\n\nEscanea este QR en *Dispositivos vinculados*.\n> Expira en 1 minuto." },
          { quoted: m.raw }
        )
        autoDelete(sock, m.chat, sent)
      },
      onOpen: async () => {
        m.react("✅").catch(() => {})
        await m.reply("🌿 Sub-bot conectado correctamente.")
      },
      onError: async (err) => {
        m.react("🍂").catch(() => {})
        await m.reply(`🍂 No se pudo generar el código: ${err?.message || "intenta de nuevo"}`)
      }
    })
  }
}
