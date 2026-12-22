<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'

/**
 * SPEC B：单篇内容动态展示页（仅点击卡片后进入）
 * - previewSegments 分段依次呈现，平滑上移，节奏舒适可读，结束后停留不循环
 * - 暂停/继续、用户手动接管滚动、明确「阅读全文」入口
 * - 可选背景音乐：默认不有声自动播放；受限时用户首次交互后启动；离页/隐藏停止；加载失败不影响文字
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
let timer: ReturnType<typeof setInterval> | null = null
let programmaticScroll = false

// 音乐状态
const audioEl = ref<HTMLAudioElement | null>(null)
const musicOn = ref(false)
const musicBlocked = ref(false)
const musicError = ref('')

const sectionTitle = computed(() =>
  MOCK_SECTIONS.find((s) => s.key === article.value?.section)?.title || '',
)
const hasAudio = computed(() => Boolean(article.value?.backgroundAudio?.url))
const segments = computed(() => article.value?.previewSegments || [])

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

function startTimer() {
  stopTimer()
  if (paused.value || finished.value || userTookOver.value || reducedMotion.value) return
  if (segments.value.length <= 1) {
    finished.value = true
    return
  }
  // 舒适阅读节奏：约 3.6 秒推进一段
  timer = setInterval(() => {
    if (activeIndex.value < segments.value.length - 1) {
      activeIndex.value += 1
      scrollToActive()
    } else {
      finished.value = true
      stopTimer()
    }
  }, 3600)
}

function scrollToActive() {
  const el = segRefs.value[activeIndex.value]
  const area = scrollArea.value
  if (!el || !area) return
  programmaticScroll = true
  area.scrollTo({ top: Math.max(0, el.offsetTop - 40), behavior: reducedMotion.value ? 'auto' : 'smooth' })
  setTimeout(() => { programmaticScroll = false }, 650)
}

function onUserScroll() {
  if (programmaticScroll) return
  // 用户手动滚动即接管阅读，暂停自动推进，避免与动画冲突
  if (!userTookOver.value && !finished.value) {
    userTookOver.value = true
    paused.value = true
    stopTimer()
    pauseAudio()
  }
}

function togglePause() {
  if (finished.value) {
    // 已结束则从头重播（仅在用户明确再次点击时）
    activeIndex.value = 0
    finished.value = false
    userTookOver.value = false
    paused.value = false
    scrollArea.value?.scrollTo({ top: 0, behavior: 'auto' })
    startTimer()
    if (musicOn.value) playAudio()
    return
  }
  paused.value = !paused.value
  if (paused.value) {
    stopTimer()
    pauseAudio()
  } else {
    userTookOver.value = false
    startTimer()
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
  stopTimer()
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
      startTimer()
    }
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
      preload="none"
      @error="onAudioError"
    />

    <!-- 顶部返回与状态 -->
    <div class="dynamic-top">
      <button class="dyn-back" aria-label="返回" @click.stop="router.back()">← 返回</button>
      <span class="dyn-kicker">{{ sectionTitle }} · 动态预览</span>
    </div>

    <div v-if="loading" class="dyn-state">正在加载内容…</div>
    <div v-else-if="err" class="dyn-state">{{ err }}</div>

    <div v-else-if="article" ref="scrollArea" class="dynamic-scroll" @scroll="onUserScroll">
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

      <!-- 分段内容：按段落依次呈现，平滑上移 -->
      <div class="dynamic-segments" aria-live="polite">
        <div
          v-for="(seg, i) in segments"
          :key="i"
          :ref="(el) => { segRefs[i] = el as HTMLElement | null }"
          class="dyn-seg"
          :class="{ visible: i <= activeIndex || reducedMotion, current: i === activeIndex && !finished }"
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

        <div v-if="finished || reducedMotion" class="dyn-end">
          <div class="dyn-end-line"></div>
          <p>{{ reducedMotion ? '已按系统「减少动态效果」偏好显示静态预览' : '动态预览已结束' }}</p>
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
