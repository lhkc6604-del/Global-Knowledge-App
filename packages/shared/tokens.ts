/**
 * 暂定 B「艺术编辑风」探索版设计 token —— 非最终品牌视觉定稿。
 * 依据：Issue #2 产品负责人评论「暂定采用方案 B 作为设计探索基准，不是最终品牌视觉定稿」。
 * 纪律：所有颜色/字体/圆角均以 CSS 变量集中定义，允许后续持续调整，不得视为锁死规范。
 * 目标：杂志式层级、克制的编辑排版、清晰阅读宽度、移动端可读性与无障碍对比度。
 */

export const DESIGN_TOKENS = {
  color: {
    /** 象牙白纸面 */
    bg: '#faf7f0',
    surface: '#fffdf8',
    /** 墨黑主文字（对象牙白对比度 > 14:1） */
    text: '#1c1a17',
    textMuted: '#6b655c',
    border: '#e5ded1',
    /** 朱砂红强调色（配白字对比度 > 5:1） */
    primary: '#b23a2b',
    primarySoft: '#f6e7e2',
    accent: '#b23a2b',
  },
  radius: {
    sm: '3px',
    md: '6px',
    lg: '10px',
  },
  space: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
  },
  font: {
    /** 衬线刊头 / 大标题 */
    serif: 'Georgia, "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif',
    /** 正文无衬线，保证长文可读性 */
    family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    sizeBase: '14px',
    sizeTitle: '18px',
  },
  /** 正文阅读宽度（编辑风清晰阅读栏） */
  readingWidth: '38em',
} as const

/** 共享 CSS 变量，供 H5 / 后台引入；可在外部覆盖以迭代视觉而不改业务代码 */
export const TOKEN_CSS = `:root {
  --gka-bg: ${DESIGN_TOKENS.color.bg};
  --gka-surface: ${DESIGN_TOKENS.color.surface};
  --gka-text: ${DESIGN_TOKENS.color.text};
  --gka-text-muted: ${DESIGN_TOKENS.color.textMuted};
  --gka-border: ${DESIGN_TOKENS.color.border};
  --gka-primary: ${DESIGN_TOKENS.color.primary};
  --gka-primary-soft: ${DESIGN_TOKENS.color.primarySoft};
  --gka-accent: ${DESIGN_TOKENS.color.accent};
  --gka-radius-sm: ${DESIGN_TOKENS.radius.sm};
  --gka-radius-md: ${DESIGN_TOKENS.radius.md};
  --gka-radius-lg: ${DESIGN_TOKENS.radius.lg};
  --gka-font: ${DESIGN_TOKENS.font.family};
  --gka-font-serif: ${DESIGN_TOKENS.font.serif};
  --gka-reading-width: ${DESIGN_TOKENS.readingWidth};
}`
