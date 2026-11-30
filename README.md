# متجر الظل — نظام توقيع وتثبيت تطبيقات IPA على الآيفون

يحتوي هذا المشروع الكامل على **الواجهة الأمامية (GitHub Pages)** بالإضافة إلى **خيارين متكاملين للتوقيع الحقيقي عبر `zsign`** حتى يعمل التثبيت المباشر على الآيفون (`itms-services://`) فعلياً:

## هيكلية المشروع
- `docs/index.html` و `docs/apps.json`: واجهة **متجر الظل** باللونين الأسود والأزرق الزجاجي الجاهزة للنشر الفوري على **GitHub Pages**.
- `server/`: سيرفر توقيع حقيقي مبني بـ **Node.js + Express + zsign** مع ملف `Dockerfile` جاهز للنشر على **Render / Railway / Fly.io / VPS**.
- `.github/workflows/sign-ipa.yml`: مسار **GitHub Actions** لتوقيع التطبيقات تلقائياً بدون الحاجة لسيرفر خارجي ونشرها على GitHub Releases + GitHub Pages.

---

## الخطوة 1: نشر الواجهة على GitHub Pages
1. أنشئ مستودعاً جديداً على GitHub وارفع جميع محتويات هذا المجلد إليه.
2. اذهب إلى **Settings > Pages**.
3. اختر **Deploy from a branch** ثم الفرع `main` والمجلد `/docs` واضغط **Save**.
4. سيعمل موقعك فوراً على الرابط: `https://USERNAME.github.io/REPO_NAME/`.

---

## الخطوة 2: تشغيل التوقيع الحقيقي (اختر إحدى الطريقتين)

### الطريقة الأولى: تشغيل سيرفر التوقيع الفوري (`server/`)
1. ارفع مجلد `server/` على أي منصة تدعم Docker مع HTTPS تلقائي (مثل **Render** أو **Railway** أو **Fly.io**).
2. بعد الحصول على رابط السيرفر (مثل `https://aldhil-signer.onrender.com`)، ضعه في حقل **رابط سيرفر التوقيع** في واجهة الموقع.
3. ارفع ملف `.ipa` + `.p12` + `.mobileprovision` + كلمة المرور، وسيقوم السيرفر بتوقيع الملف وحذف الشهادة فوراً وإعطائك زر التثبيت المباشر على الآيفون.

### الطريقة الثانية: التوقيع التلقائي المجاني عبر GitHub Actions
1. حوّل ملف الشهادة وملف التعريف إلى نص Base64 على جهازك:
   - `base64 -i cert.p12 | tr -d '\n'`
   - `base64 -i profile.mobileprovision | tr -d '\n'`
2. في مستودع GitHub اذهب إلى **Settings > Secrets and variables > Actions** وأضف 3 أسرار:
   - `CERT_P12_BASE64`
   - `PROV_PROFILE_BASE64`
   - `CERT_PASSWORD`
3. من تبويب **Actions** اختر **Sign IPA & Publish to GitHub Pages** وأدخل رابط IPA، وسيتم توقيعه ورفعه وإصدار ملف `manifest.plist` تلقائياً.
