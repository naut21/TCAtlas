import axios from "axios"
import sharp from "sharp"
import { proto, generateWAMessageFromContent } from "@whiskeysockets/baileys"
import { config } from "../../config.js"

const categoryIcons = {
  main: "🍵",
  creator: "🍃",
  descargas: "📤",
  grupos: "🌳",
  stickers: "🍦",
  general: "📦"
}

const iconFor = (cat) => categoryIcons[cat.toLowerCase()] || "🌿"
const readMore = String.fromCharCode(8206).repeat(600)
let thumbCache = { url: null, buffer: null }

export default {
  command: ["test"],
  help: ["ts"],
  desc: ["Muestra todos los comandos disponibles."],
  usage: "[categoría]",
  run: async ({ m, msg, sock, args, usedPrefix = "." }) => {
    m.react("🪴").catch(() => {})
    const taguser = `@${String(msg.sender || "").split("@")[0].split(":")[0]}`
    const uptime = clockString(process.uptime() * 1000)
    const creators = [config.creator].flat().join(", ")
    const categories = Object.keys(cmdsByCategory).sort((a, b) => {
      if (a.toLowerCase() === "main") return -1
      if (b.toLowerCase() === "main") return 1
      return a.localeCompare(b)
    })

    const total = categories.reduce((sum, cat) => sum + cmdsByCategory[cat].reduce((n, c) => n + (c.help?.length || 0), 0), 0)
    const renderSection = (cat) => {
      const icon = iconFor(cat)
      const items = cmdsByCategory[cat]
        .filter((c) => c.help?.length)
        .flatMap((c) => c.help.map((name, index) => {
          const alias = ` ${name}`
          const usageText = c.usage?.[index] || c.usage?.[0] || ""
          const usage = usageText ? ` *${usageText}*` : ""
          const descText = c.desc?.[index] ?? c.desc?.[0] ?? ""
          const desc = descText ? `\n> _${descText}_` : ""
          return `ර ׄ ${icon}˚ ${alias}${usage}${desc}`
        }))
        .join("\n")
      return `𓂂𓏸  𐅹੭੭   *\`${cat}\`*   ${icon}✦\n${items}`
    }

    const filter = args[0]?.toLowerCase()
    if (filter) {
      const match = categories.find((cat) => cat.toLowerCase() === filter)
      if (!match) {
        const list = categories.map((cat) => `ර ׄ ${iconFor(cat)}˚ ${usedPrefix}menu ${cat.toLowerCase()}`).join("\n")
        return sock.sendMessage(msg.chat, {
          text: `*[ ℹ️ ] La categoría \`${args[0]}\` no existe.*\n\n${list}`
        }, { quoted: msg.raw })
      }

      return sendLocationMenu(sock, msg, `𓂂𓏸  𐅹੭੭  🍃 💎 🌟  ੭੭𐅹  𓏸𓂂\n\n${renderSection(match)}`)
    }

    const body = categories.map(renderSection).join("\n\n")
    const header = `𓂂𓏸  𐅹੭੭  🍃 💎 🌟  ੭੭𐅹  𓏸𓂂

¡Hola, ${taguser}! Soy *${botName}* 🌿
> › *Saludo:* ${getGreeting()}
> › *Activo:* ${uptime}
> › *Creadores:* ${creators}
> › *Comandos:* ${total}`
    const footer = `乂 ᴄᴏᴍᴀɴᴅᴏs 乂\n\n${body}`
    const gapLen = Math.max(0, Math.min(600, 1000 - header.length - footer.length - 4))
    const menu = `${header}\n${readMore.slice(0, gapLen)}\n${footer}`.trim()

    await sendLocationMenu(sock, msg, menu, [msg.sender])
  }
}

async function sendLocationMenu(sock, msg, caption, mentions = []) {
  const thumbnail = await getThumbnail(botImage)

  const message = generateWAMessageFromContent(msg.chat, {
    viewOnceMessage: {
      message: {
        buttonsMessage: proto.Message.ButtonsMessage.create({
          locationMessage: {
            degreesLatitude: -9.09999262999,
            degreesLongitude: 199.99963118999,
            name: "",
            address: "",
            jpegThumbnail: thumbnail
          },
          contentText: caption,
          buttons: [],
          headerType: 6,
          ...(mentions.length ? { contextInfo: { mentionedJid: mentions } } : {})
        })
      }
    }
  }, { quoted: msg.raw })

  return sock.relayMessage(msg.chat, message.message, {
    messageId: message.key.id,
    additionalNodes: [{
      tag: "biz",
      attrs: {},
      content: [{
        tag: "interactive",
        attrs: { type: "native_flow", v: "1" },
        content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }]
      }]
    }]
  })
}

async function getThumbnail(url) {
  if (thumbCache.url === url && thumbCache.buffer) return thumbCache.buffer
  const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 })
  const buffer = await sharp(Buffer.from(data))
    .resize(300, 300, { fit: "contain", background: "#000000" })
    .jpeg({ quality: 100, chromaSubsampling: "4:4:4" })
    .toBuffer()
  thumbCache = { url, buffer }
  return buffer
}

function getGreeting() {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return "Buenos días"
  if (h >= 12 && h < 19) return "Buenas tardes"
  return "Buenas noches"
}

function clockString(ms) {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor(ms / 60000) % 60
  const s = Math.floor(ms / 1000) % 60
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":")
}
