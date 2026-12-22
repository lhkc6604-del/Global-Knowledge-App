<script setup lang="ts">
/**
 * AI 语音朗读悬浮播放器（真实 HTMLAudioElement 事件驱动）。
 * - 播放器状态严格跟随真实 <audio> 事件（play/playing/pause/waiting/error/ended/timeupdate），
 *   不再用 setInterval 假装播放；音频加载/解码失败时如实报错，绝不伪造「朗读中」。
 * - 真实 currentTime / duration / playbackRate 驱动进度、±15s、倍速与正文同步高亮。
 * - 占位 TTS（example.invalid，决策 D）会被 isPlayableAudioUrl 判为未就绪，如实提示，
 *   接入真实云 TTS 后只需把 audioUrl 指向真实音频文件即可，交互契约不变。
 * - 开发模式提供诊断面板（readyState / networkState / error / src），便于定位 Chrome 真实状态。
 */
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { isPlayableAudioUrl, type AudioReading, type BodyBlock } from '@gka/shared'

const props = defineProps<{
  reading: AudioReading | null
  blocks: BodyBlock[]
}>()
const emit = defineEmits<{
  (e: 'highlight', blockIndex: number): void
  (e: 'no-audio'): void
  (e: 'playing-change', playing: boolean): void
}>()

const audioEl = ref<HTMLAudioElement | null>(null)
const playing = ref(false)
const loading = ref(false)
const expanded = ref(false)
const closed = ref(false)
const elapsedMs = ref(0)
const realDurationMs = ref(0)
const rate = ref(1)
const activeSegment = ref(0)
const audioError = ref('')
const diagOpen = ref(false)
const diag = ref({ readyState: -1, networkState: -1, errorCode: -1, paused: true })

const isDev = import.meta.env.DEV
const segments = computed(() => props.reading?.segments || [])
const metaDurationMs = computed(() => props.reading?.durationMs || 0)
const durationMs = computed(() => realDurationMs.value || metaDurationMs.value)
/** 真实可播放音频才算就绪：占位地址显式判为未就绪 */
const realAudioReady = computed(() => isPlayableAudioUrl(props.reading?.audioUrl))
const src = computed(() => (realAudioReady.value ? String(props.reading!.audioUrl) : undefined))
const rates = [0.8, 1, 1.25, 1.5, 2]

function syncDiag() {
  const el = audioEl.value
  if (!el) return
  diag.value = {
    readyState: el.readyState,
    networkState: el.networkState,
    errorCode: el.error?.code ?? -1,
    paused: el.paused,
  }
}

function fmt(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function segmentAt(ms: number): number {
  const segs = segments.value
  for (let i = 0; i < segs.length; i++) {
    if (ms >= segs[i].startMs && ms < segs[i].endMs) return i
  }
  return ms >= durationMs.value ? Math.max(0, segs.length - 1) : 0
}

function syncHighlight() {
  const idx = segmentAt(elapsedMs.value)
  if (idx !== activeSegment.value) {
    activeSegment.value = idx
    const seg = segments.value[idx]
    if (seg) emit('highlight', seg.blockIndex)
  }
}

/* ---------------- 真实 <audio> 事件监听 ---------------- */

function onLoadStart() { audioError.value = ''; loading.value = true; syncDiag() }
function onLoadedMetadata() {
  const el = audioEl.value
  realDurationMs.value = el && Number.isFinite(el.duration) ? Math.round(el.duration * 1000) : 0
  syncDiag()
}
function onCanPlay() { loading.value = false; syncDiag() }
function onPlaying() {
  loading.value = false
  playing.value = true
  syncDiag()
  emit('playing-change', true)
}
function onPause() {
  // ended 也会触发 pause，统一由 onEnded 收尾
  playing.value = false
  syncDiag()
  emit('playing-change', false)
}
function onWaiting() { loading.value = true; syncDiag() }
function onStalled() { loading.value = true; syncDiag() }
function onTimeUpdate() {
  const el = audioEl.value
  if (!el) return
  elapsedMs.value = Math.round(el.currentTime * 1000)
  syncHighlight()
}
function onEnded() {
  playing.value = false
  loading.value = false
  syncDiag()
  emit('playing-change', false)
  emit('highlight', -1)
}
function onError() {
  const el = audioEl.value
  const code = el?.error?.code
  const map: Record<number, string> = {
    1: '加载被中止', 2: '网络错误，无法获取音频文件', 3: '音频解码失败', 4: '音频源不可用或格式不支持',
  }
  audioError.value = `音频播放失败：${code ? (map[code] || `错误码 ${code}`) : '未知错误'}（真实音频未就绪，不会假装播放）`
  playing.value = false
  loading.value = false
  syncDiag()
  emit('playing-change', false)
  emit('no-audio')
}

/* ---------------- 控制指令（全部落到真实 audio 元素） ---------------- */

async function start() {
  if (!realAudioReady.value) {
    audioError.value = '语音尚未就绪：当前为占位 TTS，未生成真实音频文件；接入真实 TTS 服务商后可播放。'
    emit('no-audio')
    return
  }
  const el = audioEl.value
  if (!el) return
  closed.value = false
  audioError.value = ''
  el.playbackRate = rate.value
  if (el.ended || (el.currentTime >= (el.duration || 0) - 0.2)) el.currentTime = 0
  try {
    await el.play() // 真实播放请求；只有 onPlaying 事件才置 playing=true
  } catch (e) {
    audioError.value = `无法启动播放：${String(e)}`
    emit('no-audio')
  }
}
function pause() { audioEl.value?.pause() }
function toggle() { playing.value ? pause() : start() }
function close() {
  pause()
  const el = audioEl.value
  if (el) el.currentTime = 0
  closed.value = true
  expanded.value = false
  elapsedMs.value = 0
  audioError.value = ''
  emit('highlight', -1)
}
function seek(ms: number) {
  const el = audioEl.value
  if (!el) return
  const target = Math.max(0, Math.min(durationMs.value, ms)) / 1000
  el.currentTime = target
  elapsedMs.value = Math.round(target * 1000)
  syncHighlight()
}
/** ±15 秒快退/快进（真实 currentTime） */
function seekBy(deltaMs: number) { seek(elapsedMs.value + deltaMs) }
function prev() {
  const i = Math.max(0, segmentAt(elapsedMs.value) - 1)
  seek(segments.value[i]?.startMs || 0)
}
function next() {
  const i = Math.min(segments.value.length - 1, segmentAt(elapsedMs.value) + 1)
  seek(segments.value[i]?.startMs || 0)
}
function setRate(r: number) {
  rate.value = r
  if (audioEl.value) audioEl.value.playbackRate = r
}

watch(() => props.reading?.contentHash, () => { close() })
watch(() => props.reading?.audioUrl, () => { close() })
onBeforeUnmount(() => {
  const el = audioEl.value
  if (el) { el.pause(); el.src = '' }
})

defineExpose({ start, pause, close })
</script>

<template>
  <div class="audio-reader">
    <!-- 真实音频元素：绝不省略、绝不用定时器模拟 -->
    <audio
      v-if="src"
      ref="audioEl"
      :src="src"
      preload="metadata"
      @loadstart="onLoadStart"
      @loadedmetadata="onLoadedMetadata"
      @durationchange="onLoadedMetadata"
      @canplay="onCanPlay"
      @playing="onPlaying"
      @pause="onPause"
      @waiting="onWaiting"
      @stalled="onStalled"
      @timeupdate="onTimeUpdate"
      @ended="onEnded"
      @error="onError"
    />

    <!-- 听文章入口：标题/导读之后、正文之前 -->
    <button v-if="!closed && !playing" class="listen-entry" @click="start" aria-label="听文章">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4" height="7" rx="2"/><rect x="17.5" y="13" width="4" height="7" rx="2"/></svg>
      <span>听文章</span>
      <small v-if="!realAudioReady" class="listen-tip">（语音未就绪 · 占位 TTS）</small>
    </button>

    <div v-if="audioError && !closed" class="audio-error">{{ audioError }}</div>

    <!-- 底部固定迷你播放器：仅在真实 playing 事件后显示 -->
    <div v-if="playing && !closed" class="mini-player" aria-label="语音朗读播放器">
      <button class="mp-main" @click="toggle" :aria-label="playing ? '暂停朗读' : '继续朗读'">
        <span class="mp-icon">{{ playing ? '❚❚' : '▶' }}</span>
        <span class="mp-label">{{ loading ? '缓冲中…' : '朗读中' }} · {{ fmt(elapsedMs) }}/{{ fmt(durationMs) }}</span>
      </button>
      <button class="mp-expand" @click="expanded = !expanded" :aria-label="expanded ? '收起控制面板' : '展开控制面板'">
        {{ expanded ? '▾' : '▴' }}
      </button>
      <button class="mp-close" @click="close" aria-label="关闭朗读">×</button>

      <div v-if="expanded" class="full-panel">
        <div class="fp-row">
          <button class="fp-ctrl" @click="prev" aria-label="上一段">⏮</button>
          <button class="fp-ctrl" @click="seekBy(-15000)" aria-label="快退15秒">↺ 15s</button>
          <button class="fp-ctrl fp-play" @click="toggle" aria-label="播放/暂停">{{ playing ? '❚❚' : '▶' }}</button>
          <button class="fp-ctrl" @click="seekBy(15000)" aria-label="快进15秒">15s ↻</button>
          <button class="fp-ctrl" @click="next" aria-label="下一段">⏭</button>
        </div>
        <div class="fp-seek">
          <input type="range" min="0" :max="durationMs || 1" step="250" :value="elapsedMs" @input="seek(Number(($event.target as HTMLInputElement).value))" aria-label="朗读进度" />
        </div>
        <div class="fp-time">{{ fmt(elapsedMs) }} / {{ fmt(durationMs) }}</div>
        <div class="fp-rates">
          <button v-for="r in rates" :key="r" class="fp-rate" :class="{ active: rate === r }" @click="setRate(r)">{{ r }}×</button>
        </div>
        <div class="fp-seg">第 {{ activeSegment + 1 }} / {{ segments.length }} 段 · 正文同步高亮</div>
      </div>
    </div>

    <!-- 开发诊断面板：显示 Chrome 真实 audio 元素状态 -->
    <div v-if="isDev" class="diag-toggle">
      <button class="diag-btn" @click="diagOpen = !diagOpen">音频诊断 {{ diagOpen ? '▾' : '▴' }}</button>
      <div v-if="diagOpen" class="diag-panel">
        <div>readyState: {{ diag.readyState }}</div>
        <div>networkState: {{ diag.networkState }}</div>
        <div>error.code: {{ diag.errorCode }}</div>
        <div>paused: {{ diag.paused }}</div>
        <div>playing(ref): {{ playing }}</div>
        <div>src: {{ src || '无（占位 TTS）' }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.audio-reader { position: relative; }
.listen-entry { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--gka-border); background: var(--gka-surface); color: var(--gka-primary); border-radius: 999px; padding: 7px 14px; font-size: 12px; font-weight: 700; margin: 2px 0 14px; }
.listen-tip { color: var(--gka-text-muted); font-weight: 400; font-size: 10px; }
.audio-error { font-size: 11px; color: #b8452e; background: #fff1ec; border: 1px solid #f2c6b8; border-radius: 8px; padding: 7px 10px; margin: 0 0 12px; }
.mini-player { position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%); width: 366px; max-width: calc(100vw - 32px); background: #1c1a17; color: #fffdf8; border-radius: 14px; padding: 10px 12px; display: flex; align-items: center; gap: 8px; z-index: 40; box-shadow: 0 10px 30px rgba(0,0,0,.3); }
.mp-main { flex: 1; display: flex; align-items: center; gap: 10px; background: none; border: 0; color: inherit; text-align: left; min-height: 40px; }
.mp-icon { font-size: 14px; }
.mp-label { font-size: 12px; }
.mp-expand, .mp-close { background: none; border: 0; color: inherit; font-size: 18px; min-width: 34px; min-height: 40px; }
.full-panel { position: absolute; bottom: 62px; left: 0; right: 0; background: #26231f; border-radius: 14px; padding: 14px; }
.fp-row { display: flex; align-items: center; justify-content: center; gap: 8px; }
.fp-ctrl { background: none; border: 0; color: #fffdf8; font-size: 14px; min-width: 40px; min-height: 40px; }
.fp-play { font-size: 22px; }
.fp-seek input { width: 100%; accent-color: var(--gka-primary); }
.fp-time { font-size: 11px; color: #c9c2b6; text-align: center; margin-top: 2px; }
.fp-rates { display: flex; gap: 6px; justify-content: center; margin-top: 10px; }
.fp-rate { background: none; border: 1px solid #5b564d; color: #c9c2b6; border-radius: 999px; padding: 4px 9px; font-size: 11px; }
.fp-rate.active { background: var(--gka-primary); border-color: var(--gka-primary); color: #fff; }
.fp-seg { font-size: 10px; color: #9a9388; text-align: center; margin-top: 10px; }
.diag-toggle { margin: 8px 0 0; }
.diag-btn { background: #f4f2ed; border: 1px dashed var(--gka-border); color: var(--gka-text-muted); border-radius: 6px; font-size: 10px; padding: 4px 8px; }
.diag-panel { margin-top: 6px; border: 1px solid var(--gka-border); background: #faf8f4; border-radius: 8px; padding: 8px 10px; font: 10px/1.6 ui-monospace, monospace; color: var(--gka-text-muted); word-break: break-all; }
</style>
