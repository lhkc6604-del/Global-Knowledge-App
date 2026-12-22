<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { MOCK_SECTIONS, isPlayableAudioUrl, type Article } from '@gka/shared'
import { api } from '../api/client'

/**
 * SPEC B：单篇内容动态展示页（仅点击卡片后进入）
 * - 匀速连续自动滚动（requestAnimationFrame 驱动 scrollTop），文字自然流过，无分段跳段顿挫
 * - 暂停/继续、用户手动接管滚动、明确「阅读全文」入口
 * - 背景音乐：从卡片点击进入后随自动滚动一起自动播放；若浏览器拦截有声自动播放，
 *   则降级为首次任意点击/点提示条后启动；离页/隐藏停止；加载失败不影响文字
 * - 尊重系统减少动态效果偏好；不含任何社交元素或相关推荐
 */
const route = useRoute()
const router = useRouter()
const article = ref<Article | null>(null)
const loading = ref(true)
const err = ref('')

// 动态展示状态
const activeIndex = ref(0)
const paused = ref(false)
const finished = ref(false)
const userTookOver = ref(false)
const reducedMotion = ref(false)
const scrollArea = ref<HTMLElement | null>(null)
const segRefs = ref<Array<HTMLElement | null>>([])
const coverFailed = ref(false)
const failedSegs = ref<Record<number, boolean>>({})
/** 匀速自然滚动速度（px/秒），舒适阅读节奏 */
const SCROLL_SPEED = 34
let rafId: number | null = null
let lastFrameAt = 0

// 音乐状态
const audioEl = ref<HTMLAudioElement | null>(null)
const musicOn = ref(false)
const musicBlocked = ref(false)
const musicError = ref('')

const sectionTitle = computed(() =>
  MOCK_SECTIONS.find((s) => s.key === article.value?.section)?.title || '',
)
const hasAudio = computed(() => isPlayableAudioUrl(article.value?.backgroundAudio?.url))
const segments = computed(() => article.value?.previewSegments || [])

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  lastFrameAt = 0
}

/** 匀速连续滚动：每帧按实际经过时间推进 scrollTop，文字自然流过 */
function frame(now: number) {
  const area = scrollArea.value
  if (!area || paused.value || finished.value || userTookOver.value || reducedMotion.value) {
    stopLoop()
    return
  }
  if (!lastFrameAt) lastFrameAt = now
  // 限制单帧步长，避免切后台恢复后一次性跳动过大
  const dt = Math.min(now - lastFrameAt, 100)
  lastFrameAt = now
  const maxScroll = area.scrollHeight - area.clientHeight
  if (maxScroll <= 0) {
    finished.value = true
    stopLoop()
    return
  }
  area.scrollTop = Math.min(maxScroll, area.scrollTop + (SCROLL_SPEED * dt) / 1000)
  syncActiveIndex(area)
  if (area.scrollTop >= maxScroll - 1) {
    finished.value = true
    stopLoop()
    return
  }
  rafId = requestAnimationFrame(frame)
}

/** 根据当前视口位置同步高亮段落（仅用于 .current 轻微描边，不控制显隐） */
function syncActiveIndex(area: HTMLElement) {
  const anchor = area.getBoundingClientRect().top + area.clientHeight * 0.35
  let idx = 0
  for (let i = 0; i < segRefs.value.length; i++) {
    const el = segRefs.value[i]
    if (el && el.getBoundingClientRect().top <= anchor) idx = i
  }
  activeIndex.value = idx
}

function startLoop() {
  stopLoop()
  if (paused.value || finished.value || userTookOver.value || reducedMotion.value) return
  rafId = requestAnimationFrame(frame)
}

/** 用户主动滚轮/触摸即接管阅读，暂停自动滚动，避免与动画冲突 */
function onUserTakeOver() {
  if (finished.value || reducedMotion.value || userTookOver.value) return
  userTookOver.value = true
  paused.value = true
  stopLoop()
  pauseAudio()
}

function togglePause() {
  if (finished.value) {
    // 已结束则从头重播（仅在用户明确再次点击时）
    activeIndex.value = 0
    finished.value = false
    userTookOver.value = false
    paused.value = false
    scrollArea.value?.scrollTo({ top: 0, behavior: 'auto' })
    startLoop()
    if (musicOn.value) playAudio()
    return
  }
  paused.value = !paused.value
  if (paused.value) {
    stopLoop()
    pauseAudio()
  } else {
    userTookOver.value = false
    startLoop()
    if (musicOn.value) playAudio()
  }
}

/* ---------------- 音乐生命周期 ---------------- */

async function playAudio() {
  const el = audioEl.value
  if (!el) return
  musicError.value = ''
  musicBlocked.value = false
  try {
    await el.play()
    musicOn.value = true
  } catch {
    // 自动播放受限：保持静音降级，提示用户首次点击后开启
    musicOn.value = false
    musicBlocked.value = true
  }
}

function pauseAudio() {
  audioEl.value?.pause()
}

function onAudioError() {
  musicError.value = '背景音乐加载失败或格式不支持，文字展示不受影响。'
  musicOn.value = false
}

function toggleMusic() {
  if (musicOn.value) {
    pauseAudio()
    musicOn.value = false
    return
  }
  playAudio()
}

/** 自动播放受限时，用户首次点击页面后再尝试启动音乐 */
function onFirstInteraction() {
  if (musicBlocked.value && hasAudio.value && !musicOn.value && !paused.value) {
    playAudio()
  }
}

function stopAll() {
  stopLoop()
  pauseAudio()
  musicOn.value = false
}

function onVisibilityChange() {
  if (document.hidden) stopAll()
}

function goReadFull() {
  stopAll()
  if (article.value) router.push(`/article/${article.value.id}`)
}

async function load() {
  stopAll()
  loading.value = true
  err.value = ''
  activeIndex.value = 0
  paused.value = false
  finished.value = false
  userTookOver.value = false
  musicBlocked.value = false
  musicError.value = ''
  coverFailed.value = false
  failedSegs.value = {}
  try {
    const r = await api.article(String(route.params.id))
    article.value = r.data
    await nextTick()
    scrollArea.value?.scrollTo({ top: 0, behavior: 'auto' })
    if (reducedMotion.value) {
      finished.value = true
    } else {
      startLoop()
    }
    // 从卡片点击进入后，随自动滚动一起尝试自动播放背景音乐；
    // 若浏览器拦截有声自动播放，playAudio 会降级为提示用户首次点击开启
    if (hasAudio.value) playAudio()
  } catch (e) {
    err.value = `内容不存在或未发布：${String(e)}`
    article.value = null
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  reducedMotion.value = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false
  document.addEventListener('visibilitychange', onVisibilityChange)
  load()
})
onBeforeUnmount(() => {
  stopAll()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
onBeforeRouteLeave(() => { stopAll() })
watch(() => route.params.id, load)
</script>

<template>
  <div class="dynamic-page" @click="onFirstInteraction">
    <audio
      v-if="hasAudio && article?.backgroundAudio"
      ref="audioEl"
      :src="article.backgroundAudio.url"
      loop
      preload="metadata"
      @error="onAudioError"
    />

    <!-- 顶部返回与状态 -->
    <div class="dynamic-top">
      <button class="dyn-back" aria-label="返回" @click.stop="router.back()">← 返回</button>
      <span class="dyn-kicker">{{ sectionTitle }} · 动态预览</span>
    </div>

    <div v-if="loading" class="dyn-state">正在加载内容…</div>
    <div v-else-if="err" class="dyn-state">{{ err }}</div>

    <div
      v-else-if="article"
      ref="scrollArea"
      class="dynamic-scroll"
      @wheel="onUserTakeOver"
      @touchstart="onUserTakeOver"
    >
      <!-- 主题视觉背景 -->
      <div class="dynamic-hero" :style="{ background: article.accent }">
        <img
          v-if="article.cover && !coverFailed"
          :src="article.cover"
          :alt="article.title"
          class="dyn-cover"
          @error="coverFailed = true"
        />
        <div class="dyn-hero-overlay">
          <span class="dyn-issue">{{ sectionTitle }}</span>
          <h1>{{ article.title }}</h1>
        </div>
      </div>

      <!-- 分段内容：全部常显，随容器匀速自然上滚；current 仅作轻微高亮 -->
      <div class="dynamic-segments" aria-live="polite">
        <div
          v-for="(seg, i) in segments"
          :key="i"
          :ref="(el) => { segRefs[i] = el as HTMLElement | null }"
          class="dyn-seg"
          :class="{ current: i === activeIndex && !finished }"
        >
          <img
            v-if="seg.type === 'image' && !failedSegs[i]"
            :src="seg.url"
            :alt="seg.alt || ''"
            class="dyn-seg-img"
            @error="failedSegs[i] = true"
          />
          <div v-else-if="seg.type === 'image'" class="img-fallback" role="img" :aria-label="seg.alt || '图片加载失败'">
            图片暂不可用，文字展示不受影响
          </div>
          <p v-else class="dyn-seg-text">{{ seg.text }}</p>
          <div v-if="seg.type === 'image' && seg.caption" class="dyn-seg-caption">{{ seg.caption }}</div>
        </div>

        <!-- 结束块常驻 DOM，避免滚动中插入导致 scrollHeight 突变与停顿 -->
        <div class="dyn-end">
          <div class="dyn-end-line"></div>
          <p>{{ reducedMotion ? '已按系统「减少动态效果」偏好显示静态预览' : (finished ? '动态预览已结束' : '继续向下可阅读全文') }}</p>
          <button class="dyn-read-btn" @click.stop="goReadFull">阅读全文 →</button>
        </div>
      </div>
    </div>

    <!-- 底部控制条：暂停/继续、音乐开关、阅读全文；无社交元素 -->
    <div v-if="article" class="dynamic-controls">
      <button class="dyn-ctrl" @click.stop="togglePause" :aria-label="paused ? '继续播放' : '暂停播放'">
        {{ paused ? '▶ 继续' : '❚❚ 暂停' }}
      </button>
      <button
        v-if="hasAudio"
        class="dyn-ctrl"
        :class="{ on: musicOn }"
        @click.stop="toggleMusic"
        :aria-label="musicOn ? '关闭背景音乐' : '开启背景音乐'"
      >
        {{ musicOn ? '♪ 音乐开' : '♪ 音乐关' }}
      </button>
      <button class="dyn-read" @click.stop="goReadFull">阅读全文</button>
    </div>
    <div v-if="musicBlocked" class="dyn-hint" @click.stop="playAudio">
      浏览器限制有声自动播放，点击开启背景音乐（或保持静音阅读）
    </div>
    <div v-else-if="musicError" class="dyn-hint">{{ musicError }}</div>
  </div>
</template>
