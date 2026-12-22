<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'
import { useFavorites } from '../favorites'
import { reportEvent } from '../events'
import AudioPlayerBar from '../components/AudioPlayerBar.vue'

/**
 * SPEC C：完整文章阅读页（由动态展示页「阅读全文」进入）
 * - 封面（可选）→ 标题 → 导读 → 结构化图文混排 → 信息来源与参考资料 → 文章结束
 * - 不自动滚动、不自动播放背景音乐；无相关推荐/猜你喜欢/延伸阅读
 * - 底部操作仅有「收藏」「分享」；无作者/关注/点赞/评论/粉丝等社交元素
 */
const route = useRoute()
const router = useRouter()
const { has, toggle, note } = useFavorites()
const article = ref<Article | null>(null)
const loading = ref(true)
const err = ref('')
const shareNote = ref('')
const imgFailed = ref(false)
const failedImages = ref<Record<number, boolean>>({})
/** 第五阶段：正文段落朗读高亮下标（-1 表示无朗读） */
const highlightIndex = ref(-1)
const player = ref<InstanceType<typeof AudioPlayerBar> | null>(null)

function onHighlight(i: number) { highlightIndex.value = i }
function onNoAudio() {
  shareNote.value = '语音尚未就绪，请稍后重试；图文阅读不受影响'
}
const audioReading = computed(() => article.value?.audioReading || null)
/** 展示形式：普通图文由卡片直达；动态图文通常由动态页「阅读全文」进入 */
const displayMode = computed(() => article.value?.displayMode || 'standard_article')

async function load() {
  loading.value = true
  err.value = ''
  shareNote.value = ''
  imgFailed.value = false
  failedImages.value = {}
  highlightIndex.value = -1
  try {
    const d = await api.article(String(route.params.id))
    article.value = d.data
    reportEvent('read', d.data.id)
  } catch (e) {
    err.value = `文章不存在或未发布：${String(e)}`
    article.value = null
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(() => route.params.id, load)
/** 离开文章页停止朗读、释放资源，不自动发声 */
onBeforeUnmount(() => player.value?.close())

const sectionTitle = computed(() => MOCK_SECTIONS.find((s) => s.key === article.value?.section)?.title)
const sourceUrl = computed(() => article.value?.sourceInfo?.url || '')

async function share() {
  const url = window.location.href
  const title = article.value?.title || 'Global Knowledge'
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch {
      // 用户取消或平台不支持，降级为复制链接
    }
  }
  if (article.value) reportEvent('share', article.value.id)
  try {
    await navigator.clipboard.writeText(url)
    shareNote.value = '链接已复制，可粘贴分享'
  } catch {
    shareNote.value = '请从地址栏复制当前链接分享'
  }
}

function onFavoriteToggle() {
  if (!article.value) return
  const nowSaved = toggle(article.value.id)
  reportEvent(nowSaved ? 'favorite' : 'unfavorite', article.value.id)
}
</script>

<template>
  <div class="pad read-page">
    <div class="read-top">
      <RouterLink to="/" class="more" style="font-size:12px;">← 返回首页</RouterLink>
      <span class="read-mode-tag">完整阅读</span>
    </div>
    <div v-if="loading" class="state-box">加载中…</div>
    <div v-else-if="err" class="state-box">{{ err }}</div>
    <article v-else-if="article" class="reading">
      <div class="kicker">{{ sectionTitle }} · 已发布</div>
      <h1>{{ article.title }}</h1>
      <div class="byline">
        <span>{{ (article.publishedAt || article.updatedAt || '').slice(0, 10) }}</span>
        <span>{{ article.readMinutes }} 分钟阅读</span>
      </div>
      <div class="rule"></div>

      <div v-if="article.cover && !imgFailed" class="cover">
        <img :src="article.cover" :alt="article.title" @error="imgFailed = true" />
      </div>
      <p class="lead">{{ article.summary }}</p>

      <!-- 第五阶段：听文章入口（标题/导读之后、正文之前） -->
      <AudioPlayerBar ref="player" :reading="audioReading" :blocks="article.bodyBlocks" @highlight="onHighlight" @no-audio="onNoAudio" />

      <!-- 结构化图文混排正文；信息图表为正文内容块 -->
      <div class="body-text" :class="{ 'with-player': highlightIndex >= 0 }">
        <template v-for="(block, i) in article.bodyBlocks" :key="i">
          <p v-if="block.type === 'paragraph'" class="blk-paragraph" :class="{ 'reading-active': highlightIndex === i }">{{ block.text }}</p>
          <h2 v-else-if="block.type === 'heading'" class="blk-heading" :class="{ 'reading-active': highlightIndex === i }">{{ block.text }}</h2>
          <figure v-else-if="block.type === 'image'" class="blk-figure">
            <img
              v-if="!failedImages[i]"
              :src="block.url"
              :alt="block.alt || ''"
              loading="lazy"
              @error="failedImages[i] = true"
            />
            <div v-else class="img-fallback" role="img" :aria-label="block.alt || '图片加载失败'">
              图片暂不可用，正文内容不受影响
            </div>
            <figcaption v-if="block.caption">{{ block.caption }}</figcaption>
          </figure>
          <div v-else-if="block.type === 'highlight'" class="blk-highlight">
            <div v-if="block.title" class="blk-hl-title">{{ block.title }}</div>
            <p>{{ block.text }}</p>
          </div>
          <blockquote v-else-if="block.type === 'quote'" class="blk-quote">
            <p>{{ block.text }}</p>
            <cite v-if="block.attribution">— {{ block.attribution }}</cite>
          </blockquote>
          <div v-else-if="block.type === 'data'" class="blk-data">
            <div v-if="block.title" class="blk-data-title">{{ block.title }}</div>
            <div v-for="(item, j) in block.items" :key="j" class="blk-data-row">
              <span>{{ item.label }}</span><strong>{{ item.value }}</strong>
            </div>
            <p v-if="block.note" class="blk-data-note">{{ block.note }}</p>
          </div>
          <div v-else-if="block.type === 'source'" class="blk-source">
            <a v-if="block.url" :href="block.url" target="_blank" rel="noopener noreferrer">{{ block.text }}</a>
            <span v-else>{{ block.text }}</span>
          </div>
          <!-- 信息图表：正文基础内容块，非独立媒介；渲染数据表并标注口径/单位/时间范围/来源 -->
          <figure v-else-if="block.type === 'chart'" class="blk-chart" :class="{ 'reading-active': highlightIndex === i }">
            <figcaption v-if="block.title" class="blk-chart-title">{{ block.title }}</figcaption>
            <div class="blk-chart-meta">
              <span v-if="block.unit">单位：{{ block.unit }}</span>
              <span v-if="block.timeRange">时间范围：{{ block.timeRange }}</span>
              <span v-if="block.caliber">口径：{{ block.caliber }}</span>
            </div>
            <img v-if="block.imageUrl" :src="block.imageUrl" :alt="block.altText || block.title || '信息图表'" class="blk-chart-img" />
            <table v-else class="blk-chart-table">
              <thead><tr><th>维度</th><th>数值</th></tr></thead>
              <tbody>
                <tr v-for="(row, ri) in block.data" :key="ri"><td>{{ row.label }}</td><td>{{ row.value }}</td></tr>
              </tbody>
            </table>
            <p class="blk-chart-source">数据来源：{{ block.sourceNote }}</p>
            <p v-if="block.note" class="blk-chart-note">{{ block.note }}</p>
          </figure>
        </template>
      </div>

      <div class="tags">
        <span v-for="t in article.tags" :key="t" class="tag">{{ t }}</span>
      </div>

      <!-- 信息来源、参考资料与事实核验说明 -->
      <div class="source-box">
        <div class="source-title">信息来源与参考资料</div>
        <div v-if="article.sources.length" class="ref-list">
          <div v-for="(s, i) in article.sources" :key="i" class="ref-item">
            <span class="ref-num">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <a v-if="s.url" :href="s.url" target="_blank" rel="noopener noreferrer">{{ s.label }}</a>
              <strong v-else>{{ s.label }}</strong>
              <div v-if="s.note" class="ref-note">{{ s.note }}</div>
            </div>
          </div>
        </div>
        <div class="source-meta">
          <div class="source-row"><span>来源名称</span><strong>{{ article.sourceInfo.name }}</strong></div>
          <div v-if="sourceUrl" class="source-row"><span>来源 URL</span><a :href="sourceUrl" target="_blank" rel="noopener noreferrer">{{ sourceUrl }}</a></div>
          <div class="source-row"><span>版权/授权备注</span><span>{{ article.sourceInfo.copyrightNote }}</span></div>
        </div>
        <div class="muted" style="margin-top:8px;">本条为显式标注的模拟内容，非真实资讯或授权转载。</div>
      </div>

      <div class="article-end">— 文章结束 —</div>
    </article>

    <!-- 底部固定操作区：仅「收藏」「分享」 -->
    <div v-if="article" class="read-actions">
      <button class="read-act" :class="{ saved: has(article.id) }" @click="onFavoriteToggle">
        {{ has(article.id) ? '★ 已收藏' : '☆ 收藏' }}
      </button>
      <button class="read-act" @click="share">↗ 分享</button>
    </div>
    <div v-if="note || shareNote" class="read-action-note">{{ note || shareNote }}</div>
  </div>
</template>
