<template>
  <div class="system-settings">
    <header class="page-heading">
      <div>
        <h1>تنظیمات سامانه</h1>
        <p>مدیریت اطلاعاتی که در سربرگ قراردادهای شرکت چاپ می‌شود.</p>
      </div>
    </header>

    <TabView>
      <TabPanel header="مدیریت سربرگ">
        <form class="letterhead-form" @submit.prevent="save">
          <div class="form-grid">
            <label>نام شرکت *<InputText v-model="form.company_name" required maxlength="180" /></label>
            <label>شعار یا عنوان تکمیلی<InputText v-model="form.brand_line" maxlength="255" /></label>
            <label>شماره ثبت<InputText v-model="form.registration_number" maxlength="100" /></label>
            <label>شماره تماس<InputText v-model="form.phone" maxlength="50" /></label>
            <label>ایمیل<InputText v-model="form.email" type="email" maxlength="160" /></label>
            <label>وب‌سایت<InputText v-model="form.website" maxlength="180" placeholder="example.com" /></label>
            <label class="wide">نشانی شرکت<InputText v-model="form.address" maxlength="500" /></label>
            <label class="wide">لوگوی شرکت (PNG، JPG یا WebP، حداکثر ۲ مگابایت)
              <input type="file" accept="image/png,image/jpeg,image/webp" @change="selectLogo" />
            </label>
          </div>
          <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
          <Message v-if="success" severity="success" :closable="false">{{ success }}</Message>
          <div class="actions">
            <Button type="submit" label="ذخیره سربرگ" icon="pi pi-save" :loading="saving" />
            <Button v-if="form.logo_data_uri || logoFile" type="button" label="حذف لوگو" severity="secondary" outlined @click="removeLogo" />
          </div>
        </form>
      </TabPanel>
      <TabPanel header="پیش‌نمایش سربرگ">
        <div class="preview-sheet">
          <div class="preview-head">
            <img v-if="previewLogo" :src="previewLogo" alt="لوگوی شرکت" />
            <div><h2>{{ form.company_name || 'نام شرکت' }}</h2><p v-if="form.brand_line">{{ form.brand_line }}</p></div>
            <div class="preview-contact">
              <span v-if="form.registration_number">شماره ثبت: {{ form.registration_number }}</span>
              <span v-if="form.phone">تلفن: {{ form.phone }}</span>
              <span v-if="form.email">{{ form.email }}</span>
              <span v-if="form.website">{{ form.website }}</span>
            </div>
          </div>
          <div class="preview-address" v-if="form.address">نشانی: {{ form.address }}</div>
          <hr />
          <h3>قرارداد همکاری</h3>
          <p>متن قرارداد در این بخش و زیر سربرگ شرکت نمایش داده می‌شود.</p>
          <div class="preview-body">محل درج متن قرارداد و مشخصات طرفین قرارداد</div>
        </div>
      </TabPanel>
    </TabView>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { contractWorkflow } from '@/services/contractWorkflow'

const form = reactive({ company_name: '', brand_line: '', registration_number: '', address: '', phone: '', email: '', website: '', logo_data_uri: '' })
const logoFile = ref(null)
const removeLogoFlag = ref(false)
const localLogoPreview = ref('')
const saving = ref(false)
const error = ref('')
const success = ref('')
const previewLogo = computed(() => localLogoPreview.value || (removeLogoFlag.value ? '' : form.logo_data_uri))

function selectLogo(event) {
  if (localLogoPreview.value) URL.revokeObjectURL(localLogoPreview.value)
  logoFile.value = event.target.files?.[0] || null
  localLogoPreview.value = logoFile.value ? URL.createObjectURL(logoFile.value) : ''
  removeLogoFlag.value = false
}

function removeLogo() {
  if (localLogoPreview.value) URL.revokeObjectURL(localLogoPreview.value)
  localLogoPreview.value = ''
  logoFile.value = null
  removeLogoFlag.value = true
}

async function load() {
  try {
    const { data } = await contractWorkflow.getLetterhead()
    Object.assign(form, data.data || {})
  } catch (e) {
    error.value = e.response?.data?.message || 'دریافت تنظیمات سربرگ انجام نشد.'
  }
}

async function save() {
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    const payload = new FormData()
    for (const key of ['company_name', 'brand_line', 'registration_number', 'address', 'phone', 'email', 'website']) payload.append(key, form[key] || '')
    if (logoFile.value) payload.append('logo', logoFile.value)
    if (removeLogoFlag.value) payload.append('remove_logo', '1')
    const { data } = await contractWorkflow.saveLetterhead(payload)
    Object.assign(form, data.data || {})
    logoFile.value = null
    if (localLogoPreview.value) URL.revokeObjectURL(localLogoPreview.value)
    localLogoPreview.value = ''
    removeLogoFlag.value = false
    success.value = data.message || 'سربرگ ذخیره شد.'
  } catch (e) {
    error.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ذخیره سربرگ انجام نشد.'
  } finally {
    saving.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => { if (localLogoPreview.value) URL.revokeObjectURL(localLogoPreview.value) })
</script>

<style scoped>
.system-settings{padding:1.5rem;color:#1f2937}.page-heading{margin-bottom:1.25rem}.page-heading h1{font-size:1.5rem;margin:0 0 .4rem}.page-heading p{margin:0;color:#64748b}.letterhead-form{padding:1rem 0}.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.form-grid label{display:flex;flex-direction:column;gap:.45rem;font-size:.9rem}.form-grid :deep(.p-inputtext){width:100%}.wide{grid-column:1/-1}.actions{display:flex;gap:.75rem;margin-top:1.25rem}.preview-sheet{max-width:900px;min-height:540px;margin:1rem auto;padding:2rem;background:white;border:1px solid #dbe3e8;box-shadow:0 8px 24px #0f172a12}.preview-head{display:flex;align-items:center;gap:1rem}.preview-head img{width:76px;height:76px;object-fit:contain}.preview-head h2{margin:0;color:#123c46}.preview-head p{margin:.3rem 0;color:#64748b}.preview-contact{margin-inline-start:auto;display:flex;flex-direction:column;text-align:left;font-size:.82rem;color:#475569}.preview-address{margin-top:.75rem;font-size:.85rem}.preview-sheet hr{border:0;border-top:2px solid #168092;margin:1rem 0}.preview-sheet h3{text-align:center}.preview-body{min-height:160px;white-space:pre-wrap;line-height:2}@media(max-width:700px){.form-grid{grid-template-columns:1fr}.wide{grid-column:auto}.preview-head{align-items:flex-start;flex-wrap:wrap}.preview-contact{width:100%;margin:0;text-align:right}}
</style>
