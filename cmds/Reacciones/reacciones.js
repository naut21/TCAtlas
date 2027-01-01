import { spawn } from "child_process"
import { randomBytes } from "crypto"
import { readFileSync, rmSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join, resolve } from "path"

export default {
  command: [
    "angry", "enojarse", "baka", "tonto", "bite", "morder", "bleh", "blowkiss", "blush", "sonrojarse",
    "bonk", "bored", "aburrido", "carry", "cargar", "clap", "aplaudir", "confused", "confundido",
    "cry", "llorar", "cuddle", "acurrucar", "dance", "bailar", "facepalm", "feed", "alimentar",
    "handhold", "handshake", "happy", "feliz", "highfive", "hug", "abrazar", "kabedon",
    "kick", "patear", "kiss", "besar", "lappillow", "laugh", "reir", "lurk", "nod", "asentir",
    "nom", "comer", "nope", "nya", "pat", "acariciar", "peck", "poke", "picar", "pout", "puchero",
    "punch", "golpear", "run", "correr", "salute", "shake", "shocked", "shoot", "disparar",
    "shrug", "sip", "slap", "bofetada", "sleep", "dormir", "smile", "sonreir", "smug", "presumir",
    "spin", "stare", "tableflip", "teehee", "think", "pensar", "thumbsup", "tickle", "cosquillas",
    "wag", "wave", "saludar", "wink", "yawn", "bostezo", "yeet", "lanzar"
  ],
  help: [
    "Angry", "Baka", "Bite", "Bleh", "Blowkiss", "Blush", "Bonk", "Bored", "Carry", "Clap",
    "Confused", "Cry", "Cuddle", "Dance", "Facepalm", "Feed", "Handhold", "Handshake", "Happy",
    "Highfive", "Hug", "Kabedon", "Kick", "Kiss", "Lappillow", "Laugh", "Lurk", "Nod", "Nom",
    "Nope", "Nya", "Pat", "Peck", "Poke", "Pout", "Punch", "Run", "Salute", "Shake", "Shocked",
    "Shoot", "Shrug", "Sip", "Slap", "Sleep", "Smile", "Smug", "Spin", "Stare", "Tableflip",
    "Teehee", "Think", "Thumbsup", "Tickle", "Wag", "Wave", "Wink", "Yawn", "Yeet"
  ],
  desc: [
    "Muestra enojo o enfado.",
    "Llama tonto a alguien.",
    "Muerde a alguien.",
    "Saca la lengua.",
    "Envía un beso volado.",
    "Se sonroja.",
    "Da un bonk en la cabeza.",
    "Muestra aburrimiento.",
    "Carga a alguien.",
    "Aplaude.",
    "Muestra confusión.",
    "Se pone a llorar.",
    "Se acurruca con alguien.",
    "Se pone a bailar.",
    "Hace un facepalm.",
    "Alimenta a alguien.",
    "Toma de la mano.",
    "Da un apretón de manos.",
    "Muestra felicidad.",
    "Choca los cinco.",
    "Da un abrazo.",
    "Hace un kabedon.",
    "Da una patada.",
    "Da un beso.",
    "Se recuesta en el regazo.",
    "Se ríe.",
    "Espía desde las sombras.",
    "Asiente con la cabeza.",
    "Come o da un mordisquito.",
    "Dice que no.",
    "Maúlla como gato.",
    "Acaricia la cabeza.",
    "Da un piquito.",
    "Da un toquecito.",
    "Hace pucheros.",
    "Da un puñetazo.",
    "Sale corriendo.",
    "Hace un saludo militar.",
    "Sacude a alguien.",
    "Se queda en shock.",
    "Dispara a alguien.",
    "Se encoge de hombros.",
    "Toma una bebida.",
    "Da una bofetada.",
    "Se queda dormido.",
    "Sonríe.",
    "Presume con orgullo.",
    "Da vueltas.",
    "Mira fijamente.",
    "Voltea la mesa.",
    "Suelta una risita.",
    "Piensa en alguien.",
    "Levanta el pulgar.",
    "Hace cosquillas.",
    "Mueve la cola.",
    "Saluda con la mano.",
    "Guiña un ojo.",
    "Bosteza.",
    "Manda a volar a alguien."
  ],
  run: async ({ m, sock, command }) => {
    const key = aliases[command] || command
    const pair = captions[key]
    if (!pair) return

    const target = m.mentionedJid?.[0] || m.quoted?.sender || m.sender
    const isSelf = target === m.sender
    const fromTag = `@${m.sender.split("@")[0].split(":")[0]}`
    const toTag = `@${target.split("@")[0].split(":")[0]}`
    const kaomoji = symbols[Math.floor(Math.random() * symbols.length)]
    const caption = isSelf
      ? `${fromTag} ${pair[0]} ${kaomoji}`
      : `${fromTag} ${pair[1]} ${toTag} ${kaomoji}`
    const mentions = isSelf ? [m.sender] : [m.sender, target]

    m.react("⏳").catch(() => {})
    try {
      const apiRes = await fetch(`https://nekos.best/api/v2/${key}`, {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000)
      })
      if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status}`)
      const data = await apiRes.json()
      const gifUrl = data?.results?.[0]?.url
      if (!gifUrl) throw new Error("Sin GIF disponible.")

      const gifRes = await fetch(gifUrl, {
        headers: HEADERS,
        signal: AbortSignal.timeout(30000)
      })
      if (!gifRes.ok) throw new Error(`GIF HTTP ${gifRes.status}`)
      const video = await gifToMp4(Buffer.from(await gifRes.arrayBuffer()))

      await sock.sendMessage(m.chat, { video, gifPlayback: true, caption, mentions }, { quoted: m.raw })
      m.react("✅").catch(() => {})
    } catch (e) {
      m.react("🍂").catch(() => {})
      await m.reply(`🍂 Error al obtener la reacción: ${e?.message || e}`)
    }
  }
}

const HEADERS = { "User-Agent": "TCAtlasBot/1.0" }

const aliases = {
  enojarse: "angry",
  tonto: "baka",
  morder: "bite",
  sonrojarse: "blush",
  aburrido: "bored",
  cargar: "carry",
  aplaudir: "clap",
  confundido: "confused",
  llorar: "cry",
  acurrucar: "cuddle",
  bailar: "dance",
  alimentar: "feed",
  feliz: "happy",
  abrazar: "hug",
  patear: "kick",
  besar: "kiss",
  reir: "laugh",
  asentir: "nod",
  comer: "nom",
  acariciar: "pat",
  picar: "poke",
  puchero: "pout",
  golpear: "punch",
  correr: "run",
  disparar: "shoot",
  bofetada: "slap",
  dormir: "sleep",
  sonreir: "smile",
  presumir: "smug",
  pensar: "think",
  cosquillas: "tickle",
  saludar: "wave",
  bostezo: "yawn",
  lanzar: "yeet"
}

const captions = {
  angry: ["está muy enojado.", "se enojó con"],
  baka: ["se llamó tonto a sí mismo.", "le dijo ¡BAKA! a"],
  bite: ["se mordió por error.", "mordió a"],
  bleh: ["sacó la lengua.", "le sacó la lengua a"],
  blowkiss: ["envió un beso al aire.", "le envió un beso volado a"],
  blush: ["se sonrojó.", "se sonrojó por"],
  bonk: ["se dio un bonk.", "le dio un bonk a"],
  bored: ["está aburrido.", "está aburrido con"],
  carry: ["quiere que lo carguen.", "está cargando a"],
  clap: ["está aplaudiendo.", "le aplaude a"],
  confused: ["está confundido.", "está confundido por"],
  cry: ["se puso a llorar.", "llora por culpa de"],
  cuddle: ["se acurrucó solo.", "se acurrucó con"],
  dance: ["se puso a bailar.", "está bailando con"],
  facepalm: ["se dio un facepalm.", "le hizo facepalm a"],
  feed: ["está comiendo solo.", "le dio de comer a"],
  handhold: ["entrelazó sus manos.", "tomó de la mano a"],
  handshake: ["se estrechó la mano.", "le dio la mano a"],
  happy: ["está muy feliz.", "está feliz con"],
  highfive: ["chocó los cinco al aire.", "chocó los cinco con"],
  hug: ["se dio un auto-abrazo.", "le dio un abrazo a"],
  kabedon: ["golpeó la pared.", "le hizo un kabedon a"],
  kick: ["lanzó una patada al aire.", "pateó a"],
  kiss: ["se mandó un beso.", "besó a"],
  lappillow: ["se quedó dormido solo.", "se acostó en el regazo de"],
  laugh: ["se está riendo.", "se está riendo de"],
  lurk: ["está espiando desde las sombras.", "está espiando a"],
  nod: ["asintió con la cabeza.", "le asintió a"],
  nom: ["está comiendo.", "le dio un mordisquito a"],
  nope: ["dijo que no.", "le dijo que no a"],
  nya: ["maulló suavemente.", "le maulló a"],
  pat: ["se acarició la cabeza.", "le acarició la cabeza a"],
  peck: ["se dio un piquito en el espejo.", "le dio un piquito a"],
  poke: ["se picó la cara.", "le dio un toque a"],
  pout: ["está haciendo pucheros.", "le hizo pucheros a"],
  punch: ["lanzó un golpe al aire.", "golpeó a"],
  run: ["salió corriendo.", "está corriendo de"],
  salute: ["hizo un saludo militar.", "saludó firmemente a"],
  shake: ["está temblando.", "sacudió a"],
  shocked: ["quedó en shock.", "quedó en shock por"],
  shoot: ["disparó al aire.", "le disparó a"],
  shrug: ["se encogió de hombros.", "se encogió de hombros ante"],
  sip: ["está tomando algo.", "está tomando algo mirando a"],
  slap: ["se dio una bofetada.", "le dio una bofetada a"],
  sleep: ["se quedó dormido.", "se quedó dormido junto a"],
  smile: ["está sonriendo.", "le sonrió a"],
  smug: ["está presumiendo.", "le presumió a"],
  spin: ["está dando vueltas.", "hizo girar a"],
  stare: ["miró fijamente al vacío.", "se quedó mirando a"],
  tableflip: ["¡volteó la mesa!", "volteó la mesa por"],
  teehee: ["soltó una risita.", "le soltó una risita a"],
  think: ["está pensando.", "está pensando en"],
  thumbsup: ["levantó el pulgar.", "le dio un pulgar arriba a"],
  tickle: ["se hizo cosquillas.", "le hizo cosquillas a"],
  wag: ["mueve la cola feliz.", "le mueve la cola a"],
  wave: ["saludó al espejo.", "saludó a"],
  wink: ["guiñó un ojo.", "le guiñó un ojo a"],
  yawn: ["bostezó del sueño.", "le contagió el bostezo a"],
  yeet: ["salió volando.", "mandó a volar a"]
}

const symbols = [
  "(⁠◠⁠‿⁠◕⁠)", "˃͈◡˂͈", "૮(˶ᵔᵕᵔ˶)ა", "(づ｡◕‿‿◕｡)づ", "(✿◡‿◡)",
  "(꒪⌓꒪)", "(*≧ω≦)", "(✧ω◕)", "˃ 𖥦 ˂", "(⌒‿⌒)",
  "(¬‿¬)", "(✧ω✧)", "ʕ•́ᴥ•̀ʔっ", "(ㅇㅅㅇ❀)", "(∩︵∩)", "(✪ω✪)"
]

function gifToMp4(buffer) {
  const id = randomBytes(6).toString("hex")
  const input = resolve(tmpdir(), `reac_${id}.gif`)
  const output = resolve(tmpdir(), `reac_${id}.mp4`)
  writeFileSync(input, buffer)

  return new Promise((res, rej) => {
    const proc = spawn("ffmpeg", [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", input, "-movflags", "faststart",
      "-pix_fmt", "yuv420p",
      "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
      "-an", output
    ])
    let log = ""
    proc.stderr.on("data", (c) => { log += c })
    proc.on("error", rej)
    proc.on("close", (code) => {
      try {
        if (code !== 0) return rej(new Error(log.trim() || `ffmpeg ${code}`))
        res(readFileSync(output))
      } finally {
        rmSync(input, { force: true })
        rmSync(output, { force: true })
      }
    })
  })
}
