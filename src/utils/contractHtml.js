// ابزارهای متن قرارداد (HTML خروجی ویرایشگر)

const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const looksLikeHtml = s => /<\/?[a-z][\s\S]*>/i.test(s)

/** متن ساده قدیمی را به HTML پاراگرافی تبدیل می‌کند؛ HTML را دست‌نخورده برمی‌گرداند. */
export function contractToHtml(value) {
    const v = value || ''
    if (!v.trim() || looksLikeHtml(v)) return v
    return v.split(/\r?\n/).map(line => `<p>${line.trim() ? escapeHtml(line) : '<br>'}</p>`).join('')
}

const ALLOWED_TAGS = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'SPAN', 'H1', 'H2', 'H3', 'OL', 'UL', 'LI', 'BLOCKQUOTE', 'A'])
const ALLOWED_STYLES = new Set(['font-family', 'font-size', 'color', 'background-color', 'text-align'])
const SAFE_VALUE = /^[\w\s#%.,()'"\-]+$/ // بدون url( و expression و ; اضافه

/**
 * پاک‌سازی سمت کلاینت برای نمایش امن (v-model → v-html).
 * توجه: مرز امنیتی اصلی باید سمت سرور هم اعمال شود (برای نسخه چاپی/امضاشده).
 */
export function sanitizeContractHtml(html) {
    if (!html) return ''
    const doc = new DOMParser().parseFromString(`<body>${contractToHtml(html)}</body>`, 'text/html')

    const clean = node => {
        for (const child of [...node.childNodes]) {
            if (child.nodeType === 3) continue
            if (child.nodeType !== 1 || !ALLOWED_TAGS.has(child.tagName)) {
                // تگ غیرمجاز: فقط محتوای متنی‌اش نگه داشته می‌شود
                if (child.nodeType === 1 && ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(child.tagName)) child.remove()
                else { clean(child); child.replaceWith(...child.childNodes) }
                continue
            }
            for (const attr of [...child.attributes]) {
                if (attr.name === 'style') {
                    const kept = attr.value.split(';').map(rule => rule.split(':').map(p => p.trim())).filter(([prop, val]) => prop && val && ALLOWED_STYLES.has(prop.toLowerCase()) && SAFE_VALUE.test(val) && !/url\(|expression/i.test(val)).map(([prop, val]) => `${prop}: ${val}`).join('; ')
                    kept ? child.setAttribute('style', kept) : child.removeAttribute('style')
                } else if (child.tagName === 'A' && attr.name === 'href' && /^(https?:|mailto:)/i.test(attr.value.trim())) {
                    child.setAttribute('rel', 'noopener noreferrer'); child.setAttribute('target', '_blank')
                } else {
                    child.removeAttribute(attr.name)
                }
            }
            clean(child)
        }
    }
    clean(doc.body)
    return doc.body.innerHTML
}