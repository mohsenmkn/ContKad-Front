<!--
  SignatureUploader.vue
  - بارگذاری (کلیک یا کشیدن و رها کردن)
  - برش (کراپ) با دستگیره‌ها
  - حذف پس‌زمینه کاملاً سمت مرورگر (بدون وابستگی خارجی)
  - خروجی: فایل PNG شفاف از طریق v-model

  استفاده:
  <SignatureUploader
      v-model="staffSignatureFile"
      :existing-url="user.has_staff_signature ? user.staff_signature_url : ''"
      @remove="onRemoveSignature"
  />
-->
<script setup>
import { ref, reactive, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { UploadCloud, Crop, Trash2, RefreshCw, Check, X, Eraser } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: [File, null], default: null },
  existingUrl: { type: String, default: '' },
  maxSizeMB: { type: Number, default: 5 },
})
const emit = defineEmits(['update:modelValue', 'remove'])

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']

const fileInput = ref(null)
const stageEl = ref(null)
const imgEl = ref(null)
const previewCanvas = ref(null)

const editing = ref(false)
const dragOver = ref(false)
const error = ref('')
const srcUrl = ref('')      // تصویر اصلی انتخاب‌شده (برای ویرایش مجدد)
const resultUrl = ref('')   // خروجی نهایی
const removeBg = ref(true)
const strength = ref(55)    // شدت حذف پس‌زمینه (۰ تا ۱۰۰)
const crop = reactive({ x: 0.04, y: 0.08, w: 0.92, h: 0.84 })

const shownUrl = computed(() => resultUrl.value || props.existingUrl)
const view = computed(() => (editing.value ? 'edit' : shownUrl.value ? 'done' : 'idle'))

/* ───────── انتخاب فایل ───────── */
function pick() { fileInput.value?.click() }

function onPicked(e) {
  openFile(e.target.files?.[0])
  e.target.value = ''
}
function onDrop(e) {
  dragOver.value = false
  openFile(e.dataTransfer.files?.[0])
}

function openFile(file) {
  error.value = ''
  if (!file) return
  if (!ACCEPT.includes(file.type)) {
    error.value = 'فقط تصویر JPG، PNG یا WebP پذیرفته می‌شود.'
    return
  }
  if (file.size > props.maxSizeMB * 1024 * 1024) {
    error.value = `حجم فایل نباید بیشتر از ${props.maxSizeMB} مگابایت باشد.`
    return
  }
  if (srcUrl.value) URL.revokeObjectURL(srcUrl.value)
  srcUrl.value = URL.createObjectURL(file)
  Object.assign(crop, { x: 0.04, y: 0.08, w: 0.92, h: 0.84 })
  removeBg.value = true
  strength.value = 55
  editing.value = true
}

function onImgLoad() { nextTick(schedulePreview) }

/* ───────── برش: جابه‌جایی و تغییر اندازه ───────── */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
let drag = null

function startDrag(e, type) {
  e.preventDefault()
  e.stopPropagation()
  drag = {
    type,
    rect: stageEl.value.getBoundingClientRect(),
    sx: e.clientX,
    sy: e.clientY,
    start: { ...crop },
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', endDrag, { once: true })
}

function onMove(e) {
  if (!drag) return
  const dx = (e.clientX - drag.sx) / drag.rect.width
  const dy = (e.clientY - drag.sy) / drag.rect.height
  const s = drag.start
  const min = 0.06
  let { x, y, w, h } = s

  if (drag.type === 'move') {
    x = clamp(s.x + dx, 0, 1 - s.w)
    y = clamp(s.y + dy, 0, 1 - s.h)
  } else {
    const t = drag.type
    if (t.includes('w')) { const nx = clamp(s.x + dx, 0, s.x + s.w - min); w = s.x + s.w - nx; x = nx }
    if (t.includes('e')) w = clamp(s.w + dx, min, 1 - s.x)
    if (t.includes('n')) { const ny = clamp(s.y + dy, 0, s.y + s.h - min); h = s.y + s.h - ny; y = ny }
    if (t.includes('s')) h = clamp(s.h + dy, min, 1 - s.y)
  }
  Object.assign(crop, { x, y, w, h })
}

function endDrag() {
  drag = null
  window.removeEventListener('pointermove', onMove)
}

const boxStyle = computed(() => ({
  left: crop.x * 100 + '%',
  top: crop.y * 100 + '%',
  width: crop.w * 100 + '%',
  height: crop.h * 100 + '%',
}))

/* ───────── رندر + حذف پس‌زمینه ───────── */
function render(canvas, maxW) {
  const img = imgEl.value
  if (!img || !img.naturalWidth) return false
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  const sx = crop.x * nw, sy = crop.y * nh, sw = crop.w * nw, sh = crop.h * nh
  const scale = Math.min(1, maxW / sw)

  canvas.width = Math.max(1, Math.round(sw * scale))
  canvas.height = Math.max(1, Math.round(sh * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)

  if (removeBg.value) {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const p = data.data
    const cutoff = 250 - strength.value * 1.4 // روشن‌تر از این مقدار → شفاف
    const feather = 45                         // نرمی لبه‌ی خطوط امضا
    for (let i = 0; i < p.length; i += 4) {
      const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]
      const a = clamp((cutoff - lum) / feather, 0, 1)
      p[i + 3] = Math.round(p[i + 3] * a)
    }
    ctx.putImageData(data, 0, 0)
  }
  return true
}

let raf = 0
function schedulePreview() {
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(() => {
    if (previewCanvas.value) render(previewCanvas.value, 520)
  })
}

watch(() => [crop.x, crop.y, crop.w, crop.h, removeBg.value, strength.value], schedulePreview)

/* ───────── تایید / انصراف / حذف ───────── */
function apply() {
  const out = document.createElement('canvas')
  if (!render(out, 1000)) return
  out.toBlob((blob) => {
    if (!blob) return
    if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = URL.createObjectURL(blob)
    editing.value = false
    emit('update:modelValue', new File([blob], 'signature.png', { type: 'image/png' }))
  }, 'image/png')
}

function cancel() { editing.value = false }

function clearAll() {
  if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
  if (srcUrl.value) URL.revokeObjectURL(srcUrl.value)
  resultUrl.value = ''
  srcUrl.value = ''
  emit('update:modelValue', null)
  emit('remove')
}

// وقتی والد فرم را ریست می‌کند (مثلاً بستن مودال)
watch(() => props.modelValue, (v) => {
  if (v === null && resultUrl.value && !editing.value) {
    URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = ''
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  endDrag()
  if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
  if (srcUrl.value) URL.revokeObjectURL(srcUrl.value)
})
</script>

<template>
  <div class="sig">
    <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onPicked" />

    <!-- حالت اول: هنوز امضایی نیست -->
    <button
        v-if="view === 'idle'"
        type="button"
        class="sig-drop"
        :class="{ 'is-over': dragOver }"
        @click="pick"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop.prevent="onDrop"
    >
      <UploadCloud class="sig-drop-icon" />
      <span class="sig-drop-title">تصویر امضا را بکشید و رها کنید</span>
      <span class="sig-drop-hint">یا برای انتخاب فایل کلیک کنید · JPG، PNG، WebP تا {{ maxSizeMB }} مگابایت</span>
    </button>

    <!-- حالت دوم: برش و حذف پس‌زمینه -->
    <div v-else-if="view === 'edit'" class="sig-editor">
      <div class="sig-col">
        <div class="sig-caption"><Crop class="sig-cap-icon" /> ناحیه‌ی امضا را انتخاب کنید</div>
        <div ref="stageEl" class="sig-stage" dir="ltr">
          <img ref="imgEl" :src="srcUrl" alt="" draggable="false" @load="onImgLoad" />
          <div class="sig-box" :style="boxStyle" @pointerdown="startDrag($event, 'move')">
            <span
                v-for="h in handles"
                :key="h"
                class="sig-handle"
                :class="'h-' + h"
                @pointerdown="startDrag($event, h)"
            />
          </div>
        </div>
      </div>

      <div class="sig-col">
        <div class="sig-caption"><Eraser class="sig-cap-icon" /> پیش‌نمایش نتیجه</div>
        <div class="sig-checker sig-result">
          <canvas ref="previewCanvas" />
        </div>

        <label class="sig-switch-row">
          <span>حذف پس‌زمینه</span>
          <button
              type="button"
              role="switch"
              class="sig-switch"
              :aria-checked="removeBg"
              :class="{ on: removeBg }"
              @click="removeBg = !removeBg"
          ><i /></button>
        </label>

        <div class="sig-slider" :class="{ disabled: !removeBg }">
          <div class="sig-slider-head">
            <span>شدت حذف</span>
            <span class="sig-slider-val">{{ strength }}٪</span>
          </div>
          <input type="range" min="0" max="100" v-model.number="strength" :disabled="!removeBg" />
          <small>اگر ردی از کاغذ باقی ماند، شدت را بیشتر کنید؛ اگر خطوط کم‌رنگ شدند، کمتر کنید.</small>
        </div>
      </div>

      <div class="sig-actions">
        <button type="button" class="sig-btn ghost" @click="cancel"><X class="i" /> انصراف</button>
        <button type="button" class="sig-btn primary" @click="apply"><Check class="i" /> تأیید امضا</button>
      </div>
    </div>

    <!-- حالت سوم: امضای ثبت‌شده -->
    <div v-else class="sig-done">
      <div class="sig-checker sig-saved">
        <img :src="shownUrl" alt="امضای کاربر" />
      </div>
      <div class="sig-done-side">
        <p class="sig-done-text">
          {{ resultUrl ? 'امضای جدید آماده‌ی ذخیره است.' : 'امضای فعلی کاربر' }}
        </p>
        <div class="sig-done-actions">
          <button v-if="srcUrl" type="button" class="sig-btn ghost" @click="editing = true">
            <Crop class="i" /> ویرایش
          </button>
          <button type="button" class="sig-btn ghost" @click="pick"><RefreshCw class="i" /> جایگزینی</button>
          <button type="button" class="sig-btn danger" @click="clearAll"><Trash2 class="i" /> حذف</button>
        </div>
      </div>
    </div>

    <small v-if="error" class="sig-error">{{ error }}</small>
  </div>
</template>

<style scoped>
.sig { --a: var(--ud-accent, #1f5f5b); --line: var(--ud-line, #dfe3e8); --ink: var(--ud-ink, #1d2430); --mute: var(--ud-mute, #6b7585); --soft: var(--ud-soft, #f4f6f8); }

.sig-checker {
  background-color: #fff;
  background-image:
      linear-gradient(45deg, #e9ecf0 25%, transparent 25%, transparent 75%, #e9ecf0 75%),
      linear-gradient(45deg, #e9ecf0 25%, transparent 25%, transparent 75%, #e9ecf0 75%);
  background-size: 14px 14px;
  background-position: 0 0, 7px 7px;
  border: 1px solid var(--line);
  border-radius: 10px;
}

/* حالت خالی */
.sig-drop {
  width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 22px 16px; font: inherit; color: var(--ink); cursor: pointer;
  background: var(--soft); border: 1.5px dashed #c3cad4; border-radius: 12px;
  transition: border-color .15s, background .15s;
}
.sig-drop:hover, .sig-drop.is-over { border-color: var(--a); background: #eef5f4; }
.sig-drop:focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }
.sig-drop-icon { width: 26px; height: 26px; color: var(--a); }
.sig-drop-title { font-weight: 600; font-size: .92rem; }
.sig-drop-hint { font-size: .78rem; color: var(--mute); }

/* ویرایشگر */
.sig-editor { display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
.sig-col { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.sig-caption { display: flex; align-items: center; gap: 6px; font-size: .82rem; font-weight: 600; color: var(--ink); }
.sig-cap-icon { width: 15px; height: 15px; color: var(--a); }

.sig-stage { position: relative; align-self: flex-start; max-width: 100%; line-height: 0; overflow: hidden; border-radius: 8px; user-select: none; touch-action: none; background: #111; }
.sig-stage img { display: block; max-width: 100%; max-height: 300px; }
.sig-box { position: absolute; border: 2px solid #fff; box-shadow: 0 0 0 9999px rgba(10, 16, 24, .55); cursor: move; }
.sig-handle { position: absolute; width: 14px; height: 14px; background: #fff; border: 2px solid var(--a); border-radius: 50%; }
.h-nw { left: -8px; top: -8px; cursor: nwse-resize; } .h-ne { right: -8px; top: -8px; cursor: nesw-resize; }
.h-sw { left: -8px; bottom: -8px; cursor: nesw-resize; } .h-se { right: -8px; bottom: -8px; cursor: nwse-resize; }
.h-n { left: calc(50% - 7px); top: -8px; cursor: ns-resize; } .h-s { left: calc(50% - 7px); bottom: -8px; cursor: ns-resize; }
.h-w { left: -8px; top: calc(50% - 7px); cursor: ew-resize; } .h-e { right: -8px; top: calc(50% - 7px); cursor: ew-resize; }

.sig-result { display: flex; align-items: center; justify-content: center; min-height: 110px; padding: 8px; overflow: hidden; }
.sig-result canvas { max-width: 100%; max-height: 140px; }

.sig-switch-row { display: flex; align-items: center; justify-content: space-between; font-size: .88rem; cursor: pointer; }
.sig-switch { width: 38px; height: 22px; padding: 2px; border: 0; border-radius: 99px; background: #c3cad4; cursor: pointer; transition: background .15s; }
.sig-switch i { display: block; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .15s; }
.sig-switch.on { background: var(--a); }
.sig-switch.on i { transform: translateX(-16px); }
.sig-switch:focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }

.sig-slider { display: flex; flex-direction: column; gap: 6px; }
.sig-slider.disabled { opacity: .45; }
.sig-slider-head { display: flex; justify-content: space-between; font-size: .84rem; }
.sig-slider-val { color: var(--mute); font-variant-numeric: tabular-nums; }
.sig-slider input[type='range'] { width: 100%; accent-color: var(--a); }
.sig-slider small { font-size: .75rem; color: var(--mute); line-height: 1.7; }

.sig-actions { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; padding-top: 10px; border-top: 1px solid var(--line); }

/* امضای ثبت‌شده */
.sig-done { display: flex; align-items: center; gap: 14px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
.sig-saved { flex: 0 0 190px; height: 92px; display: flex; align-items: center; justify-content: center; padding: 6px; }
.sig-saved img { max-width: 100%; max-height: 100%; }
.sig-done-side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.sig-done-text { margin: 0; font-size: .86rem; color: var(--mute); }
.sig-done-actions { display: flex; flex-wrap: wrap; gap: 8px; }

/* دکمه‌ها */
.sig-btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; font: inherit; font-size: .84rem; font-weight: 600; border-radius: 8px; cursor: pointer; border: 1px solid transparent; transition: background .15s, border-color .15s; }
.sig-btn .i { width: 15px; height: 15px; }
.sig-btn.primary { background: var(--a); color: #fff; }
.sig-btn.primary:hover { background: #174b48; }
.sig-btn.ghost { background: #fff; color: var(--ink); border-color: var(--line); }
.sig-btn.ghost:hover { background: var(--soft); }
.sig-btn.danger { background: #fff; color: #b3261e; border-color: #f0c9c6; }
.sig-btn.danger:hover { background: #fdf2f1; }
.sig-btn:focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }

.sig-error { display: block; margin-top: 6px; color: #b3261e; font-size: .8rem; }

@media (max-width: 640px) {
  .sig-editor { grid-template-columns: 1fr; }
  .sig-done { flex-direction: column; align-items: stretch; }
  .sig-saved { flex-basis: auto; }
}
</style>