<template>
  <main class="management-page" dir="rtl">
    <header class="page-heading">
      <div>
        <span class="eyebrow">مدیریت سامانه</span>
        <h1>مدیریت قراردادها</h1>
        <p>فهرست پرونده‌های ثبت‌شده و دسترسی به جزئیات هر قرارداد</p>
      </div>
      <Button label="به‌روزرسانی" icon="pi pi-refresh" outlined :loading="loading" @click="loadContracts" />
    </header>

    <section class="summary-grid" aria-label="خلاصه قراردادها">
      <article class="summary-card"><span class="summary-icon all"><i class="pi pi-folder-open" /></span><div><strong>{{ contracts.length }}</strong><span>همه پرونده‌ها</span></div></article>
      <article class="summary-card"><span class="summary-icon pending"><i class="pi pi-clock" /></span><div><strong>{{ pendingCount }}</strong><span>در حال بررسی</span></div></article>
      <article class="summary-card"><span class="summary-icon signed"><i class="pi pi-check-circle" /></span><div><strong>{{ signedCount }}</strong><span>قرارداد نهایی‌شده</span></div></article>
    </section>

    <section class="table-card">
      <div class="table-heading">
        <div><h2>همه قراردادها</h2><span>{{ contracts.length }} پرونده</span></div>
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText v-model="filters.global.value" placeholder="جست‌وجو در قراردادها" aria-label="جست‌وجو در قراردادها" />
        </IconField>
      </div>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
      <DataTable v-model:filters="filters" :value="contracts" :loading="loading" paginator :rows="10"
                 :rowsPerPageOptions="[10, 25, 50]" stripedRows responsiveLayout="scroll"
                 :globalFilterFields="['owner_name', 'owner_mobile', 'vehicle_plate', 'vehicle_make', 'vehicle_model', 'status_label']"
                 tableStyle="min-width: 58rem" emptyMessage="قراردادی برای نمایش وجود ندارد.">
        <Column field="id" header="شماره پرونده" sortable />
        <Column field="owner_name" header="نام مالک" sortable>
          <template #body="{ data }">{{ data.owner_name || data.contractor?.name || '—' }}</template>
        </Column>
        <Column field="owner_mobile" header="شماره تماس" />
        <Column header="خودرو">
          <template #body="{ data }">{{ [data.vehicle_make, data.vehicle_model].filter(Boolean).join(' ') || data.vehicle_type || '—' }}</template>
        </Column>
        <Column field="vehicle_plate" header="شماره پلاک" />
        <Column field="status_label" header="وضعیت" sortable>
          <template #body="{ data }"><Tag :value="data.status_label" :severity="statusSeverity(data.status)" /></template>
        </Column>
        <Column field="site.project_name" header="پروژه">
          <template #body="{ data }">{{ data.site?.project_name || data.site?.name || '—' }}</template>
        </Column>
        <Column header="عملیات" frozen alignFrozen="left">
          <template #body="{ data }">
            <Button label="مشاهده قرارداد" icon="pi pi-eye" size="small" @click="openContract(data)" />
          </template>
        </Column>
      </DataTable>
    </section>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { contractWorkflow } from '@/services/contractWorkflow.js'

const router = useRouter()
const contracts = ref([])
const loading = ref(false)
const error = ref('')
const filters = reactive({ global: { value: null, matchMode: 'contains' } })

const pendingCount = computed(() => contracts.value.filter(item => !['contract_signed', 'rejected'].includes(item.status)).length)
const signedCount = computed(() => contracts.value.filter(item => item.status === 'contract_signed').length)


function statusSeverity(status) {
  if (status === 'contract_signed') return 'success'
  if (status === 'rejected') return 'danger'
  if (String(status).includes('return')) return 'warn'
  return 'info'
}

function openContract(item) {
  router.push({ name: 'contracts.detail', params: { id: item.id } })
}

async function loadContracts() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await contractWorkflow.managementApplications()
    contracts.value = data.data || []
  } catch (err) {
    error.value = err.response?.status === 403
      ? 'برای مشاهده همه قراردادها دسترسی مدیریت سامانه لازم است.'
      : 'دریافت فهرست قراردادها انجام نشد.'
  } finally {
    loading.value = false
  }
}

onMounted(loadContracts)
</script>

<style scoped>
.management-page { display: grid; gap: 1.25rem; padding: .25rem; color: #172033; }
.page-heading { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.5rem; border: 1px solid #e5eaf2; border-radius: 18px; background: linear-gradient(120deg, #fff, #f4f8ff); }
.eyebrow { color: #2563eb; font-size: .82rem; font-weight: 700; }
.page-heading h1 { margin: .35rem 0; font-size: 1.65rem; }
.page-heading p { margin: 0; color: #64748b; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.summary-card { display: flex; align-items: center; gap: .9rem; padding: 1.1rem; background: #fff; border: 1px solid #e5eaf2; border-radius: 16px; }
.summary-icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 13px; font-size: 1.15rem; }
.summary-icon.all { color: #2563eb; background: #eff6ff; }.summary-icon.pending { color: #b45309; background: #fffbeb; }.summary-icon.signed { color: #15803d; background: #f0fdf4; }
.summary-card div { display: grid; gap: .2rem; }.summary-card strong { font-size: 1.35rem; }.summary-card span:not(.summary-icon) { color: #64748b; font-size: .86rem; }
.table-card { min-width: 0; padding: 1.25rem; background: #fff; border: 1px solid #e5eaf2; border-radius: 18px; box-shadow: 0 8px 24px #0f172a08; }
.table-heading { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 1rem; }
.table-heading > div { display: flex; align-items: center; gap: .75rem; }.table-heading h2 { margin: 0; font-size: 1.1rem; }.table-heading > div span { color: #64748b; font-size: .82rem; }
:deep(.p-datatable) { font-size: .9rem; }:deep(.p-datatable-thead > tr > th) { white-space: nowrap; }
@media (max-width: 700px) { .page-heading, .table-heading { align-items: stretch; flex-direction: column; }.summary-grid { grid-template-columns: 1fr; } }
</style>
