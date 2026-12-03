import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/Auth/LoginViewold.vue'
import ForgotPasswordView from '@/views/Auth/ForgotPasswordViewold.vue'
import UsersView from '@/views/User/UsersView.vue'
import RoleList from '@/views/User/RoleList.vue'
import UserDashboard from '@/views/User/Dashboard.vue'
import Profile from '@/views/User/Profile.vue'
import Settings from '@/views/User/Settings.vue'
import DatabaseConnections from '@/views/User/DatabaseConnections.vue'
import GroupsView from '@/views/Acl/GroupsView.vue'
import ForbiddenPage from '@/views/ForbiddenPage.vue'
import DashboardLayout from '@/components/layouts/DashboardLayout.vue'
import { useAuthStore } from '@/stores/authold.js'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/login', name: 'login', component: LoginView, meta: { requiresGuest: true } },
    { path: '/forgot-password', name: 'forgot-password', component: ForgotPasswordView, meta: { requiresGuest: true } },
    { path: '/contractor/login', name: 'contractor.login', component: () => import('@/views/ContractWorkflow/ContractorOtpLogin.vue'), meta: { requiresGuest: true } },
    { path: '/contractor', name: 'contractor.portal', component: () => import('@/views/ContractWorkflow/ContractorPortal.vue'), meta: { requiresAuth: true } },
    {
      path: '/',
      component: DashboardLayout,
      meta: { requiresAuth: true },
      children: [
        { path: 'contract-workflow/employer-contracts', name: 'contractworkflow.employer-contracts', component: () => import('@/views/ContractWorkflow/EmployerContracts.vue'), meta: { title: 'قراردادهای کارفرمایی', permission: 'contractworkflow.sites.manage' } },
        { path: 'contracts/:id', name: 'contracts.detail', component: () => import('@/views/ContractWorkflow/ManagementContractDetail.vue'), meta: { title: 'جزئیات قرارداد', permission: 'users.read' } },
        { path: 'dashboard', name: 'Dashboard', component: UserDashboard, meta: { title: 'داشبورد' } },
        { path: 'users', name: 'users.index', component: UsersView, meta: { title: 'کاربران', permission: 'users.read' } },
        { path: 'roles', name: 'roles.index', component: RoleList, meta: { title: 'نقش‌ها', permission: 'roles.read' } },
        { path: 'groups', name: 'groups.index', component: GroupsView, meta: { title: 'گروه‌های کاربری', permission: 'groups.read' } },
        { path: 'contract-workflow/transport', name: 'contractworkflow.transport', component: () => import('@/views/ContractWorkflow/TransportQueue.vue'), meta: { title: 'بررسی ترانسپورت', permission: 'contractworkflow.transport.review' } },
        { path: 'contract-workflow/safety', name: 'contractworkflow.safety', component: () => import('@/views/ContractWorkflow/SafetyQueue.vue'), meta: { title: 'بررسی ایمنی', permission: 'contractworkflow.safety.review' } },
        { path: 'profile', name: 'profile', component: Profile, meta: { title: 'پروفایل من' } },
        ...['legal','finance','hr','ceo'].map(stage => ({ path: `contract-workflow/${stage}`, name: `contractworkflow.${stage}`, component: () => import('@/views/ContractWorkflow/DepartmentQueue.vue'), meta: { title: stage, stage, permission: stage === 'ceo' ? 'contractworkflow.ceo.sign' : `contractworkflow.${stage}.review` } })),
        { path: 'settings', name: 'settings', component: Settings, meta: { title: 'تنظیمات' } },
        //{ path: 'system-settings/database-connections', name: 'database-connections', component: DatabaseConnections, meta: { title: 'اتصالات دیتابیس', permission: 'system_settings.manage_database' } },
        { path: 'system-settings', name: 'system-settings', component: () => import('@/views/SystemSettings/SystemSettings.vue'), meta: { title: 'تنظیمات سامانه', permission: 'contractworkflow.sites.manage' } },
        { path: '403', name: 'forbidden', component: ForbiddenPage },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (auth.token && !auth.loaded) {
    try {
      if (typeof auth.initAuth === 'function') await auth.initAuth()
      else await auth.fetchMe()
    } catch {
      // The auth store handles expired sessions.
    }
  } else if (!auth.token && !auth.loaded) {
    auth.loaded = true
  }

  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)
  if (to.meta.requiresGuest && auth.token) return { name: localStorage.getItem('auth_scope') === 'contractor' ? 'contractor.portal' : 'Dashboard' }
  if (requiresAuth && !auth.token) return { name: 'login', query: { redirect: to.fullPath } }

  const permission = [...to.matched].reverse().find((record) => record.meta.permission)?.meta.permission
  if (permission && !(Array.isArray(permission) ? auth.canAny(permission) : auth.can(permission))) {
    return { name: 'forbidden' }
  }

  return true
})

export default router
