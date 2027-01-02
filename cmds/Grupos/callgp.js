import { execFile } from "child_process"
import { mkdir, mkdtemp, rm, writeFile } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"
import { setTimeout as sleep } from "timers/promises"
import { promisify } from "util"
import { jidNormalizedUser } from "baileys"

const exec = promisify(execFile)
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg"
const ffprobe = process.env.FFPROBE_PATH || "ffprobe"
const FPS = 60
const BITRATE = 2000000
const MAX_DURATION = 480
const callManagers = new WeakMap()
const callSessions = new WeakMap()

export default {
  command: ["callgp"],
  help: ["Callgp"],
  desc: ["Inicia una llamada o videollamada grupal con un audio o video."],
  usage: "[next] (responde a audio/video)",
  group: true,
  run: async ({ m, msg, sock, args, usedPrefix = ".", participants }) => {
    const { name: botName } = await Bot(sock.user.id.split(":")[0])
    const p = usedPrefix || "."
    const isNext = /^(next|skip|sig|siguiente)$/i.test(args[0] || "")
    const q = msg.quoted
    const isVideo = q?.type === "videoMessage"
    const isAudio = q?.type === "audioMessage"
    const active = callSessions.get(sock)

    if (isNext && !isVideo && !isAudio) {
      if (!active) {
        m.react("🍂").catch(() => {})
        return sock.sendMessage(
          msg.chat,
          { text: "🪵 *No hay ninguna llamada activa.*" },
          { quoted: msg.raw }
        )
      }
      if (active.groupJid !== msg.chat) {
        m.react("🍂").catch(() => {})
        return sock.sendMessage(
          msg.chat,
          { text: "🪵 *La llamada activa está en otro grupo.*" },
          { quoted: msg.raw }
        )
      }
      if (!active.queue.length) {
        m.react("🍂").catch(() => {})
        return sock.sendMessage(
          msg.chat,
          { text: "🪵 *No hay nada en la lista para saltar.*" },
          { quoted: msg.raw }
        )
      }
      active.skip = true
      active.audioPlayer?.stop()
      active.videoPlayer?.stop()
      m.react("✅").catch(() => {})
      return sock.sendMessage(
        msg.chat,
        {
          text: `\`乂 Llamada Grupal\` 🌿

- *Acción ::* Saltando al siguiente
- *En lista ::* \`${active.queue.length}\`

> ${botName}`
        },
        { quoted: msg.raw }
      )
    }

    if (!isVideo && !isAudio) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(
        msg.chat,
        { text: "🪵 *Responde a un* `audio` *para llamada o a un* `video` *para videollamada.*" },
        { quoted: msg.raw }
      )
    }

    if (active && active.groupJid !== msg.chat) {
      m.react("🍂").catch(() => {})
      return sock.sendMessage(
        msg.chat,
        { text: "🪵 *Ya estoy en llamada en otro grupo, espera a que termine.*" },
        { quoted: msg.raw }
      )
    }

    m.react("⏳").catch(() => {})
    let preparedFirst = null

    if (active) {
      try {
        const item = await prepareMedia(q, isVideo)
        if (callSessions.get(sock) !== active) {
          await rm(item.dir, { recursive: true, force: true }).catch(() => {})
          return sock.sendMessage(
            msg.chat,
            { text: "🪵 *La llamada terminó mientras preparaba el archivo.*" },
            { quoted: msg.raw }
          )
        }
        if (active.isVideo !== item.hasVideo) {
          preparedFirst = item
          active.replaced = true
          active.skip = true
          for (const qItem of active.queue.splice(0)) {
            await rm(qItem.dir, { recursive: true, force: true }).catch(() => {})
          }
          active.audioPlayer?.stop()
          active.videoPlayer?.stop()
          await active.call?.hangup?.().catch(() => {})
          if (callSessions.get(sock) === active) callSessions.delete(sock)
          const mgr = callManagers.get(sock)
          if (mgr) {
            await waitUntil(
              () => !mgr.active.size && !mgr.ringing.size,
              5000,
              "No se pudo colgar la llamada anterior"
            ).catch(() => {})
          }
        } else {
          if (isNext) {
            active.queue.unshift(item)
            active.skip = true
            active.audioPlayer?.stop()
            active.videoPlayer?.stop()
            await sock.sendMessage(
              msg.chat,
              { text: `🌿 *Cambiando ahora mismo a tu* \`${isVideo ? "video" : "audio"}\`.` },
              { quoted: msg.raw }
            )
          } else {
            active.queue.push(item)
            await sock.sendMessage(
              msg.chat,
              {
                text: `\`乂 En Lista\` 🪴

- *Posición ::* #${active.queue.length}
- *Saltar ya ::* \`${p}callgp next\`

> ${botName}`
              },
              { quoted: msg.raw }
            )
          }
          m.react("✅").catch(() => {})
          return
        }
      } catch (e) {
        m.react("🍂").catch(() => {})
        return sock.sendMessage(
          msg.chat,
          { text: `🪵 *Error :* ${e?.message || "Fallo desconocido"}` },
          { quoted: msg.raw }
        )
      }
    }

    let session
    let call
    let audioRes
    let videoRes
    let failure
    let endedStatus
    let started = false
    let currentDir

    try {
      const first = preparedFirst || (await prepareMedia(q, isVideo))
      currentDir = first.dir

      if (callSessions.has(sock)) {
        await rm(first.dir, { recursive: true, force: true }).catch(() => {})
        return sock.sendMessage(
          msg.chat,
          { text: "🪵 *Ya se inició una llamada, intenta de nuevo para meterlo a la lista.*" },
          { quoted: msg.raw }
        )
      }

      const voip = await import("baileys-voip")
      const {
        createCallManager,
        createAudioPlayer,
        createVideoPlayer,
        AudioPlayerStatus,
        VideoPlayerStatus,
        CallStatus
      } = voip
      endedStatus = CallStatus.Ended

      let calls = callManagers.get(sock)
      if (!calls) {
        calls = createCallManager(sock)
        calls.on("error", (e) => console.error("[callgp]", e))
        callManagers.set(sock, calls)
      }
      if (calls.active.size || calls.ringing.size) throw new Error("Ya hay otra llamada activa o pendiente")

      const fail = (e) => {
        failure ||= e
      }
      const audioPlayer = first.hasAudio ? createAudioPlayer() : null
      const videoPlayer = first.hasVideo ? createVideoPlayer() : null
      audioPlayer?.on("error", fail)
      videoPlayer?.on("error", fail)

      const loaded = await loadResources(voip, first, first.hasVideo)
      audioRes = loaded.a
      videoRes = loaded.v

      session = {
        call: null,
        groupJid: msg.chat,
        isVideo: first.hasVideo,
        queue: [],
        skip: false,
        audioPlayer,
        videoPlayer
      }
      callSessions.set(sock, session)

      const targets = getTargets(sock, msg, participants)
      if (!targets.length) throw new Error("No hay miembros para llamar en este grupo")

      call = await calls.placeGroupCall(targets, { group: msg.chat, video: first.hasVideo, fps: FPS })
      session.call = call
      call.on("error", fail)

      await sock.sendMessage(
        msg.chat,
        {
          text: `\`乂 Llamada Grupal\` 🌿

- *Tipo ::* ${isVideo ? "Videollamada" : "Llamada"} (\`${isVideo ? "video" : "audio"}\`)
- *Agregar a lista ::* _Responde a otro archivo con_ \`${p}callgp\`

> ${botName}`
        },
        { quoted: msg.raw }
      )

      await waitUntil(
        () => {
          if (failure) throw failure
          if (call.state.status === CallStatus.Ended) throw new Error("Nadie contestó o se colgó")
          return call.state.status === CallStatus.Active
        },
        45000,
        "Ningún participante contestó"
      )

      let item = first
      let firstPass = true

      while (item && call.state.status !== CallStatus.Ended) {
        session.skip = false
        currentDir = item.dir

        if (!firstPass) {
          if (item.hasAudio && !session.audioPlayer) {
            session.audioPlayer = createAudioPlayer()
            session.audioPlayer.on("error", fail)
          }
          const nextLoaded = await loadResources(voip, item, session.isVideo)
          audioRes = nextLoaded.a
          videoRes = nextLoaded.v
        }

        if (audioRes && session.audioPlayer) call.subscribe(session.audioPlayer)
        if (videoRes && session.videoPlayer) call.subscribe(session.videoPlayer)

        const players = [audioRes ? session.audioPlayer : null, videoRes ? session.videoPlayer : null].filter(
          Boolean
        )

        if (firstPass) {
          await waitUntil(
            () => {
              if (failure) throw failure
              if (call.state.status === CallStatus.Ended) throw new Error("La llamada terminó")
              return players.every((pl) => pl.playable > 0)
            },
            10000,
            "No se pudo establecer el canal multimedia"
          )
        }

        if (videoRes && session.videoPlayer) session.videoPlayer.play(videoRes)
        if (audioRes && session.audioPlayer) session.audioPlayer.play(audioRes)
        started = true
        firstPass = false

        const deadline = performance.now() + item.duration * 1000 + 20000
        while (call.state.status !== CallStatus.Ended && !session.skip) {
          if (failure) throw failure
          const aDone = !audioRes || session.audioPlayer?.state.status === AudioPlayerStatus.Idle
          const vDone = !videoRes || session.videoPlayer?.state.status === VideoPlayerStatus.Idle
          if (aDone && vDone) break
          if (performance.now() > deadline) throw new Error("La reproducción tardó demasiado")
          await sleep(100)
        }

        audioRes?.destroy()
        videoRes?.destroy()
        audioRes = null
        videoRes = null
        await rm(item.dir, { recursive: true, force: true }).catch(() => {})
        currentDir = null

        if (call.state.status === CallStatus.Ended) break
        item = session.queue.shift()
        if (!item && !session.skip) {
          await sleep(800)
          if (failure) throw failure
          break
        }
      }

      if (!session.replaced) m.react("✅").catch(() => {})
    } catch (e) {
      if (session?.replaced) {
      } else if (started && !failure && endedStatus !== undefined && call?.state.status === endedStatus) {
        m.react("✅").catch(() => {})
      } else {
        m.react("🍂").catch(() => {})
        await sock
          .sendMessage(
            msg.chat,
            { text: `🪵 *Error :* ${e?.message || "Fallo desconocido"}` },
            { quoted: msg.raw }
          )
          .catch(() => {})
      }
    } finally {
      session?.audioPlayer?.stop()
      session?.videoPlayer?.stop()
      audioRes?.destroy()
      videoRes?.destroy()
      if (call && (endedStatus === undefined || call.state.status !== endedStatus)) {
        await call.hangup?.().catch(() => {})
      }
      if (currentDir) await rm(currentDir, { recursive: true, force: true }).catch(() => {})
      if (session) {
        for (const qItem of session.queue)
          await rm(qItem.dir, { recursive: true, force: true }).catch(() => {})
        if (callSessions.get(sock) === session) callSessions.delete(sock)
      }
    }
  }
}

async function waitUntil(fn, ms, err) {
  const end = performance.now() + ms
  while (!fn()) {
    if (performance.now() >= end) throw new Error(err)
    await sleep(20)
  }
}

async function prepareMedia(quoted, isVideo) {
  const buffer = await quoted.download()
  if (!buffer?.length) throw new Error("No se pudo descargar el archivo")

  await mkdir(tmpdir(), { recursive: true })
  const dir = await mkdtemp(join(tmpdir(), "callgp-"))
  try {
    const input = join(dir, "source")
    await writeFile(input, buffer)

    const { stdout } = await exec(
      ffprobe,
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", input],
      { timeout: 15000 }
    )
    const probe = JSON.parse(stdout)
    const vStream = probe.streams?.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic)
    const aStream = probe.streams?.find((s) => s.codec_type === "audio")
    const duration = Math.max(
      ...[probe.format?.duration, vStream?.duration, aStream?.duration].map(Number).filter(Number.isFinite),
      0
    )
    if (!vStream && !aStream) throw new Error("El archivo no tiene audio ni video")
    if (!duration || duration > MAX_DURATION) throw new Error("El archivo debe durar máximo 8 minutos")

    const rot = Number(
      vStream?.side_data_list?.find((s) => s.rotation !== undefined)?.rotation ?? vStream?.tags?.rotate ?? 0
    )
    const portrait =
      Math.abs(rot) % 180 === 90 ? vStream?.width > vStream?.height : vStream?.height > vStream?.width
    const width = portrait ? 360 : 640
    const height = portrait ? 640 : 360

    const audioPath = join(dir, "audio.pcm")
    const videoPath = join(dir, "video.h264")
    const ffArgs = ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", input]

    if (vStream) {
      ffArgs.push(
        "-map",
        `0:${vStream.index}`,
        "-an",
        "-sn",
        "-dn",
        "-vf",
        `fps=${FPS}:start_time=0,scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p`,
        "-c:v",
        "libx264",
        "-profile:v",
        "baseline",
        "-level:v",
        "3.1",
        "-preset",
        "veryfast",
        "-tune",
        "zerolatency",
        "-pix_fmt",
        "yuv420p",
        "-b:v",
        String(BITRATE),
        "-maxrate",
        String(BITRATE),
        "-bufsize",
        String(BITRATE / 2),
        "-g",
        String(FPS),
        "-keyint_min",
        String(FPS),
        "-bf",
        "0",
        "-sc_threshold",
        "0",
        "-x264-params",
        "repeat-headers=1:aud=1",
        "-t",
        String(MAX_DURATION),
        "-f",
        "h264",
        videoPath
      )
    }
    if (aStream) {
      ffArgs.push(
        "-map",
        `0:${aStream.index}`,
        "-vn",
        "-sn",
        "-dn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "pcm_s16le",
        "-t",
        String(MAX_DURATION),
        "-f",
        "s16le",
        audioPath
      )
    }
    await exec(ffmpeg, ffArgs, { timeout: 120000 })

    return {
      dir,
      audioPath,
      videoPath,
      hasAudio: Boolean(aStream),
      hasVideo: Boolean(vStream),
      duration,
      width,
      height,
      isVideo
    }
  } catch (e) {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
    throw e
  }
}

async function loadResources(voip, item, useVideo) {
  const { createAudioResource, createVideoResource, StreamType, VideoStreamType } = voip
  const a = item.hasAudio ? createAudioResource(item.audioPath, { inputType: StreamType.Raw }) : null
  const v =
    useVideo && item.hasVideo
      ? createVideoResource(item.videoPath, {
          inputType: VideoStreamType.H264,
          width: item.width,
          height: item.height,
          fps: FPS
        })
      : null
  const list = [a, v].filter(Boolean)
  await waitUntil(
    () => {
      for (const r of list) {
        if (r.error) throw r.error
        if (r.ended && !r.readable) throw new Error("Recurso multimedia vacío")
      }
      return list.every((r) => r.readable)
    },
    10000,
    "No se pudo cargar el archivo"
  )
  return { a, v }
}

function getTargets(sock, msg, participants) {
  const ownIds = new Set(
    [sock.user?.id, sock.user?.lid, sock.authState?.creds?.me?.id, sock.authState?.creds?.me?.lid]
      .filter(Boolean)
      .map((j) => jidNormalizedUser(j))
  )
  const callerIds = new Set(
    [msg.sender, msg.senderAlt, msg.senderPn].filter(Boolean).map((j) => jidNormalizedUser(j))
  )
  const remote = [
    ...new Set(
      (participants || [])
        .filter((p) => {
          const ids = [p?.id, p?.lid, p?.phoneNumber].filter(Boolean).map((j) => jidNormalizedUser(j))
          return ids.length > 0 && !ids.some((id) => ownIds.has(id))
        })
        .map((p) => jidNormalizedUser(p.lid || p.id))
        .filter((j) => /@(s\.whatsapp\.net|lid)$/.test(j) && !ownIds.has(j))
    )
  ]
  remote.sort((a, b) => Number(callerIds.has(b)) - Number(callerIds.has(a)))
  return remote.slice(0, 31)
}
