<template>
  <div class="rte" :class="{ 'is-disabled': disabled }" dir="rtl">
    <div ref="toolbarEl" class="rte-toolbar">
      <span class="ql-formats">
        <select class="ql-font" title="نوع فونت">
          <option v-for="f in FONTS" :key="f.value" :value="f.value" :selected="f.value === FONTS[0].value">{{ f.label }}</option>
        </select>
        <select class="ql-size" title="اندازه متن">
          <option v-for="s in SIZES" :key="s" :value="s" :selected="s === '16px'">{{ s }}</option>
        </select>
      </span>
      <span class="ql-formats">
        <button class="ql-bold" type="button" title="درشت"></button>
        <button class="ql-italic" type="button" title="کج"></button>
        <button class="ql-underline" type="button" title="زیرخط"></button>
        <button class="ql-strike" type="button" title="خط‌خورده"></button>
      </span>
      <span class="ql-formats">
        <select class="ql-color" title="رنگ متن"></select>
        <select class="ql-background" title="رنگ پس‌زمینه متن"></select>
      </span>
      <span class="ql-formats">
        <select class="ql-header" title="سرتیتر">
          <option value="1">سرتیتر ۱</option>
          <option value="2">سرتیتر ۲</option>
          <option value="3">سرتیتر ۳</option>
          <option selected>متن عادی</option>
        </select>
      </span>
      <span class="ql-formats">
        <select class="ql-align" title="تراز متن">
          <option selected></option>
          <option value="center"></option>
          <option value="left"></option>
          <option value="justify"></option>
        </select>
        <button class="ql-list" value="ordered" type="button" title="فهرست شماره‌دار"></button>
        <button class="ql-list" value="bullet" type="button" title="فهرست نقطه‌ای"></button>
      </span>
      <span class="ql-formats">
        <button class="ql-blockquote" type="button" title="نقل‌قول"></button>
        <button class="ql-link" type="button" title="پیوند"></button>
        <button class="ql-clean" type="button" title="پاک‌کردن قالب‌بندی"></button>
      </span>
      <span class="ql-formats">
        <button class="ql-undo" type="button" title="بازگردانی (Ctrl+Z)">↶</button>
        <button class="ql-redo" type="button" title="تکرار (Ctrl+Y)">↷</button>
      </span>
    </div>

    <div ref="editorEl" class="rte-body" :style="{ minHeight }"></div>

    <div class="rte-status" aria-live="polite">
      <span>{{ stats.words }} کلمه</span><span>{{ stats.chars }} نویسه</span>
    </div>
  </div>
</template>

<script setup>
/**
 * ویرایشگر متن قرارداد (Quill 2) — خروجی HTML تمیز با استایل inline است
 * تا هنگام چاپ و نمایش قرارداد نهایی بدون نیاز به CSS ویرایشگر درست دیده شود.
 *
 * v-model: رشته HTML  |  اگر مقدار قبلی متن ساده باشد، خودکار به پاراگراف تبدیل می‌شود.
 */
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'

const props = defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: 'متن قرارداد را اینجا بنویسید یا از Word جای‌گذاری کنید…' },
  minHeight: { type: String, default: '420px' },
})
const emit = defineEmits(['update:modelValue'])

const FONTS = [
  { value: 'CustomFont', label: 'فونت سامانه' },
  { value: 'Tahoma', label: 'تاهوما' },
  { value: 'Arial', label: 'آریال' },
  { value: 'Verdana', label: 'وردانا' },
  { value: 'Georgia', label: 'جورجیا (سریف)' },
  { value: 'Courier', label: 'کورییر (تک‌فاصله)' },
]
const SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px']

// ثبت یک‌بارهٔ attributorهای style (برای خروجی HTML مستقل از CSS ویرایشگر)
if (!Quill.__rteRegistered) {
  const Font = Quill.import('attributors/style/font')
  Font.whitelist = FONTS.map(f => f.value)
  const Size = Quill.import('attributors/style/size')
  Size.whitelist = SIZES
  Quill.register(Font, true)
  Quill.register(Size, true)
  Quill.register(Quill.import('attributors/style/align'), true)
  Quill.__rteRegistered = true
}

const toolbarEl = ref(null)
const editorEl = ref(null)
const stats = reactive({ words: 0, chars: 0 })
let quill = null // عمداً reactive نیست
let lastEmitted = props.modelValue

const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const looksLikeHtml = s => /<\/?[a-z][\s\S]*>/i.test(s)

function toHtml(value) {
  const v = value || ''
  if (!v.trim() || looksLikeHtml(v)) return v
  // متن ساده قدیمی: هر خط یک پاراگراف
  return v.split(/\r?\n/).map(line => `<p>${line.trim() ? escapeHtml(line) : '<br>'}</p>`).join('')
}

function updateStats() {
  const text = quill.getText().replace(/\n$/, '')
  stats.chars = text.length
  stats.words = text.trim() ? text.trim().split(/\s+/).length : 0
}

function setContent(value) {
  const delta = quill.clipboard.convert({ html: toHtml(value) })
  quill.setContents(delta, 'silent')
  updateStats()
}

onMounted(() => {
  quill = new Quill(editorEl.value, {
    theme: 'snow',
    placeholder: props.placeholder,
    modules: {
      toolbar: {
        container: toolbarEl.value,
        handlers: {
          undo() { this.quill.history.undo() },
          redo() { this.quill.history.redo() },
        },
      },
      history: { delay: 800, maxStack: 200, userOnly: true },
    },
  })
  quill.enable(!props.disabled)
  setContent(props.modelValue)

  quill.on('text-change', (_delta, _old, source) => {
    updateStats()
    if (source !== 'user') return
    const empty = quill.getText().trim().length === 0 && !quill.root.querySelector('img')
    const html = empty ? '' : quill.getSemanticHTML().replace(/&nbsp;/g, ' ')
    lastEmitted = html
    emit('update:modelValue', html)
  })
})

watch(() => props.modelValue, value => {
  if (!quill || value === lastEmitted) return
  lastEmitted = value
  setContent(value)
})
watch(() => props.disabled, d => quill?.enable(!d))
onBeforeUnmount(() => { quill = null })
</script>

<style>
/* بدون scoped: Quill خودش المان‌ها را می‌سازد */
.rte { border: 1px solid #d3dee0; border-radius: 12px; background: #fff; overflow: hidden; }
.rte:focus-within { border-color: #0b7765; box-shadow: 0 0 0 3px #0b776520; }
.rte .ql-toolbar.ql-snow, .rte .rte-toolbar.ql-toolbar { border: 0; border-bottom: 1px solid #e1e9eb; background: #f8fbfa; padding: 6px 8px; display: flex; flex-wrap: wrap; gap: 2px 4px; position: sticky; top: 0; z-index: 3; font-family: inherit; }
.rte .ql-container.ql-snow { border: 0; font-family: inherit; font-size: 16px; }
.rte .ql-editor { direction: rtl; text-align: right; min-height: inherit; padding: 18px clamp(14px, 4vw, 32px); line-height: 2.05; font-family: 'CustomFont', Tahoma, Arial, sans-serif; color: #142a32; }
.rte .ql-editor.ql-blank::before { right: clamp(14px, 4vw, 32px); left: auto; font-style: normal; color: #8a999d; }
.rte .ql-editor p, .rte .ql-editor h1, .rte .ql-editor h2, .rte .ql-editor h3, .rte .ql-editor blockquote { margin-bottom: .5em; }
.rte .ql-editor blockquote { border-left: 0; border-right: 4px solid #cfe3de; padding-right: 12px; padding-left: 0; margin-right: 0; color: #3b5a60; }
.rte .ql-snow .ql-formats { margin-inline-end: 8px; margin-right: 0; }
.rte .ql-snow.ql-toolbar button, .rte .ql-snow .ql-picker-label { border-radius: 6px; }
.rte .ql-snow.ql-toolbar button { width: 32px; height: 30px; }
.rte .ql-undo, .rte .ql-redo { font-size: 18px; line-height: 1; color: #444; }
.rte .ql-snow .ql-picker.ql-font { width: 130px; }
.rte .ql-snow .ql-picker.ql-size { width: 70px; }
.rte .ql-snow .ql-picker.ql-header { width: 100px; }
.rte .ql-snow .ql-picker-label { padding-right: 8px; padding-left: 20px; }
.rte .ql-snow .ql-picker-label::before { padding-right: 0; }
.rte .ql-snow .ql-picker-label svg { right: auto; left: 0; }
.rte .ql-snow .ql-picker-options { text-align: right; direction: rtl; max-height: 260px; overflow-y: auto; }
.rte .ql-snow .ql-picker.ql-expanded .ql-picker-options { z-index: 10; }

/* لیست‌ها در حالت راست‌به‌چپ */
.rte .ql-editor ol, .rte .ql-editor ul { padding-left: 0; padding-right: 0; }
.rte .ql-editor li { padding-left: 0; padding-right: 1.5em; }
.rte .ql-editor li > .ql-ui:before { margin-left: .3em; margin-right: -1.5em; text-align: left; }

/* برچسب فارسی گزینه‌های فونت */
.rte .ql-snow .ql-picker.ql-font .ql-picker-label::before,
.rte .ql-snow .ql-picker.ql-font .ql-picker-item::before { content: 'فونت سامانه'; }
.rte .ql-snow .ql-picker.ql-font [data-value='Tahoma']::before { content: 'تاهوما'; font-family: Tahoma; }
.rte .ql-snow .ql-picker.ql-font [data-value='Arial']::before { content: 'آریال'; font-family: Arial; }
.rte .ql-snow .ql-picker.ql-font [data-value='Verdana']::before { content: 'وردانا'; font-family: Verdana; }
.rte .ql-snow .ql-picker.ql-font [data-value='Georgia']::before { content: 'جورجیا (سریف)'; font-family: Georgia; }
.rte .ql-snow .ql-picker.ql-font [data-value='Courier']::before { content: 'کورییر (تک‌فاصله)'; font-family: Courier; }
.rte .ql-snow .ql-picker.ql-font [data-value='CustomFont']::before { content: 'فونت سامانه'; }
/* اندازه */
.rte .ql-snow .ql-picker.ql-size .ql-picker-label::before,
.rte .ql-snow .ql-picker.ql-size .ql-picker-item::before { content: '16'; }
.rte .ql-snow .ql-picker.ql-size [data-value='12px']::before { content: '12'; }
.rte .ql-snow .ql-picker.ql-size [data-value='14px']::before { content: '14'; }
.rte .ql-snow .ql-picker.ql-size [data-value='16px']::before { content: '16'; }
.rte .ql-snow .ql-picker.ql-size [data-value='18px']::before { content: '18'; }
.rte .ql-snow .ql-picker.ql-size [data-value='20px']::before { content: '20'; }
.rte .ql-snow .ql-picker.ql-size [data-value='24px']::before { content: '24'; }
.rte .ql-snow .ql-picker.ql-size [data-value='28px']::before { content: '28'; }
.rte .ql-snow .ql-picker.ql-size [data-value='32px']::before { content: '32'; }
/* سرتیتر */
.rte .ql-snow .ql-picker.ql-header .ql-picker-label::before,
.rte .ql-snow .ql-picker.ql-header .ql-picker-item::before { content: 'متن عادی'; }
.rte .ql-snow .ql-picker.ql-header [data-value='1']::before { content: 'سرتیتر ۱'; }
.rte .ql-snow .ql-picker.ql-header [data-value='2']::before { content: 'سرتیتر ۲'; }
.rte .ql-snow .ql-picker.ql-header [data-value='3']::before { content: 'سرتیتر ۳'; }

.rte-status { display: flex; gap: 14px; justify-content: flex-end; padding: 6px 12px; border-top: 1px solid #edf1f2; background: #fbfcfc; color: #75878c; font-size: .78rem; }
.rte.is-disabled .rte-toolbar { opacity: .5; pointer-events: none; }
.rte .ql-tooltip { z-index: 20; direction: ltr; }

@media (max-width: 600px) {
  .rte .ql-snow .ql-picker.ql-font { width: 110px; }
  .rte .ql-snow.ql-toolbar button { width: 36px; height: 34px; }
}
</style>