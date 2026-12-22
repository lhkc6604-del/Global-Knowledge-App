import { reactive, computed } from 'vue'
import type { AuthUser, UserRole } from '@gka/shared'

/**
 * 登录态与角色权限方案（骨架阶段，模拟鉴权）：
 * - viewer: 只读
 * - editor: 内容管理
 * - admin: 内容 + 系统管理
 * 权限矩阵集中在此，接入真实鉴权后只替换 login/verify 实现。
 */
const PERMISSIONS: Record<UserRole, string[]> = {
  viewer: ['dashboard:view'],
  editor: ['dashboard:view', 'content:view', 'content:edit', 'content:submit'],
  admin: [
    'dashboard:view',
    'content:view',
    'content:edit',
    'content:submit',
    'content:review',
    'system:manage',
  ],
}

const state = reactive<{ user: AuthUser | null; token: string }>({ user: null, token: '' })

export const auth = {
  state,
  isLoggedIn: computed(() => state.user !== null),
  can: (perm: string) => (state.user ? PERMISSIONS[state.user.role].includes(perm) : false),
  setSession(user: AuthUser, token: string) {
    state.user = user
    state.token = token
    try { sessionStorage.setItem('gka_admin_session', JSON.stringify({ user, token })) } catch { /* ignore */ }
  },
  logout() {
    state.user = null
    state.token = ''
    try { sessionStorage.removeItem('gka_admin_session') } catch { /* ignore */ }
  },
  restore() {
    try {
      const raw = sessionStorage.getItem('gka_admin_session')
      if (raw) { const s = JSON.parse(raw); state.user = s.user; state.token = s.token }
    } catch { /* ignore */ }
  },
}

export const PERMISSION_MATRIX = PERMISSIONS
