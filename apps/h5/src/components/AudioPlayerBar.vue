<script setup lang="ts">
/**
 * 第五阶段 M7：AI 语音朗读悬浮播放器（ARTICLE_AUDIO_READING_SPEC §2/§3）。
 * 交互：文章标题/导读后「听文章」入口 → 播放时底部固定迷你播放器 → 展开完整控制。
 * 说明：当前为占位 TTS（决策 D），音频 URL 为显式标注的占位地址；
 * 播放器以分段时长驱动进度与正文高亮，真实 TTS 接入后替换为音频 currentTime 即可，交互契约不变。
 */
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import type { AudioReading, BodyBlock } from '@gka/shared'

const props = defineProps<{
  reading: AudioReading | null
  blocks: BodyBlock[]
  /** 由父组件提供的高亮回调：当前朗读的 bodyBlocks 下标 */
}>()
const emit = defineEmits<{
  (e: 'highlight', blockIndex: number): void
  (e: 'no-audio'): void
}>()

const playing = ref(false)
const expanded = ref(false)
const closed = ref(false)
const elapsedMs = ref(0)
const rate = ref(1)
const activeSegment = ref(0)
let ticker: ReturnType<typeof setInterval> | null = null

const segments = computed(() => props.reading?.segments || [])
const durationMs = computed(() => props.reading?.durationMs || 0)
const ready = computed(() => props.reading?.status === 'ready' && segments.value.length > 0)
const rates = [0.8, 1, 1.25, 1.5, 2]

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000)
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

function startTicker() {
  stopTicker()
  ticker = setInterval(() => {
    elapsedMs.value = Math.min(durationMs.value, elapsedMs.value + 250 * rate.value)
    syncHighlight()
    if (elapsedMs.value >= durationMs.value) {
      playing.value = false
      stopTicker()
    }
  }, 250)
}
function stopTicker() {
  if (ticker !== null) { clearInterval(ticker); ticker = null }
}

function start() {
  if (!ready.value) { emit('no-audio'); return }
  closed.value = false
  playing.value = true
  if (elapsedMs.value >= durationMs.value) elapsedMs.value = 0
  startTicker()
  syncHighlight()
}
function pause() {
  playing.value = false
  stopTicker()
}
function toggle() { playing.value ? pause() : start() }
function close() {
  pause()
  closed.value = true
  expanded.value = false
  elapsedMs.value = 0
  emit('highlight', -1)
}
function seek(ms: number) {
  elapsedMs.value = Math.max(0, Math.min(durationMs.value, ms))
  syncHighlight()
}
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
  // 切换倍速不从头播放：保持 elapsed，仅调整 ticker 步长
}

watch(() => props.reading?.contentHash, () => { close() })
onBeforeUnmount(() => { stopTicker() })

defineExpose({ start, pause, close })
</script>

<template>
  <div class="audio-reader">
    <!-- 听文章入口：标题/导读之后、正文之前；未播放时不占底部空间 -->
    <button v-if="!closed && !playing" class="listen-entry" @click="start" aria-label="听文章">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4" height="7" rx="2"/><rect x="17.5" y="13" width="4" height="7" rx="2"/></svg>
      <span>听文章</span>
      <small v-if="!ready" class="listen-tip">（语音未就绪）</small>
    </button>

    <!-- 底部固定迷你播放器 -->
    <div v-if="playing && !closed" class="mini-player" aria-label="语音朗读播放器">
      <button class="mp-main" @click="toggle" :aria-label="playing ? '暂停朗读' : '继续朗读'">
        <span class="mp-icon">{{ playing ? '❚❚' : '▶' }}</span>
        <span class="mp-label">朗读中 · {{ fmt(elapsedMs) }}/{{ fmt(durationMs) }}</span>
      </button>
      <button class="mp-expand" @click="expanded = !expanded" :aria-label="expanded ? '收起控制面板' : '展开控制面板'">
        {{ expanded ? '▾' : '▴' }}
      </button>
      <button class="mp-close" @click="close" aria-label="关闭朗读">×</button>

      <!-- 展开完整控制面板 -->
      <div v-if="expanded" class="full-panel">
        <div class="fp-row">
          <button class="fp-ctrl" @click="prev" aria-label="上一段">⏮</button>
          <button class="fp-ctrl fp-play" @click="toggle" aria-label="播放/暂停">{{ playing ? '❚❚' : '▶' }}</button>
          <button class="fp-ctrl" @click="next" aria-label="下一段">⏭</button>
        </div>
        <div class="fp-seek">
          <input type="range" min="0" :max="durationMs" step="250" :value="elapsedMs" @input="seek(Number(($event.target as HTMLInputElement).value))" aria-label="朗读进度" />
        </div>
        <div class="fp-time">{{ fmt(elapsedMs) }} / {{ fmt(durationMs) }}</div>
        <div class="fp-rates">
          <button v-for="r in rates" :key="r" class="fp-rate" :class="{ active: rate === r }" @click="setRate(r)">{{ r }}×</button>
        </div>
        <div class="fp-seg">第 {{ activeSegment + 1 }} / {{ segments.length }} 段 · 正文同步高亮</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.listen-entry { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--gka-border); background: var(--gka-surface); color: var(--gka-primary); border-radius: 999px; padding: 7px 14px; font-size: 12px; font-weight: 700; margin: 2px 0 14px; }
.listen-tip { color: var(--gka-text-muted); font-weight: 400; font-size: 10px; }
.mini-player { position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%); width: 366px; max-width: calc(100vw - 32px); background: #1c1a17; color: #fffdf8; border-radius: 14px; padding: 10px 12px; display: flex; align-items: center; gap: 8px; z-index: 40; box-shadow: 0 10px 30px rgba(0,0,0,.3); }
.mp-main { flex: 1; display: flex; align-items: center; gap: 10px; background: none; border: 0; color: inherit; text-align: left; min-height: 40px; }
.mp-icon { font-size: 14px; }
.mp-label { font-size: 12px; }
.mp-expand, .mp-close { background: none; border: 0; color: inherit; font-size: 18px; min-width: 34px; min-height: 40px; }
.full-panel { position: absolute; bottom: 62px; left: 0; right: 0; background: #26231f; border-radius: 14px; padding: 14px; }
.fp-row { display: flex; align-items: center; justify-content: center; gap: 18px; }
.fp-ctrl { background: none; border: 0; color: #fffdf8; font-size: 18px; min-width: 40px; min-height: 40px; }
.fp-play { font-size: 22px; }
.fp-seek input { width: 100%; accent-color: var(--gka-primary); }
.fp-time { font-size: 11px; color: #c9c2b6; text-align: center; margin-top: 2px; }
.fp-rates { display: flex; gap: 6px; justify-content: center; margin-top: 10px; }
.fp-rate { background: none; border: 1px solid #5b564d; color: #c9c2b6; border-radius: 999px; padding: 4px 9px; font-size: 11px; }
.fp-rate.active { background: var(--gka-primary); border-color: var(--gka-primary); color: #fff; }
.fp-seg { font-size: 10px; color: #9a9388; text-align: center; margin-top: 10px; }
</style>
