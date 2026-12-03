<template>
  <div class="up-page">
    <!-- ═════════ هدر ═════════ -->
    <header class="up-card up-header">
      <div>
        <h1 class="up-h1"><Users class="up-h1-ico" /> مدیریت کاربران</h1>
        <p class="up-muted">مدیریت و نظارت بر کاربران سیستم</p>
      </div>
      <div class="up-header-actions">
        <Button v-if="can('users.export')" label="خروجی Excel" icon="pi pi-file-excel" severity="secondary" outlined @click="exportToExcel" />
        <Button v-if="can('users.create')" label="کاربر جدید" icon="pi pi-plus" @click="openNew" />
      </div>
    </header>

    <!-- ═════════ جستجو و فیلتر ═════════ -->
    <section class="up-card up-filters">
      <div class="up-filters-grid">
        <div class="up-field">
          <label for="search">جستجو</label>
          <div class="up-search">
            <Search class="up-search-ico" />
            <InputText id="search" v-model="searchQuery" class="w-full"
                       placeholder="نام، موبایل، کد ملی یا کد پرسنلی" @input="onSearchInput" />
            <button v-if="searchQuery" type="button" class="up-search-clear" aria-label="پاک کردن جستجو" @click="clearSearch">
              <X class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div class="up-field">
          <label for="role-filter">نقش</label>
          <Select id="role-filter" v-model="roleFilter" :options="availableRoles" optionLabel="name" optionValue="name"
                  placeholder="همه نقش‌ها" class="w-full" showClear @change="onFilterChange">
            <template #option="{ option }">{{ roleLabel(option.name) }}</template>
            <template #value="{ value, placeholder }">{{ value ? roleLabel(value) : placeholder }}</template>
          </Select>
        </div>
      </div>

      <div v-if="hasActiveFilters" class="up-active">
        <span class="up-muted">فیلترهای فعال:</span>
        <button v-if="searchQuery" type="button" class="up-chip" @click="clearSearch">
          جستجو: {{ searchQuery }} <X class="w-3 h-3" />
        </button>
        <button v-if="roleFilter" type="button" class="up-chip" @click="roleFilter = null; onFilterChange()">
          نقش: {{ roleLabel(roleFilter) }} <X class="w-3 h-3" />
        </button>
        <Button label="پاک کردن همه" icon="pi pi-filter-slash" size="small" text @click="clearFilters" />
      </div>
    </section>

    <!-- ═════════ آمار ═════════ -->
    <section class="up-stats">
      <div class="up-card up-stat">
        <Users class="up-stat-ico" />
        <div><b>{{ users.length }}</b><span>نمایش در این صفحه</span></div>
      </div>
      <div class="up-card up-stat">
        <UserCheck class="up-stat-ico" />
        <div><b>{{ totalRecords }}</b><span>کل کاربران</span></div>
      </div>
      <div class="up-card up-stat">
        <Shield class="up-stat-ico" />
        <div><b>{{ adminUsersCount }}</b><span>مدیران سیستم (این صفحه)</span></div>
      </div>
      <div class="up-card up-stat">
        <UserPlus class="up-stat-ico" />
        <div><b>{{ newUsersThisMonth }}</b><span>جدید این ماه (این صفحه)</span></div>
      </div>
    </section>

    <!-- ═════════ جدول ═════════ -->
    <section class="up-card up-table-card">
      <DataTable
          v-if="can('users.read')"
          :value="users"
          lazy
          paginator
          :first="(currentPage - 1) * rows"
          responsiveLayout="scroll"
          :rows="rows"
          :totalRecords="totalRecords"
          :loading="loading"
          stripedRows
          class="users-table"
          @page="onPage"
      >
        <template #header>
          <div class="up-table-head">
            <span>لیست کاربران ({{ users.length }} از {{ totalRecords }} نفر)</span>
          </div>
        </template>

        <template #empty>
          <div class="up-empty">کاربری با این مشخصات پیدا نشد.</div>
        </template>

        <Column field="name" header="نام و نام خانوادگی" style="min-width: 220px">
          <template #body="{ data }">
            <div class="up-user">
              <div class="up-avatar">{{ getInitials(data.name) }}</div>
              <div class="min-w-0">
                <div class="up-user-name">{{ data.name || 'بدون نام' }}</div>
                <div class="up-user-sub">{{ data.email || data.unit_title || 'بدون اطلاعات تکمیلی' }}</div>
              </div>
            </div>
          </template>
        </Column>

        <Column field="mobile" header="موبایل" style="min-width: 140px">
          <template #body="{ data }">
            <span class="up-mono" dir="ltr">{{ data.mobile || '—' }}</span>
          </template>
        </Column>

        <Column field="national_code" header="کد ملی" style="min-width: 130px">
          <template #body="{ data }">
            <span class="up-mono" dir="ltr">{{ data.national_code || '—' }}</span>
          </template>
        </Column>

        <Column field="personnel_code" header="کد پرسنلی" style="min-width: 120px">
          <template #body="{ data }">
            <span class="up-mono" dir="ltr">{{ data.personnel_code || '—' }}</span>
          </template>
        </Column>

        <Column header="نوع کاربر" style="min-width: 110px">
          <template #body="{ data }">
            <Tag v-if="data.employee_type === 'contractor'" value="پیمانکار" severity="warn" />
            <Tag v-else value="پرسنل" severity="success" />
          </template>
        </Column>

        <Column header="وضعیت" style="min-width: 100px">
          <template #body="{ data }">
            <Tag :value="data.is_active ? 'فعال' : 'غیرفعال'" :severity="data.is_active ? 'success' : 'danger'" />
          </template>
        </Column>

        <Column header="عملیات" style="min-width: 140px" frozen alignFrozen="left">
          <template #body="{ data }">
            <div class="up-row-actions">
              <Button v-if="can('users.view')" icon="pi pi-eye" text rounded severity="secondary"
                      aria-label="مشاهده" title="مشاهده" @click="viewUser(data)" />
              <Button v-if="can('users.update')" icon="pi pi-pencil" text rounded
                      aria-label="ویرایش" title="ویرایش" @click="editUser(data)" />
              <Button v-if="can('users.delete')" icon="pi pi-trash" text rounded severity="danger"
                      aria-label="حذف" title="حذف" @click="confirmDelete(data)" />
            </div>
          </template>
        </Column>
      </DataTable>

      <div v-else class="up-denied">
        <Lock class="up-denied-ico" />
        <h3>دسترسی محدود</h3>
        <p>شما مجاز به مشاهده لیست کاربران نیستید.</p>
      </div>
    </section>

    <!-- ═════════ مودال افزودن / ویرایش ═════════ -->
    <Dialog
        v-model:visible="userDialog"
        :modal="true"
        :closable="true"
        :draggable="false"
        class="ud-dialog"
        :breakpoints="{ '992px': '90vw', '576px': '96vw' }"
        style="width: 640px"
    >
      <template #header>
        <div>
          <h2 class="ud-title">{{ isEdit ? 'ویرایش کاربر' : 'کاربر جدید' }}</h2>
          <p class="ud-sub">{{ isEdit ? 'اطلاعات و دسترسی‌های این کاربر را به‌روزرسانی کنید.' : 'حساب کاربری جدید برای هسته بسازید.' }}</p>
        </div>
      </template>

      <div class="ud-body">
        <div class="ud-seg" role="radiogroup" aria-label="نوع حساب کاربری">
          <button type="button" role="radio" :aria-checked="user.employee_type === 'personnel'"
                  :class="{ on: user.employee_type === 'personnel' }" :disabled="isEdit"
                  @click="setEmployeeType('personnel')">کارمند هسته</button>
          <button type="button" role="radio" :aria-checked="user.employee_type === 'contractor'"
                  :class="{ on: user.employee_type === 'contractor' }" :disabled="isEdit"
                  @click="setEmployeeType('contractor')">پیمانکار</button>
        </div>

        <div v-if="user.employee_type === 'contractor'" class="ud-note">
          <Smartphone class="ud-note-icon" />
          <span>پیمانکار با شماره موبایل ثبت‌شده و کد یک‌بارمصرف وارد پنل پیمانکاران می‌شود.</span>
        </div>

        <section class="ud-section">
          <h3 class="ud-section-title">اطلاعات هویتی</h3>
          <div class="ud-grid">
            <div class="ud-field ud-full">
              <label for="name">نام و نام خانوادگی <b>*</b></label>
              <div class="ud-input">
                <User class="ud-ico" />
                <InputText id="name" v-model.trim="user.name" placeholder="مثلاً علی رضایی" :class="{ 'p-invalid': errors.name }" />
              </div>
              <small v-if="errors.name" class="ud-err">{{ errors.name }}</small>
            </div>

            <div class="ud-field" :class="{ 'ud-full': user.employee_type === 'contractor' }">
              <label for="mobile">شماره موبایل <b>*</b></label>
              <div class="ud-input">
                <Phone class="ud-ico" />
                <InputText id="mobile" v-model.trim="user.mobile" dir="ltr" placeholder="09123456789"
                           :class="{ 'p-invalid': errors.mobile || frontErrors.mobile }" />
              </div>
              <small v-if="frontErrors.mobile" class="ud-err">{{ frontErrors.mobile }}</small>
              <small v-else-if="errors.mobile" class="ud-err">{{ errors.mobile }}</small>
            </div>

            <div v-if="user.employee_type !== 'contractor'" class="ud-field">
              <label for="national_code">کد ملی <b>*</b></label>
              <div class="ud-input">
                <CreditCard class="ud-ico" />
                <InputText id="national_code" v-model.trim="user.national_code" dir="ltr" placeholder="۱۰ رقم"
                           :class="{ 'p-invalid': errors.national_code }" />
              </div>
              <small v-if="errors.national_code" class="ud-err">{{ errors.national_code }}</small>
            </div>

            <div v-if="user.employee_type !== 'contractor'" class="ud-field">
              <label for="personnel_code">کد پرسنلی <b>*</b></label>
              <div class="ud-input">
                <Briefcase class="ud-ico" />
                <InputText id="personnel_code" v-model.trim="user.personnel_code" dir="ltr" placeholder="کد پرسنلی"
                           :class="{ 'p-invalid': errors.personnel_code }" />
              </div>
              <small v-if="errors.personnel_code" class="ud-err">{{ errors.personnel_code }}</small>
            </div>

            <div v-if="!isEdit && user.employee_type !== 'contractor'" class="ud-field">
              <label for="password">رمز عبور <b>*</b></label>
              <Password id="password" v-model="user.password" :toggleMask="true" :feedback="true"
                        placeholder="رمز عبور" inputClass="w-full" class="ud-password"
                        :class="{ 'p-invalid': errors.password }" />
              <small v-if="errors.password" class="ud-err">{{ errors.password }}</small>
            </div>
          </div>
        </section>

        <section v-if="user.employee_type !== 'contractor'" class="ud-section">
          <h3 class="ud-section-title">نقش‌ها <b>*</b></h3>
          <div class="ud-roles">
            <button v-for="role in availableRoles" :key="role.id" type="button" class="ud-role"
                    :class="{ on: user.roles.includes(role.name) }" :aria-pressed="user.roles.includes(role.name)"
                    @click="toggleRole(role.name)">
              <span class="ud-role-mark"><Check v-if="user.roles.includes(role.name)" /></span>
              <Shield v-if="role.name.toLowerCase().includes('admin')" class="ud-role-ico" />
              <User v-else class="ud-role-ico" />
              {{ roleLabel(role.name) }}
            </button>
          </div>
          <small v-if="errors.roles" class="ud-err">{{ errors.roles }}</small>
        </section>

        <section v-if="user.employee_type !== 'contractor'" class="ud-section">
          <h3 class="ud-section-title">امضای اسکن‌شده</h3>
          <SignatureUploader
              v-model="staffSignatureFile"
              :existing-url="user.has_staff_signature ? user.staff_signature_url : ''"
              @remove="onRemoveSignature"
          />
        </section>

        <section class="ud-section">
          <div class="ud-status" :class="{ off: !user.is_active }">
            <div>
              <div class="ud-status-title">{{ user.is_active ? 'حساب فعال است' : 'حساب غیرفعال است' }}</div>
              <div class="ud-status-desc">
                {{ user.is_active ? 'کاربر می‌تواند وارد سیستم شود.' : 'کاربر نمی‌تواند وارد سیستم شود.' }}
              </div>
            </div>
            <button type="button" role="switch" class="ud-switch" :class="{ on: user.is_active }"
                    :aria-checked="user.is_active" aria-label="وضعیت حساب" @click="user.is_active = !user.is_active"><i /></button>
          </div>
          <small v-if="user.employee_type === 'contractor'" class="ud-hint">
            پیمانکار فقط با حساب فعال و موبایل ثبت‌شده می‌تواند وارد شود.
          </small>
        </section>
      </div>

      <template #footer>
        <div class="ud-footer">
          <Button label="انصراف" severity="secondary" outlined @click="hideDialog" />
          <Button label="ذخیره" icon="pi pi-check" :loading="saving" @click="saveUser" />
        </div>
      </template>
    </Dialog>

    <!-- ═════════ مودال مشاهده ═════════ -->
    <Dialog
        v-model:visible="viewDialog"
        header="اطلاعات کاربر"
        :modal="true"
        :closable="true"
        :draggable="false"
        class="ud-dialog"
        :breakpoints="{ '992px': '90vw', '576px': '96vw' }"
        style="width: 560px"
    >
      <div v-if="selectedUser" class="ud-body">
        <div class="uv-profile">
          <div class="uv-avatar">{{ getInitials(selectedUser.name) }}</div>
          <div class="uv-id">
            <h3>{{ selectedUser.name }}</h3>
            <p><Mail class="ud-ico sm" /> {{ selectedUser.email || 'بدون ایمیل' }}</p>
          </div>
          <div class="uv-tags">
            <Tag v-if="selectedUser.employee_type === 'contractor'" value="پیمانکار" severity="warn" />
            <Tag v-else value="پرسنل" severity="success" />
            <Tag :value="selectedUser.is_active ? 'فعال' : 'غیرفعال'" :severity="selectedUser.is_active ? 'success' : 'danger'" />
          </div>
        </div>

        <dl class="uv-list">
          <div class="uv-row"><dt><Phone class="ud-ico sm" /> شماره موبایل</dt><dd dir="ltr">{{ selectedUser.mobile || '—' }}</dd></div>
          <div class="uv-row"><dt><CreditCard class="ud-ico sm" /> کد ملی</dt><dd dir="ltr">{{ selectedUser.national_code || '—' }}</dd></div>
          <div class="uv-row"><dt><Briefcase class="ud-ico sm" /> کد پرسنلی</dt><dd dir="ltr">{{ selectedUser.personnel_code || '—' }}</dd></div>
          <div class="uv-row"><dt><Calendar class="ud-ico sm" /> تاریخ ثبت</dt><dd>{{ formatDate(selectedUser.created_at) }}</dd></div>
        </dl>

        <section class="ud-section">
          <h3 class="ud-section-title">نقش‌ها</h3>
          <div class="uv-roles">
            <Tag v-for="roleName in getRoleNames(selectedUser)" :key="roleName" :value="roleLabel(roleName)"
                 :severity="getRoleSeverity(roleName)" />
            <span v-if="getRoleNames(selectedUser).length === 0" class="ud-hint">بدون نقش</span>
          </div>
        </section>

        <section v-if="selectedUser.employee_type !== 'contractor'" class="ud-section">
          <h3 class="ud-section-title">امضا</h3>
          <div v-if="selectedUser.staff_signature_url" class="ud-checker uv-sign">
            <img :src="selectedUser.staff_signature_url" alt="امضای کاربر" />
          </div>
          <span v-else class="ud-hint">امضایی ثبت نشده است.</span>
        </section>
      </div>
    </Dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useToast } from 'primevue/usetoast';
import { useConfirm } from 'primevue/useconfirm';
import {
  Users, UserCheck, UserPlus, User, Shield, Search, X, Phone, CreditCard, Briefcase,
  Lock, Mail, Calendar, Check, Smartphone,
} from 'lucide-vue-next';
import { useApiErrorHandler } from '@/composables/useApiErrorHandler';
import api from '@/api/axios.js';
import { useAuthStore } from '@/stores/authold.js';
import SignatureUploader from '@/components/SignatureUploader.vue';
import { formatJalaliDate } from '@/utils/dates.js';

const confirm = useConfirm();
const toast = useToast();
const { handleApiError } = useApiErrorHandler();
const authStore = useAuthStore();

/* ───────── state ───────── */
const users = ref([]);
const availableRoles = ref([]);
const loading = ref(false);
const saving = ref(false);
const rows = ref(10);
const totalRecords = ref(0);
const currentPage = ref(1);

const userDialog = ref(false);
const viewDialog = ref(false);
const isEdit = ref(false);
const user = ref({ roles: [] });
const selectedUser = ref(null);
const errors = ref({});
const frontErrors = ref({});

const staffSignatureFile = ref(null); // امضای جدید (PNG شفاف)
const signatureRemoved = ref(false);  // کاربر امضای فعلی را حذف کرده (با ذخیره اعمال می‌شود)

const searchQuery = ref('');
const roleFilter = ref(null);
let searchTimeout = null;

/* ───────── computed ───────── */
const hasActiveFilters = computed(() => Boolean(searchQuery.value || roleFilter.value));

// توجه: این دو آمار فقط روی کاربران همین صفحه محاسبه می‌شوند
const adminUsersCount = computed(() =>
    users.value.filter((u) => getRoleNames(u).some((r) => String(r).toLowerCase().includes('admin'))).length
);

const newUsersThisMonth = computed(() => {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return users.value.filter((u) => u.created_at && new Date(u.created_at) >= first).length;
});

/* ───────── helpers ───────── */
const can = (permission) => authStore.permissions?.includes(permission);

const roleLabels = {
  transport_expert: 'کارشناس ترانسپورت',
  transport_manager: 'مدیر ترانسپورت',
  safety_environment_expert: 'کارشناس ایمنی و محیط زیست',
  safety_environment_manager: 'مدیر ایمنی و محیط زیست',
  legal_contracts_expert: 'کارشناس حقوقی و قراردادها',
  legal_contracts_manager: 'مدیر حقوقی و قراردادها',
  finance_expert: 'کارشناس مالی',
  finance_manager: 'مدیر مالی',
  human_resources_expert: 'کارشناس منابع انسانی',
  human_resources_manager: 'مدیر منابع انسانی',
  ceo_signatory: 'مدیرعامل؛ امضاکننده نهایی',
};
const roleLabel = (name) => roleLabels[name] || name;

const getRoleNames = (u) => {
  if (!u?.roles || !Array.isArray(u.roles)) return [];
  return u.roles
      .map((r) => (typeof r === 'string' ? r : r?.name ?? r?.title ?? r?.label ?? null))
      .filter(Boolean);
};

const getRoleSeverity = (roleName) => {
  const role = String(roleName ?? '').toLowerCase();
  if (role.includes('admin')) return 'danger';
  if (role.includes('manager')) return 'warn';
  if (role.includes('user')) return 'info';
  return 'success';
};

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : parts[0][0];
};

const formatDate = (date) => formatJalaliDate(date);

/**
 * پاسخ API به شکل { personnel_code, user: {...}, unit: {...} } است؛
 * DataTable ساختار تخت لازم دارد.
 */
const normalizeUser = (item = {}) => {
  const nested = item.user ?? {};
  const roles = item.roles ?? nested.roles ?? nested.role ?? [];

  return {
    ...item,
    ...nested,
    id: nested.id ?? item.user_id ?? item.id,
    user_id: nested.id ?? item.user_id,
    name: nested.name ?? item.name ?? '',
    mobile: nested.mobile ?? item.mobile ?? '',
    national_code: nested.national_code ?? item.national_code ?? '',
    personnel_code: nested.personnel_code ?? item.personnel_code ?? '',
    email: nested.email ?? item.email ?? null,
    employee_type: nested.employee_type ?? item.employee_type ?? 'personnel',
    is_active: nested.is_active ?? item.is_active ?? false,
    created_at: nested.created_at ?? item.created_at ?? null,
    roles: Array.isArray(roles) ? roles : [],
    post_title: item.post_title ?? '',
    job_title: item.job_title ?? '',
    unit: item.unit ?? null,
    unit_title: item.unit?.title ?? '',
    _raw: item,
  };
};

/* ───────── load ───────── */
const loadRoles = async () => {
  try {
    const response = await api.get('acl/roles/all');
    availableRoles.value = response.data.data || response.data;
  } catch (error) {
    console.error('خطا در دریافت لیست نقش‌ها', error);
  }
};

const loadUsers = async (page = 1) => {
  loading.value = true;
  try {
    const params = { page, per_page: rows.value };
    if (searchQuery.value?.trim()) params.search = searchQuery.value.trim();
    if (roleFilter.value) params.role = roleFilter.value;

    const response = await api.get('/users', { params });
    users.value = (response.data.data ?? []).map(normalizeUser);
    totalRecords.value = response.data.total ?? response.data.meta?.total ?? 0;
    currentPage.value = response.data.current_page ?? response.data.meta?.current_page ?? page;
  } catch (error) {
    handleApiError(error);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadUsers();
  loadRoles();
});
onBeforeUnmount(() => clearTimeout(searchTimeout));

/* ───────── جستجو و فیلتر ───────── */
const onSearchInput = () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadUsers(1), 400);
};
const onFilterChange = () => loadUsers(1);
const onPage = (event) => loadUsers(event.page + 1);
const clearSearch = () => {
  searchQuery.value = '';
  loadUsers(1);
};
const clearFilters = () => {
  searchQuery.value = '';
  roleFilter.value = null;
  loadUsers(1);
};

/* ───────── مودال ───────── */
const resetFormState = () => {
  staffSignatureFile.value = null;
  signatureRemoved.value = false;
  errors.value = {};
  frontErrors.value = {};
};

const openNew = () => {
  if (!can('users.create')) {
    toast.add({ severity: 'warn', summary: 'اطلاع', detail: 'شما مجاز به این عمل نیستید', life: 3000 });
    return;
  }
  user.value = {
    name: '', mobile: '', national_code: '', personnel_code: '', password: '',
    roles: [], is_active: true, employee_type: 'personnel',
  };
  resetFormState();
  isEdit.value = false;
  userDialog.value = true;
};

const editUser = (data) => {
  if (!can('users.update')) {
    toast.add({ severity: 'warn', summary: 'اطلاع', detail: 'شما مجاز به این عمل نیستید', life: 3000 });
    return;
  }
  user.value = {
    ...data,
    roles: data.employee_type === 'contractor' ? [] : getRoleNames(data),
    employee_type: data.employee_type ?? 'personnel',
    is_active: Boolean(data.is_active ?? true),
  };
  resetFormState();
  isEdit.value = true;
  userDialog.value = true;
};

const viewUser = (data) => {
  selectedUser.value = data;
  viewDialog.value = true;
};

const hideDialog = () => {
  userDialog.value = false;
};

const setEmployeeType = (type) => {
  if (isEdit.value) return;
  user.value.employee_type = type;
  if (type === 'contractor') {
    user.value.national_code = '';
    user.value.personnel_code = '';
    user.value.password = '';
    user.value.roles = [];
    staffSignatureFile.value = null;
  }
};

const toggleRole = (roleName) => {
  const i = user.value.roles.indexOf(roleName);
  if (i > -1) user.value.roles.splice(i, 1);
  else user.value.roles.push(roleName);
};

const onRemoveSignature = () => {
  // حذف واقعی روی سرور هنگام «ذخیره» انجام می‌شود
  signatureRemoved.value = true;
  user.value.has_staff_signature = false;
};

/* ───────── اعتبارسنجی ───────── */
const validateFront = () => {
  errors.value = {};
  frontErrors.value = {};
  let ok = true;
  const isContractor = user.value.employee_type === 'contractor';

  if (!user.value.name) { errors.value.name = 'نام و نام خانوادگی الزامی است'; ok = false; }

  if (!user.value.mobile) {
    frontErrors.value.mobile = 'شماره موبایل الزامی است.'; ok = false;
  } else if (!/^09\d{9}$/.test(user.value.mobile)) {
    frontErrors.value.mobile = 'فرمت شماره موبایل نامعتبر است (مثال: 09123456789).'; ok = false;
  }

  if (!isContractor) {
    if (!user.value.national_code) { errors.value.national_code = 'کد ملی الزامی است'; ok = false; }
    else if (!/^\d{10}$/.test(user.value.national_code)) { errors.value.national_code = 'کد ملی باید ۱۰ رقم باشد'; ok = false; }

    if (!user.value.personnel_code) { errors.value.personnel_code = 'کد پرسنلی الزامی است'; ok = false; }
    if (!isEdit.value && !user.value.password) { errors.value.password = 'رمز عبور الزامی است'; ok = false; }
    if (user.value.roles.length === 0) { errors.value.roles = 'حداقل یک نقش باید انتخاب شود'; ok = false; }
  }
  return ok;
};

/* ───────── ذخیره / حذف ───────── */
const saveUser = async () => {
  if (!validateFront()) return;

  saving.value = true;
  try {
    let savedUserId = user.value.id;

    if (isEdit.value) {
      await api.put(`/users/${savedUserId}`, user.value);
      toast.add({ severity: 'success', summary: 'موفق', detail: 'کاربر با موفقیت ویرایش شد', life: 3000 });
    } else {
      const response = await api.post('/users', user.value);
      savedUserId = response.data.user.id;
      user.value.id = savedUserId;
      isEdit.value = true; // اگر آپلود امضا خطا بدهد، ذخیره‌ی بعدی ویرایش خواهد بود
      toast.add({ severity: 'success', summary: 'موفق', detail: 'کاربر جدید با موفقیت اضافه شد', life: 3000 });
    }

    if (staffSignatureFile.value) {
      const payload = new FormData();
      payload.append('signature', staffSignatureFile.value);
      await api.post(`/users/${savedUserId}/signature`, payload);
      user.value.has_staff_signature = true;
      staffSignatureFile.value = null;
    } else if (signatureRemoved.value) {
      await api.delete(`/users/${savedUserId}/signature`);
      signatureRemoved.value = false;
    }

    userDialog.value = false;
    await loadUsers(currentPage.value);
  } catch (error) {
    handleApiError(error, { setErrors: (e) => { errors.value = e; } });
  } finally {
    saving.value = false;
  }
};

const confirmDelete = (data) => {
  confirm.require({
    message: `آیا از حذف کاربر «${data.name}» اطمینان دارید؟`,
    header: 'تأیید حذف',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'بله، حذف کن',
    rejectLabel: 'خیر',
    acceptClass: 'p-button-danger',
    accept: async () => {
      try {
        await api.delete(`/users/${data.id}`);
        toast.add({ severity: 'success', summary: 'موفق', detail: 'کاربر حذف شد', life: 3000 });
        // اگر آخرین کاربر صفحه حذف شد، یک صفحه به عقب برگرد
        const page = users.value.length === 1 && currentPage.value > 1 ? currentPage.value - 1 : currentPage.value;
        await loadUsers(page);
      } catch (error) {
        handleApiError(error);
      }
    },
  });
};

const exportToExcel = () => {
  toast.add({ severity: 'info', summary: 'اطلاع', detail: 'این قابلیت به زودی اضافه می‌شود', life: 3000 });
};
</script>

<!-- ═════════ استایل صفحه (scoped) ═════════ -->
<style scoped>
.up-page { --up-accent: #1f5f5b; --up-ink: #1d2430; --up-mute: #6b7585; --up-line: #dfe3e8; min-height: 100vh; padding: 20px; background: #f6f7f9; color: var(--up-ink); display: flex; flex-direction: column; gap: 16px; }
.up-card { background: #fff; border: 1px solid var(--up-line); border-radius: 14px; }
.up-muted { margin: 0; font-size: .84rem; color: var(--up-mute); }

.up-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 22px; }
.up-h1 { margin: 0 0 4px; display: flex; align-items: center; gap: 10px; font-size: 1.4rem; font-weight: 700; }
.up-h1-ico { width: 26px; height: 26px; color: var(--up-accent); }
.up-header-actions { display: flex; gap: 10px; }

.up-filters { padding: 18px 22px; }
.up-filters-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 14px; }
.up-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.up-field label { font-size: .84rem; font-weight: 600; }
.up-search { position: relative; }
.up-search :deep(.p-inputtext) { width: 100%; padding-inline: 38px; }
.up-search-ico { position: absolute; inset-inline-start: 12px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; color: var(--up-mute); pointer-events: none; }
.up-search-clear { position: absolute; inset-inline-end: 10px; top: 50%; transform: translateY(-50%); display: grid; place-items: center; width: 24px; height: 24px; color: var(--up-mute); background: transparent; border: 0; border-radius: 6px; cursor: pointer; }
.up-search-clear:hover { background: #f0f2f5; }
.up-active { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--up-line); }
.up-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; font: inherit; font-size: .8rem; color: #17433f; background: #eef5f4; border: 0; border-radius: 99px; cursor: pointer; }

.up-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.up-stat { display: flex; align-items: center; gap: 14px; padding: 16px 18px; }
.up-stat-ico { width: 22px; height: 22px; color: var(--up-accent); flex: none; }
.up-stat b { display: block; font-size: 1.4rem; line-height: 1.2; font-variant-numeric: tabular-nums; }
.up-stat span { font-size: .78rem; color: var(--up-mute); }

.up-table-card { overflow: hidden; }
.up-table-head { font-weight: 700; }
.up-user { display: flex; align-items: center; gap: 12px; }
.up-avatar { flex: none; width: 38px; height: 38px; display: grid; place-items: center; font-size: .85rem; font-weight: 700; color: #fff; background: var(--up-accent); border-radius: 50%; }
.up-user-name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.up-user-sub { margin-top: 2px; font-size: .76rem; color: var(--up-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.up-mono { display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .86rem; }
.up-row-actions { display: flex; gap: 2px; }
.up-empty { padding: 32px; text-align: center; color: var(--up-mute); }
.up-denied { padding: 48px 16px; text-align: center; color: var(--up-mute); }
.up-denied-ico { width: 56px; height: 56px; margin: 0 auto 12px; color: #c3cad4; }
.up-denied h3 { margin: 0 0 6px; color: var(--up-ink); }
.up-denied p { margin: 0; }

:deep(.users-table .p-datatable-header) { background: #fff; border-bottom: 1px solid var(--up-line); padding: 14px 18px; }
:deep(.users-table .p-datatable-thead > tr > th) { background: #f6f7f9; font-size: .78rem; font-weight: 600; color: #3b4452; white-space: nowrap; padding: .85rem; }
:deep(.users-table .p-datatable-tbody > tr > td) { padding: .8rem .85rem; vertical-align: middle; }
:deep(.users-table .p-paginator) { border-top: 1px solid var(--up-line); padding: .7rem 1rem; }

@media (max-width: 900px) {
  .up-stats { grid-template-columns: repeat(2, 1fr); }
  .up-filters-grid { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
  .up-page { padding: 12px; }
  .up-stats { grid-template-columns: 1fr; }
}
</style>

<!-- ═════════ استایل مودال‌ها (غیر scoped؛ چون Dialog به body منتقل می‌شود) ═════════ -->
<style>
.ud-dialog {
  --ud-accent: #1f5f5b;
  --ud-ink: #1d2430;
  --ud-mute: #6b7585;
  --ud-line: #dfe3e8;
  --ud-soft: #f4f6f8;
  border-radius: 14px;
  overflow: hidden;
}
.ud-dialog .p-dialog-header { padding: 20px 24px 6px; border-bottom: 0; }
.ud-dialog .p-dialog-content { padding: 8px 24px 20px; color: var(--ud-ink); }
.ud-dialog .p-dialog-footer { padding: 14px 24px; border-top: 1px solid var(--ud-line); background: var(--ud-soft); }

.ud-title { margin: 0; font-size: 1.15rem; font-weight: 700; }
.ud-sub { margin: 4px 0 0; font-size: .84rem; color: var(--ud-mute); }

.ud-body { display: flex; flex-direction: column; gap: 20px; }
.ud-section { display: flex; flex-direction: column; gap: 10px; }
.ud-section-title { margin: 0; font-size: .9rem; font-weight: 700; }
.ud-section-title b, .ud-field label b { color: #b3261e; font-weight: 700; }

.ud-seg { display: grid; grid-template-columns: 1fr 1fr; padding: 4px; gap: 4px; background: var(--ud-soft); border-radius: 10px; }
.ud-seg button { padding: 9px; font: inherit; font-size: .88rem; font-weight: 600; color: var(--ud-mute); background: transparent; border: 0; border-radius: 7px; cursor: pointer; transition: background .15s, color .15s; }
.ud-seg button.on { background: #fff; color: var(--ud-accent); box-shadow: 0 1px 3px rgba(20, 30, 45, .12); }
.ud-seg button:disabled { cursor: not-allowed; opacity: .75; }
.ud-seg button:focus-visible { outline: 2px solid var(--ud-accent); outline-offset: 2px; }

.ud-note { display: flex; align-items: center; gap: 10px; padding: 10px 12px; font-size: .84rem; line-height: 1.8; background: #eef5f4; border-radius: 10px; color: #17433f; }
.ud-note-icon { flex: none; width: 18px; height: 18px; }

.ud-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.ud-full { grid-column: 1 / -1; }
.ud-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ud-field label { font-size: .84rem; font-weight: 600; }
.ud-input { position: relative; }
.ud-input .p-inputtext { width: 100%; padding-inline-start: 38px; }
.ud-ico { width: 16px; height: 16px; color: var(--ud-mute); vertical-align: -3px; }
.ud-input .ud-ico { position: absolute; inset-inline-start: 12px; top: 50%; transform: translateY(-50%); pointer-events: none; }
.ud-ico.sm { width: 14px; height: 14px; }
.ud-password, .ud-password .p-inputtext { width: 100%; }
.ud-err { color: #b3261e; font-size: .78rem; }
.ud-hint { font-size: .8rem; color: var(--ud-mute); }

.ud-roles { display: flex; flex-wrap: wrap; gap: 8px; }
.ud-role { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px 7px 14px; font: inherit; font-size: .86rem; color: var(--ud-ink); background: #fff; border: 1px solid var(--ud-line); border-radius: 99px; cursor: pointer; transition: border-color .15s, background .15s; }
.ud-role:hover { border-color: #b8c1cc; }
.ud-role.on { background: #eef5f4; border-color: var(--ud-accent); color: #17433f; font-weight: 600; }
.ud-role:focus-visible { outline: 2px solid var(--ud-accent); outline-offset: 2px; }
.ud-role-mark { display: grid; place-items: center; width: 16px; height: 16px; border: 1.5px solid #b8c1cc; border-radius: 50%; }
.ud-role.on .ud-role-mark { background: var(--ud-accent); border-color: var(--ud-accent); color: #fff; }
.ud-role-mark svg { width: 10px; height: 10px; stroke-width: 3; }
.ud-role-ico { width: 15px; height: 15px; color: var(--ud-mute); }

.ud-status { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border: 1px solid var(--ud-line); border-radius: 10px; }
.ud-status.off { background: var(--ud-soft); }
.ud-status-title { font-size: .9rem; font-weight: 600; }
.ud-status-desc { margin-top: 2px; font-size: .78rem; color: var(--ud-mute); }
.ud-switch { flex: none; width: 42px; height: 24px; padding: 2px; border: 0; border-radius: 99px; background: #c3cad4; cursor: pointer; transition: background .15s; }
.ud-switch i { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .15s; }
.ud-switch.on { background: var(--ud-accent); }
.ud-switch.on i { transform: translateX(-18px); }
.ud-switch:focus-visible { outline: 2px solid var(--ud-accent); outline-offset: 2px; }

.ud-footer { display: flex; flex-direction: row-reverse; justify-content: flex-start; gap: 8px; }

.uv-profile { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 4px 14px; }
.uv-avatar { grid-row: span 2; width: 52px; height: 52px; display: grid; place-items: center; font-weight: 700; font-size: 1.05rem; color: #fff; background: var(--ud-accent); border-radius: 14px; }
.uv-id h3 { margin: 0; font-size: 1.05rem; }
.uv-id p { margin: 2px 0 0; display: flex; align-items: center; gap: 6px; font-size: .82rem; color: var(--ud-mute); }
.uv-tags { display: flex; gap: 6px; }
.uv-list { margin: 0; border: 1px solid var(--ud-line); border-radius: 10px; }
.uv-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 14px; }
.uv-row + .uv-row { border-top: 1px solid var(--ud-line); }
.uv-row dt { display: flex; align-items: center; gap: 8px; font-size: .84rem; color: var(--ud-mute); }
.uv-row dd { margin: 0; font-size: .9rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.uv-roles { display: flex; flex-wrap: wrap; gap: 6px; }

.ud-checker { background-color: #fff; background-image: linear-gradient(45deg, #e9ecf0 25%, transparent 25%, transparent 75%, #e9ecf0 75%), linear-gradient(45deg, #e9ecf0 25%, transparent 25%, transparent 75%, #e9ecf0 75%); background-size: 14px 14px; background-position: 0 0, 7px 7px; border: 1px solid var(--ud-line); border-radius: 10px; }
.uv-sign { display: grid; place-items: center; height: 110px; padding: 8px; }
.uv-sign img { max-width: 100%; max-height: 100%; }

@media (max-width: 576px) {
  .ud-grid { grid-template-columns: 1fr; }
  .uv-tags { grid-column: 1 / -1; }
}
</style>
