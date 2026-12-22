/**
 * 中性占位设计 token —— 仅用于工程骨架可运行验证。
 * 重要：正式品牌视觉方向（A 国际先锋风 / B 艺术编辑风 / C 年轻创意风）尚未由产品负责人拍板，
 * 本文件不得被视为最终视觉规范；定稿后整体替换。
 * 参考探索稿：docs/02-三套首页视觉方案.html
 */
export const DESIGN_TOKENS = {
  color: {
    bg: '#f7f8fa',
    surface: '#ffffff',
    text: '#1f2430',
    textMuted: '#6b7280',
    border: '#e5e7eb',
    primary: '#3b5bdb',
    primarySoft: '#edf2ff',
  },
  radius: {
    sm: '8px',
    md: '12px',
    lg: '16px',
  },
  space: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
  },
  font: {
    family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    sizeBase: '14px',
    sizeTitle: '18px',
  },
} as const

/** 占位 CSS 变量，供 H5 / 后台共享样式层引入 */
export const TOKEN_CSS = `:root {
  --gka-bg: ${DESIGN_TOKENS.color.bg};
  --gka-surface: ${DESIGN_TOKENS.color.surface};
  --gka-text: ${DESIGN_TOKENS.color.text};
  --gka-text-muted: ${DESIGN_TOKENS.color.textMuted};
  --gka-border: ${DESIGN_TOKENS.color.border};
  --gka-primary: ${DESIGN_TOKENS.color.primary};
  --gka-primary-soft: ${DESIGN_TOKENS.color.primarySoft};
  --gka-radius-sm: ${DESIGN_TOKENS.radius.sm};
  --gka-radius-md: ${DESIGN_TOKENS.radius.md};
  --gka-radius-lg: ${DESIGN_TOKENS.radius.lg};
  --gka-font: ${DESIGN_TOKENS.font.family};
}`
