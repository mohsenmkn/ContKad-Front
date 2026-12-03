<template>
  <main class="employer-page" dir="rtl">
    <header class="page-head">
      <div><span>مدیریت سامانه</span><h1>قراردادهای کارفرمایی</h1><p>ثبت موضوع قرارداد، بازهٔ زمانی، پروژه و ظرفیت خودروهای درخواستی</p></div>
      <Button label="به‌روزرسانی" icon="pi pi-refresh" outlined :loading="loading" @click="loadContracts" />
    </header>

    <section class="form-card">
      <h2>ثبت قرارداد کارفرمایی</h2>
      <form class="contract-form" @submit.prevent="saveContract">
        <label>موضوع قرارداد<input v-model.trim="form.subject" required maxlength="255" /></label>
        <label>شماره قرارداد<input v-model.trim="form.contract_number" required maxlength="100" /></label>
        <label>نام پروژه<input v-model.trim="form.project_name" required maxlength="160" /></label>
        <label>تاریخ شروع<input v-model="form.start_date" type="date" required /></label>
        <label>تاریخ پایان<input v-model="form.end_date" type="date" required :min="form.start_date || undefined" /></label>

        <div class="vehicle-requests">
          <div class="vehicle-heading"><strong>تعداد خودروهای درخواستی</strong><Button type="button" label="افزودن نوع خودرو" icon="pi pi-plus" text size="small" @click="addVehicle" /></div>
          <div v-for="(vehicle, index) in form.vehicle_requests" :key="index" class="vehicle-line">
            <label>نوع خودرو<select v-model="vehicle.vehicle_type" required><option disabled value="">انتخاب کنید</option><option v-for="option in availableTypes(index)" :key="option.value" :value="option.value">{{ option.label }}</option></select></label>
            <label>تعداد<input v-model.number="vehicle.quantity" type="number" min="1" max="10000" required /></label>
            <Button v-if="form.vehicle_requests.length > 1" type="button" icon="pi pi-trash" text severity="danger" aria-label="حذف نوع خودرو" @click="removeVehicle(index)" />
          </div>
        </div>

        <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
        <Message v-if="success" severity="success" :closable="false">قرارداد کارفرمایی ثبت شد.</Message>
        <Button type="submit" label="ثبت قرارداد" icon="pi pi-save" :loading="saving" />
      </form>
    </section>

    <section class="table-card">
      <div class="table-head"><h2>قراردادهای ثبت‌شده</h2><span>{{ contracts.length }} قرارداد</span></div>
      <DataTable :value="contracts" :loading="loading" paginator :rows="10" :rowsPerPageOptions="[10, 25, 50]" stripedRows responsiveLayout="scroll" emptyMessage="قراردادی ثبت نشده است.">
        <Column field="contract_number" header="شماره قرارداد" sortable />
        <Column field="subject" header="موضوع" />
        <Column field="project_name" header="پروژه" sortable />
        <Column field="start_date" header="تاریخ شروع" />
        <Column field="end_date" header="تاریخ پایان" />
        <Column header="خودروهای درخواستی"><template #body="{ data }">{{ vehicleSummary(data.vehicle_requests) }}</template></Column>
        <Column header="تخصیص‌یافته"><template #body="{ data }">{{ vehicleSummary(data.allocated_vehicle_counts, true) }}</template></Column>
      </DataTable>
    </section>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { contractWorkflow } from '@/services/contractWorkflow.js'

const vehicleTypes = {
  sedan: 'سواری', van: 'ون', truck: 'کامیون', bus: 'اتوبوس', minibus: 'مینی‌بوس', pickup: 'وانت', other: 'سایر',
}
const contracts = ref([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref(false)
const form = reactive({ subject: '', contract_number: '', project_name: '', start_date: '', end_date: '', vehicle_requests: [{ vehicle_type: '', quantity: 1 }] })

function availableTypes(index) {
  const used = new Set(form.vehicle_requests.filter((_, row) => row !== index).map(row => row.vehicle_type).filter(Boolean))
  return Object.entries(vehicleTypes).filter(([value]) => !used.has(value)).map(([value, label]) => ({ value, label }))
}

function addVehicle() {
  if (form.vehicle_requests.length < Object.keys(vehicleTypes).length) form.vehicle_requests.push({ vehicle_type: '', quantity: 1 })
}

function removeVehicle(index) { form.vehicle_requests.splice(index, 1) }

function vehicleSummary(value, allocated = false) {
  if (!value) return '—'
  const rows = Array.isArray(value) ? value.map(item => [item.vehicle_type, item.quantity]) : Object.entries(value)
  return rows.filter(([, quantity]) => Number(quantity) > 0).map(([type, quantity]) => `${vehicleTypes[type] || type}: ${quantity}`).join('، ') || (allocated ? '۰' : '—')
}

async function loadContracts() {
  loading.value = true
  try {
    const { data } = await contractWorkflow.employerContracts()
    contracts.value = data.data || []
  } catch (err) {
    error.value = err.response?.data?.message || 'دریافت قراردادهای کارفرمایی انجام نشد.'
  } finally { loading.value = false }
}

async function saveContract() {
  error.value = ''
  success.value = false
  if (!form.vehicle_requests.length || form.vehicle_requests.some(item => !item.vehicle_type || Number(item.quantity) < 1)) {
    error.value = 'نوع و تعداد دست‌کم یک خودرو را وارد کنید.'
    return
  }
  saving.value = true
  try {
    await contractWorkflow.createEmployerContract(form)
    Object.assign(form, { subject: '', contract_number: '', project_name: '', start_date: '', end_date: '', vehicle_requests: [{ vehicle_type: '', quantity: 1 }] })
    success.value = true
    await loadContracts()
  } catch (err) {
    error.value = Object.values(err.response?.data?.errors || {})[0]?.[0] || err.response?.data?.message || 'ثبت قرارداد انجام نشد.'
  } finally { saving.value = false }
}

onMounted(loadContracts)
</script>

<style scoped>
.employer-page { display: grid; gap: 1.2rem; padding: .25rem; color: #172033; }
.page-head, .table-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.page-head { padding: 1.3rem 1.5rem; border: 1px solid #e2e8f0; border-radius: 16px; background: linear-gradient(120deg, #fff, #f3f7ff); }
.page-head span { color: #2563eb; font-size: .85rem; font-weight: 700; }.page-head h1 { margin: .35rem 0; font-size: 1.5rem; }.page-head p { margin: 0; color: #64748b; }
.form-card, .table-card { padding: 1.25rem; border: 1px solid #e5eaf2; border-radius: 16px; background: white; }.form-card h2, .table-head h2 { margin: 0 0 1rem; font-size: 1.05rem; }.table-head h2 { margin: 0; }.table-head span { color: #64748b; font-size: .85rem; }
.contract-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; align-items: end; }.contract-form > label, .vehicle-line label { display: grid; gap: .4rem; color: #475569; font-size: .85rem; }
input, select { width: 100%; min-height: 42px; padding: .55rem .7rem; border: 1px solid #cbd5e1; border-radius: 9px; color: #172033; background: #fff; font: inherit; }
.vehicle-requests { grid-column: 1 / -1; padding: 1rem; border-radius: 12px; background: #f8fafc; }.vehicle-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .75rem; }.vehicle-line { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(130px, .5fr) auto; gap: .75rem; align-items: end; margin-top: .6rem; }
.contract-form > :deep(.p-message) { grid-column: 1 / -1; margin: 0; }.contract-form > :deep(.p-button) { justify-self: start; }
@media (max-width: 800px) { .contract-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 540px) { .contract-form { grid-template-columns: 1fr; }.vehicle-line { grid-template-columns: 1fr 1fr auto; }.page-head { align-items: stretch; flex-direction: column; } }
</style>
