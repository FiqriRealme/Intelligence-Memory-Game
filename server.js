import { readFileSync } from 'node:fs'
import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { createNodeWebSocket } from '@hono/node-ws'

const PORT = Number(process.env.PORT || 3000)
const app = new Hono()
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })

const MAX_ROOM_PLAYERS = 10
const MAX_MATCH_QUESTIONS = 10
const ANSWER_GRACE_MS = 450
const BURN_SECONDS = 4
const QUESTION_GAP_SECONDS = 1
const ROUND_BREAK_SECONDS = 3
const DUEL_SECONDS = 5
const RETURN_TO_LOBBY_SECONDS = 8

const scenarioBank = [
  {
    id: 'raven-gate',
    code: 'RAVEN-GATE',
    briefing: `DIRECTORATE INTELLIGENCE BRIEF // CLEARANCE OMEGA

Pada 22:40, unit pengawasan timur mendeteksi perpindahan arsip terenkripsi dari fasilitas sektor utara menuju terminal logistik selatan. Jalur radio primer padam selama 90 detik. Kanal sekunder kemudian menangkap frasa: "Aster-9, Orion fallback" dengan latensi 1,3 detik.

Analisis kendaraan menunjukkan tiga peti data dimuat ke kendaraan abu-abu tanpa identitas dengan konfigurasi roda taktis 6x6. Perpindahan tercatat melalui koridor C7, melewati checkpoint Delta, dan keluar via gerbang servis nomor 3.

Laporan audit menyatakan peti kedua membawa fragmen kunci distribusi, sedangkan peti ketiga membawa metadata rute. Instruksi pusat: prioritaskan validasi waktu operasi, kode fallback, dan urutan lintasan dengan toleransi kesalahan nol. Dokumen ini wajib dimusnahkan setelah hitung mundur briefing selesai.`,
    questions: [
      { id: 'rg-1', text: 'Sebutkan waktu awal operasi Raven Gate yang tercatat pada briefing resmi.', options: ['22:04', '22:40', '23:40', '21:40'], answerIndex: 1 },
      { id: 'rg-2', text: 'Frasa yang tertangkap kanal sekunder saat blackout radio primer adalah?', options: ['Aster-7, Orion fallback', 'Aster-9, Orion fallback', 'Aster-9, Orion withdraw', 'Orion-9, Aster fallback'], answerIndex: 1 },
      { id: 'rg-3', text: 'Urutan jalur perpindahan peti data yang tepat adalah?', options: ['Koridor C7 -> Checkpoint Delta -> Gerbang Servis 3', 'Koridor C7 -> Checkpoint Beta -> Gerbang Servis 3', 'Koridor A4 -> Checkpoint Delta -> Gerbang Servis 2', 'Koridor D3 -> Checkpoint Alpha -> Gerbang Servis 3'], answerIndex: 0 },
      { id: 'rg-4', text: 'Peti manakah yang memuat fragmen kunci distribusi menurut audit?', options: ['Peti pertama', 'Peti kedua', 'Peti ketiga', 'Tidak disebutkan'], answerIndex: 1 },
    ],
  },
  {
    id: 'obsidian-thread',
    code: 'OBSIDIAN-THREAD',
    briefing: `INTELLIGENCE SYNTHESIS MEMO // COMPARTMENT SIGMA

Operasi Obsidian Thread berjalan di lingkungan pelabuhan kontainer barat pada 03:15 sampai 03:42. Tiga agen sipil tersamar menyisipkan transponder pasif ke kontainer berkode LN-447, LN-452, dan LN-460. Satu-satunya kanal aman menggunakan enkripsi burst setiap 12 menit.

Tim kontra-pengawasan mendapati dua pengalih perhatian: alarm forklift palsu pada 03:21 dan gangguan listrik lokal pada 03:33. Kedua kejadian dimaksudkan untuk menutup transfer perangkat relay ke gudang nomor 6.

Pemeriksaan forensik merekam cap digital operator internal dengan tanda tangan "Nadir-Blue". Evaluasi risiko menempatkan skenario kebocoran level menengah-tinggi jika relay aktif lebih dari 18 menit tanpa isolasi. Prioritas: identifikasi kontainer target, kronologi gangguan, dan parameter waktu kritis relay.`,
    questions: [
      { id: 'ot-1', text: 'Rentang waktu operasi Obsidian Thread yang valid menurut memo adalah?', options: ['03:05-03:32', '03:15-03:42', '03:12-03:45', '03:18-03:40'], answerIndex: 1 },
      { id: 'ot-2', text: 'Kontainer berikut yang TIDAK termasuk target transponder adalah?', options: ['LN-447', 'LN-452', 'LN-460', 'LN-466'], answerIndex: 3 },
      { id: 'ot-3', text: 'Gangguan kedua yang dipakai sebagai pengalih perhatian terjadi pada pukul?', options: ['03:21', '03:27', '03:33', '03:39'], answerIndex: 2 },
      { id: 'ot-4', text: 'Batas aman relay sebelum risiko meningkat signifikan adalah?', options: ['12 menit', '15 menit', '18 menit', '21 menit'], answerIndex: 2 },
    ],
  },
  {
    id: 'helios-vault',
    code: 'HELIOS-VAULT',
    briefing: `CENTRAL ANALYTICS DIRECTIVE // PRIORITY VECTOR-1

Pada fase Helios Vault, unit infiltrasi digital memetakan akses arsip finansial lintas yurisdiksi melalui node Zurich-Delta. Trafik terenkripsi melonjak 34% pada jendela 18:10-18:28, bersamaan dengan login administratif dari terminal yang seharusnya dinonaktifkan.

Laporan korelasi menyatakan tiga indikator kompromi: token sesi berganda dari subnet 172.31.44.x, perubahan hash kebijakan pada repository cadangan, dan penundaan sinkronisasi audit selama 140 detik. Komando lapangan menerima instruksi fallback "Polar glass, tier two" sebelum kanal dipindahkan ke mode sunyi.

Tim verifikasi mengonfirmasi bahwa exfiltrasi belum lengkap, namun fragmen indeks akun prioritas telah keluar sebesar 27%. Fokus interogasi: lokasi node, persentase eksfiltrasi, durasi penundaan audit, dan detail fallback command.`,
    questions: [
      { id: 'hv-1', text: 'Di node mana akses arsip lintas yurisdiksi dipetakan?', options: ['Geneva-Gamma', 'Zurich-Delta', 'Oslo-Sigma', 'Vienna-Echo'], answerIndex: 1 },
      { id: 'hv-2', text: 'Berapa peningkatan trafik terenkripsi pada jendela insiden?', options: ['27%', '31%', '34%', '40%'], answerIndex: 2 },
      { id: 'hv-3', text: 'Durasi penundaan sinkronisasi audit yang tercatat adalah?', options: ['104 detik', '120 detik', '140 detik', '180 detik'], answerIndex: 2 },
      { id: 'hv-4', text: 'Instruksi fallback yang diterima komando lapangan adalah?', options: ['Polar class, tier two', 'Polar glass, tier two', 'Polar glass, tier three', 'Solar glass, tier two'], answerIndex: 1 },
      { id: 'hv-5', text: 'Persentase fragmen indeks akun prioritas yang sudah keluar adalah?', options: ['17%', '23%', '27%', '32%'], answerIndex: 2 },
    ],
  },
]

const state = {
  players: new Map(),
  hostId: null,
  game: {
    status: 'lobby',
    round: 0,
    roundPlans: [],
    roundCursor: 0,
    currentScenarioId: null,
    currentRoundQuestions: [],
    questionIndex: -1,
    currentQuestionNumber: 0,
    currentQuestionId: null,
    currentQuestionStart: 0,
    currentAnswerSeconds: 16,
    currentBriefingSeconds: 60,
    answers: new Map(),
    checkpointTargets: [],
    checkpointQuestionMarkers: [],
    checkpointCursor: 0,
    duel: null,
    timer: null,
  },
}

const serializePlayer = (p) => ({
  id: p.id,
  username: p.username,
  score: p.score,
  active: p.active,
  connected: p.connected,
  comboStreak: p.comboStreak,
  bestCombo: p.bestCombo,
})

const getPlayersArray = () => Array.from(state.players.values())
const getConnectedPlayers = () => getPlayersArray().filter((p) => p.connected)
const getContestants = () => getPlayersArray().filter((p) => p.connected && p.active)

const leaderboardSorter = (a, b) => {
  if (b.score !== a.score) return b.score - a.score
  if (b.bestCombo !== a.bestCombo) return b.bestCombo - a.bestCombo
  return a.username.localeCompare(b.username)
}

const getLeaderboard = () =>
  getPlayersArray()
    .sort(leaderboardSorter)
    .map((p, i) => ({
      rank: i + 1,
      id: p.id,
      username: p.username,
      score: p.score,
      comboStreak: p.comboStreak,
      bestCombo: p.bestCombo,
      active: p.active,
      connected: p.connected,
    }))

const send = (ws, payload) => {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload))
}

const broadcast = (payload) => {
  const msg = JSON.stringify(payload)
  for (const p of state.players.values()) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(msg)
  }
}

const clearGameTimer = () => {
  if (state.game.timer) clearTimeout(state.game.timer)
  state.game.timer = null
}

const shuffleArray = (arr) => {
  const cloned = [...arr]
  for (let i = cloned.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cloned[i], cloned[j]] = [cloned[j], cloned[i]]
  }
  return cloned
}

const getScenarioById = (id) => scenarioBank.find((s) => s.id === id)
const getQuestionById = (scenario, qid) => scenario.questions.find((q) => q.id === qid)

const getRoundBriefingSeconds = (round) => Math.max(24, 60 - (round - 1) * 8)
const getRoundAnswerSeconds = (round) => Math.max(10, 16 - (round - 1) * 2)

const emitLobby = (event = 'JOIN') => {
  broadcast({
    event,
    status: state.game.status,
    hostId: state.hostId,
    players: getPlayersArray().map(serializePlayer),
    leaderboard: getLeaderboard(),
    round: state.game.round,
  })
}

const buildRoundPlans = () => {
  const targets = { 'raven-gate': 4, 'obsidian-thread': 3, 'helios-vault': 3 }
  const scenarioOrder = shuffleArray(scenarioBank.map((s) => s.id))
  const plans = scenarioOrder.map((scenarioId) => {
    const scenario = getScenarioById(scenarioId)
    const selected = shuffleArray(scenario.questions.map((q) => q.id)).slice(0, targets[scenarioId] || 0)
    return { scenarioId, questionIds: selected }
  }).filter((plan) => plan.questionIds.length > 0)
  const total = plans.reduce((sum, x) => sum + x.questionIds.length, 0)
  if (total === MAX_MATCH_QUESTIONS) return plans

  const all = []
  for (const s of scenarioBank) {
    for (const q of s.questions) all.push({ scenarioId: s.id, questionId: q.id })
  }
  const picked = shuffleArray(all).slice(0, MAX_MATCH_QUESTIONS)
  const grouped = new Map()
  for (const row of picked) {
    if (!grouped.has(row.scenarioId)) grouped.set(row.scenarioId, [])
    grouped.get(row.scenarioId).push(row.questionId)
  }
  return Array.from(grouped.entries()).map(([scenarioId, questionIds]) => ({ scenarioId, questionIds }))
}

const buildCheckpointTargets = (count) => {
  const base = [7, 5, 3, 1]
  const targets = base.filter((x) => x < count)
  if (count > 1 && targets[targets.length - 1] !== 1) targets.push(1)
  return targets
}

const buildCheckpointMarkers = (len) => {
  const map = {
    1: [10],
    2: [6, 10],
    3: [4, 7, 10],
    4: [3, 6, 8, 10],
  }
  return map[Math.min(len, 4)] || [10]
}

const setPlayersLobbyReady = () => {
  for (const p of state.players.values()) {
    p.active = p.connected
    p.comboStreak = 0
  }
}

const resetMatchState = () => {
  for (const p of state.players.values()) {
    p.score = 0
    p.active = p.connected
    p.comboStreak = 0
    p.bestCombo = 0
  }

  const contestants = getContestants()
  state.game.round = 0
  state.game.roundPlans = buildRoundPlans()
  state.game.roundCursor = 0
  state.game.currentScenarioId = null
  state.game.currentRoundQuestions = []
  state.game.questionIndex = -1
  state.game.currentQuestionNumber = 0
  state.game.currentQuestionId = null
  state.game.answers = new Map()
  state.game.duel = null
  state.game.checkpointTargets = buildCheckpointTargets(contestants.length)
  state.game.checkpointQuestionMarkers = buildCheckpointMarkers(state.game.checkpointTargets.length)
  state.game.checkpointCursor = 0
}

const transitionToLobby = () => {
  clearGameTimer()
  state.game.status = 'lobby'
  state.game.round = 0
  state.game.roundPlans = []
  state.game.roundCursor = 0
  state.game.currentScenarioId = null
  state.game.currentRoundQuestions = []
  state.game.questionIndex = -1
  state.game.currentQuestionNumber = 0
  state.game.currentQuestionId = null
  state.game.answers = new Map()
  state.game.checkpointTargets = []
  state.game.checkpointQuestionMarkers = []
  state.game.checkpointCursor = 0
  state.game.duel = null
  setPlayersLobbyReady()

  broadcast({
    event: 'RETURN_TO_LOBBY',
    status: state.game.status,
    message: 'Operasi ditutup. Seluruh personel kembali ke lobby untuk evaluasi berikutnya.',
    hostId: state.hostId,
    players: getPlayersArray().map(serializePlayer),
    leaderboard: getLeaderboard(),
  })

  emitLobby('JOIN')
}

const finishMatch = () => {
  clearGameTimer()
  state.game.status = 'finished'
  state.game.duel = null
  const leaderboard = getLeaderboard()
  const winner = leaderboard.find((p) => p.connected) || leaderboard[0] || null
  const notices = {}
  for (const row of leaderboard) {
    notices[row.id] = winner && row.id === winner.id
      ? `Memo Personalia: Agen ${row.username} dinaikkan jabatannya menjadi Koordinator Intel Utama. Kinerja analitis dinilai unggul dan layak memimpin operasi berikutnya.`
      : `Memo Personalia: Agen ${row.username} dinyatakan diberhentikan dari kedinasan operasional aktif. Akses mandat lapangan dicabut efektif setelah debriefing akhir.`
  }

  broadcast({
    event: 'FINAL_STANDINGS',
    status: state.game.status,
    message: winner ? `Operasi selesai. Juara: ${winner.username}` : 'Operasi selesai tanpa peserta aktif.',
    winner,
    notices,
    leaderboard,
    totalQuestions: MAX_MATCH_QUESTIONS,
    returnToLobbyInSec: RETURN_TO_LOBBY_SECONDS,
  })

  state.game.timer = setTimeout(transitionToLobby, RETURN_TO_LOBBY_SECONDS * 1000)
}

const applyEliminations = (players) => {
  const eliminated = []
  for (const p of players) {
    const ref = state.players.get(p.id)
    if (ref && ref.active && ref.connected) {
      ref.active = false
      eliminated.push(ref)
    }
  }
  return eliminated
}

const scheduleContinueFlow = () => {
  if (getContestants().length <= 1 || state.game.currentQuestionNumber >= MAX_MATCH_QUESTIONS) {
    finishMatch()
    return
  }
  if (state.game.questionIndex < state.game.currentRoundQuestions.length - 1) {
    state.game.timer = setTimeout(sendQuestion, QUESTION_GAP_SECONDS * 1000)
    return
  }
  state.game.timer = setTimeout(startRound, ROUND_BREAK_SECONDS * 1000)
}

const finalizeCheckpoint = ({ targetRemaining, eliminatedPlayers, reason }) => {
  state.game.status = 'elimination'
  broadcast({
    event: 'ELIMINATION',
    status: state.game.status,
    message: `Checkpoint eliminasi selesai (${reason}). Target tersisa: ${targetRemaining} agen aktif.`,
    eliminatedList: eliminatedPlayers.map(serializePlayer),
    targetRemaining,
    leaderboard: getLeaderboard(),
  })
  state.game.timer = setTimeout(scheduleContinueFlow, 1900)
}

const resolveDuel = () => {
  const duel = state.game.duel
  if (!duel) return

  const tiePlayers = duel.tiePlayerIds.map((id) => state.players.get(id)).filter(Boolean)
  let duelLosers = []

  if (duel.type === 'rps' && tiePlayers.length === 2 && duel.losersNeeded === 1) {
    const [a, b] = tiePlayers
    const aChoice = duel.choices.get(a.id)
    const bChoice = duel.choices.get(b.id)
    const winMap = { rock: 'scissors', paper: 'rock', scissors: 'paper' }

    if (aChoice && bChoice && aChoice !== bChoice) {
      duelLosers = winMap[aChoice] === bChoice ? [b] : [a]
    } else {
      duelLosers = [Math.random() < 0.5 ? a : b]
    }
  } else {
    duelLosers = shuffleArray(tiePlayers).slice(0, duel.losersNeeded)
  }

  const preEliminated = duel.preEliminatedIds.map((id) => state.players.get(id)).filter(Boolean)
  const eliminatedPlayers = applyEliminations([...preEliminated, ...duelLosers])

  broadcast({
    event: 'DUEL_RESULT',
    status: 'duel_result',
    duelType: duel.type,
    message: duel.type === 'rps'
      ? 'Duel batu-kertas-gunting selesai. Agen kalah dieliminasi.'
      : 'Hompimpa selesai. Agen terpilih dieliminasi.',
    eliminatedList: eliminatedPlayers.map(serializePlayer),
    targetRemaining: duel.targetRemaining,
    leaderboard: getLeaderboard(),
  })

  state.game.duel = null
  finalizeCheckpoint({
    targetRemaining: duel.targetRemaining,
    eliminatedPlayers,
    reason: duel.type === 'rps' ? 'duel batu-kertas-gunting' : 'hompimpa',
  })
}

const startDuel = ({ tiePlayers, losersNeeded, targetRemaining, preEliminated }) => {
  state.game.status = 'duel'
  state.game.duel = {
    type: tiePlayers.length === 2 ? 'rps' : 'hompimpa',
    tiePlayerIds: tiePlayers.map((p) => p.id),
    losersNeeded,
    targetRemaining,
    preEliminatedIds: preEliminated.map((p) => p.id),
    choices: new Map(),
    endsAt: Date.now() + DUEL_SECONDS * 1000,
  }

  broadcast({
    event: 'DUEL_START',
    status: state.game.status,
    duelType: state.game.duel.type,
    durationSec: DUEL_SECONDS,
    tiePlayers: tiePlayers.map(serializePlayer),
    losersNeeded,
    targetRemaining,
    monitorMessage: state.game.duel.type === 'rps'
      ? 'Draw 2 agen: duel batu-kertas-gunting dimulai.'
      : 'Draw multi-agen: hompimpa dimulai.',
    leaderboard: getLeaderboard(),
  })

  state.game.timer = setTimeout(resolveDuel, DUEL_SECONDS * 1000)
}

const runCheckpointIfNeeded = () => {
  if (state.game.checkpointCursor >= state.game.checkpointTargets.length) return false
  const marker = state.game.checkpointQuestionMarkers[state.game.checkpointCursor]
  if (state.game.currentQuestionNumber < marker) return false

  const targetRemaining = state.game.checkpointTargets[state.game.checkpointCursor]
  state.game.checkpointCursor += 1

  const active = getContestants().sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score
    return a.username.localeCompare(b.username)
  })

  if (active.length <= targetRemaining) {
    broadcast({
      event: 'ELIMINATION',
      status: 'elimination',
      message: `Checkpoint verifikasi: peserta aktif sudah <= ${targetRemaining}, tidak ada eliminasi tambahan.`,
      eliminatedList: [],
      targetRemaining,
      leaderboard: getLeaderboard(),
    })
    state.game.timer = setTimeout(scheduleContinueFlow, 1300)
    return true
  }

  const eliminateCount = active.length - targetRemaining
  const thresholdScore = active[eliminateCount - 1].score
  const definiteLosers = active.filter((p) => p.score < thresholdScore)
  const tiePlayers = active.filter((p) => p.score === thresholdScore)
  const remainingToEliminate = eliminateCount - definiteLosers.length

  if (remainingToEliminate <= 0) {
    const eliminatedPlayers = applyEliminations(definiteLosers)
    finalizeCheckpoint({ targetRemaining, eliminatedPlayers, reason: 'skor murni' })
    return true
  }

  if (remainingToEliminate >= tiePlayers.length) {
    const eliminatedPlayers = applyEliminations([...definiteLosers, ...tiePlayers])
    finalizeCheckpoint({ targetRemaining, eliminatedPlayers, reason: 'seluruh tie-group dieliminasi' })
    return true
  }

  startDuel({
    tiePlayers,
    losersNeeded: remainingToEliminate,
    targetRemaining,
    preEliminated: definiteLosers,
  })
  return true
}

const nextPhaseAfterQuestion = () => {
  if (state.game.currentQuestionNumber >= MAX_MATCH_QUESTIONS) {
    finishMatch()
    return
  }
  if (runCheckpointIfNeeded()) return
  scheduleContinueFlow()
}

const completeQuestion = () => {
  clearGameTimer()
  const scenario = getScenarioById(state.game.currentScenarioId)
  const question = getQuestionById(scenario, state.game.currentQuestionId)
  const answerRecords = []
  let fastest = null

  for (const p of getContestants()) {
    const ans = state.game.answers.get(p.id)
    const isCorrect = ans?.choiceIndex === question.answerIndex
    const responseMs = ans ? ans.responseMs : null

    if (isCorrect) {
      p.comboStreak += 1
      p.bestCombo = Math.max(p.bestCombo, p.comboStreak)
    } else {
      p.comboStreak = 0
    }

    const speedBonus = isCorrect && responseMs !== null
      ? Math.max(0, Math.floor((state.game.currentAnswerSeconds * 1000 - responseMs) / 120))
      : 0
    const comboBonus = isCorrect ? Math.max(0, (p.comboStreak - 1) * 25) : 0
    const gained = (isCorrect ? 100 : 0) + speedBonus + comboBonus
    p.score += gained

    if (isCorrect && ans && (!fastest || ans.responseMs < fastest.responseMs)) {
      fastest = { playerId: p.id, username: p.username, responseMs: ans.responseMs }
    }

    answerRecords.push({
      playerId: p.id,
      username: p.username,
      choiceIndex: ans?.choiceIndex,
      isCorrect,
      responseMs,
      speedBonus,
      comboBonus,
      comboStreak: p.comboStreak,
      gained,
      unanswered: !ans,
    })
  }

  state.game.currentQuestionNumber += 1
  state.game.status = 'result'
  broadcast({
    event: 'RESULT',
    status: state.game.status,
    round: state.game.round,
    questionNumber: state.game.currentQuestionNumber,
    totalQuestions: MAX_MATCH_QUESTIONS,
    roundQuestionIndex: state.game.questionIndex,
    roundQuestionTotal: state.game.currentRoundQuestions.length,
    correctAnswerIndex: question.answerIndex,
    fastest,
    answers: answerRecords,
    leaderboard: getLeaderboard(),
  })

  state.game.answers = new Map()
  state.game.timer = setTimeout(nextPhaseAfterQuestion, 2200)
}

function sendQuestion() {
  clearGameTimer()
  state.game.questionIndex += 1
  if (state.game.currentQuestionNumber >= MAX_MATCH_QUESTIONS) {
    finishMatch()
    return
  }
  if (state.game.questionIndex >= state.game.currentRoundQuestions.length) {
    scheduleContinueFlow()
    return
  }

  const scenario = getScenarioById(state.game.currentScenarioId)
  const questionId = state.game.currentRoundQuestions[state.game.questionIndex]
  const question = getQuestionById(scenario, questionId)
  state.game.status = 'question'
  state.game.answers = new Map()
  state.game.currentQuestionStart = Date.now()
  state.game.currentQuestionId = question.id

  broadcast({
    event: 'QUESTION',
    status: state.game.status,
    round: state.game.round,
    scenarioCode: scenario.code,
    questionNumber: state.game.currentQuestionNumber + 1,
    totalQuestions: MAX_MATCH_QUESTIONS,
    roundQuestionIndex: state.game.questionIndex,
    roundQuestionTotal: state.game.currentRoundQuestions.length,
    durationSec: state.game.currentAnswerSeconds,
    question: { id: question.id, text: question.text, options: question.options },
    leaderboard: getLeaderboard(),
  })

  state.game.timer = setTimeout(completeQuestion, state.game.currentAnswerSeconds * 1000 + ANSWER_GRACE_MS)
}

const burnPhase = () => {
  clearGameTimer()
  state.game.status = 'burn'
  broadcast({
    event: 'BURN',
    status: state.game.status,
    durationSec: BURN_SECONDS,
    message: 'Dokumen briefing dimusnahkan. Pertahankan detail memori operasional.',
  })
  state.game.timer = setTimeout(() => {
    state.game.questionIndex = -1
    sendQuestion()
  }, BURN_SECONDS * 1000)
}

function startRound() {
  clearGameTimer()
  if (state.game.currentQuestionNumber >= MAX_MATCH_QUESTIONS) {
    finishMatch()
    return
  }
  if (state.game.roundCursor >= state.game.roundPlans.length) {
    finishMatch()
    return
  }

  state.game.round += 1
  state.game.currentBriefingSeconds = getRoundBriefingSeconds(state.game.round)
  state.game.currentAnswerSeconds = getRoundAnswerSeconds(state.game.round)

  const plan = state.game.roundPlans[state.game.roundCursor]
  state.game.roundCursor += 1
  state.game.currentScenarioId = plan.scenarioId
  state.game.currentRoundQuestions = plan.questionIds
  state.game.questionIndex = -1

  const scenario = getScenarioById(plan.scenarioId)
  state.game.status = 'briefing'
  broadcast({
    event: 'BRIEFING',
    status: state.game.status,
    round: state.game.round,
    scenarioCode: scenario.code,
    durationSec: state.game.currentBriefingSeconds,
    answerDurationSec: state.game.currentAnswerSeconds,
    briefing: scenario.briefing,
    totalQuestions: MAX_MATCH_QUESTIONS,
    roundQuestionTotal: plan.questionIds.length,
    answeredSoFar: state.game.currentQuestionNumber,
    leaderboard: getLeaderboard(),
  })
  state.game.timer = setTimeout(burnPhase, state.game.currentBriefingSeconds * 1000)
}

const startGame = (initiatorId) => {
  const initiator = state.players.get(initiatorId)
  if (!initiator || initiatorId !== state.hostId) return
  if (state.game.status !== 'lobby' && state.game.status !== 'finished') return
  if (getContestants().length < 2) {
    send(initiator.ws, { event: 'START_GAME', error: 'Minimal 2 player aktif untuk memulai game.' })
    return
  }

  resetMatchState()
  state.game.status = 'starting'
  broadcast({
    event: 'START_GAME',
    status: state.game.status,
    startedBy: initiator.username,
    message: 'Match dimulai dengan 10 soal. Checkpoint eliminasi: 10 -> 7 -> 5 -> 3 -> 1.',
    totalQuestions: MAX_MATCH_QUESTIONS,
    checkpointTargets: state.game.checkpointTargets,
    leaderboard: getLeaderboard(),
  })
  state.game.timer = setTimeout(startRound, 1200)
}

const handleDisconnect = (playerId) => {
  const player = state.players.get(playerId)
  if (!player) return
  player.connected = false
  player.active = false

  if (state.hostId === playerId) {
    const nextHost = getConnectedPlayers()[0]
    state.hostId = nextHost ? nextHost.id : null
  }

  emitLobby('JOIN')

  if (state.game.status === 'duel' && state.game.duel) {
    if (state.game.duel.tiePlayerIds.includes(playerId)) {
      state.game.duel.choices.set(playerId, 'disconnected')
    }
  }

  if (state.game.status === 'question') {
    const waiting = getContestants().filter((p) => !state.game.answers.has(p.id))
    if (waiting.length === 0) completeQuestion()
  }

  if (state.game.status !== 'lobby' && state.game.status !== 'finished' && getContestants().length === 0) {
    finishMatch()
  }
}

app.get('/', (c) => c.html(readFileSync(new URL('./index.html', import.meta.url), 'utf8')))

app.get(
  '/ws',
  upgradeWebSocket(() => {
    const playerId = crypto.randomUUID()

    return {
      onMessage(evt, ws) {
        let msg
        try {
          msg = JSON.parse(String(evt.data))
        } catch {
          return
        }

        if (msg.event === 'JOIN') {
          const requested = String(msg.username || '').trim().slice(0, 18)
          if (!requested) {
            send(ws, { event: 'JOIN', error: 'Username wajib diisi.' })
            return
          }
          if (getConnectedPlayers().length >= MAX_ROOM_PLAYERS) {
            send(ws, { event: 'JOIN', error: `Room penuh. Maksimal ${MAX_ROOM_PLAYERS} peserta.` })
            return
          }

          const used = new Set(getPlayersArray().filter((p) => p.connected).map((p) => p.username.toLowerCase()))
          let username = requested
          let count = 2
          while (used.has(username.toLowerCase())) {
            username = `${requested}-${count}`
            count += 1
          }

          const inMatch = state.game.status !== 'lobby' && state.game.status !== 'finished'
          const player = {
            id: playerId,
            username,
            ws,
            score: 0,
            active: !inMatch,
            connected: true,
            comboStreak: 0,
            bestCombo: 0,
          }
          state.players.set(playerId, player)
          if (!state.hostId) state.hostId = playerId

          send(ws, {
            event: 'JOIN',
            self: serializePlayer(player),
            hostId: state.hostId,
            status: state.game.status,
            message: inMatch
              ? `Agen ${username} masuk sebagai spectator. Tunggu match berikutnya.`
              : `Agen ${username} terverifikasi.`,
          })
          emitLobby('JOIN')
          return
        }

        const player = state.players.get(playerId)
        if (!player || !player.connected) return

        if (msg.event === 'START_GAME') {
          startGame(playerId)
          return
        }

        if (msg.event === 'DUEL_CHOICE') {
          const duel = state.game.duel
          if (!duel || state.game.status !== 'duel' || duel.type !== 'rps') return
          if (!duel.tiePlayerIds.includes(playerId)) return
          const choice = String(msg.choice || '').toLowerCase()
          if (!['rock', 'paper', 'scissors'].includes(choice)) return
          if (duel.choices.has(playerId)) {
            send(player.ws, { event: 'DUEL_CHOICE', error: 'Pilihan duel sudah dikunci.' })
            return
          }
          duel.choices.set(playerId, choice)
          send(player.ws, { event: 'DUEL_CHOICE', accepted: true, choice })
          broadcast({ event: 'DUEL_CHOICE', playerId, username: player.username })
          return
        }

        if (msg.event !== 'ANSWER') return
        if (state.game.status !== 'question') {
          send(player.ws, { event: 'ANSWER', error: 'Fase pertanyaan tidak aktif.' })
          return
        }
        if (!player.active || !player.connected) {
          send(player.ws, { event: 'ANSWER', error: 'Anda tidak terdaftar sebagai kontestan aktif.' })
          return
        }
        if (state.game.answers.has(player.id)) {
          send(player.ws, { event: 'ANSWER', error: 'Jawaban ganda terdeteksi. Jawaban pertama sudah dikunci.' })
          return
        }

        const elapsed = Date.now() - state.game.currentQuestionStart
        if (elapsed > state.game.currentAnswerSeconds * 1000 + ANSWER_GRACE_MS) {
          send(player.ws, { event: 'ANSWER', error: 'Waktu habis. Jawaban tidak diterima.' })
          return
        }

        const scenario = getScenarioById(state.game.currentScenarioId)
        const question = getQuestionById(scenario, state.game.currentQuestionId)
        const choiceIndex = Number(msg.choiceIndex)
        if (Number.isNaN(choiceIndex) || choiceIndex < 0 || choiceIndex >= question.options.length) return

        state.game.answers.set(player.id, { choiceIndex, responseMs: elapsed })
        send(player.ws, { event: 'ANSWER', accepted: true, playerId: player.id, choiceIndex, responseMs: elapsed })
        broadcast({ event: 'ANSWER', status: state.game.status, playerId: player.id, username: player.username, hasAnswered: true })

        const waiting = getContestants().filter((p) => !state.game.answers.has(p.id))
        if (waiting.length === 0) completeQuestion()
      },
      onClose() {
        handleDisconnect(playerId)
      },
    }
  })
)

const server = serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`Intel Memory Game running on http://localhost:${PORT}`)
})

injectWebSocket(server)
