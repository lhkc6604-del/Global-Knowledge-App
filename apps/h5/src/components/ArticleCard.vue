<script setup lang="ts">
import { computed, ref } from 'vue'
import { MOCK_SECTIONS, type Article } from '@gka/shared'

/**
 * SPEC A：信息流固定内容卡片（静态预览）
 * - 封面/主视觉 + 标题 + 真实正文节选 + 板块标签
 * - 保持静态：不自动滚动文字、不自动切换、不播放音乐
 * - 第五阶段：按 displayMode 分流——普通图文直达 /article/:id，动态图文进 /dynamic/:id
 * - 不含作者头像/昵称/关注/粉丝/点赞/评论等社交元素
 */
const props = defineProps<{ article: Article; index?: number }>()
/** 展示形式分流：普通图文直达完整阅读页；动态图文进动态展示页 */
const target = computed(() => props.article.displayMode === 'standard_article'
  ? `/article/${props.article.id}`
  : `/dynamic/${props.article.id}`)
const modeLabel = computed(() => props.article.displayMode === 'standard_article' ? '图文' : '动态')

const sectionTitle = computed(() =>
  MOCK_SECTIONS.find((s) => s.key === props.article.section)?.title || '',
)
/** 真实正文节选：优先摘要，其次正文块第一段；按卡片空间截断 */
const excerpt = computed(() => {
  const fromBlocks = props.article.bodyBlocks.find((b) => b.type === 'paragraph')
  const text = props.article.summary || (fromBlocks && fromBlocks.type === 'paragraph' ? fromBlocks.text : '')
  return text.length > 78 ? `${text.slice(0, 78)}…` : text
})
const imgFailed = ref(false)
const showCoverImg = computed(() => Boolean(props.article.cover) && !imgFailed.value)
</script>

<template>
  <RouterLink :to="target" class="fixed-card">
    <div class="fixed-card-cover" :style="{ background: article.accent }">
      <img v-if="showCoverImg" :src="article.cover" :alt="article.title" @error="imgFailed = true" />
      <div v-else class="cover-art" aria-hidden="true">
        <span class="cover-num">{{ String(index ?? 0).padStart(2, '0') }}</span>
        <span class="cover-mark">G·K</span>
      </div>
      <span class="cover-tag">{{ sectionTitle }} · {{ modeLabel }}</span>
    </div>
    <div class="fixed-card-body">
      <h3 class="fixed-card-title">{{ article.title }}</h3>
      <p class="fixed-card-excerpt">{{ excerpt }}</p>
      <div class="fixed-card-foot">
        <span>{{ article.readMinutes }} 分钟阅读</span>
        <span class="enter-hint">点击阅读 →</span>
      </div>
    </div>
  </RouterLink>
</template>
