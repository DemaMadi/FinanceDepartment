# بلدية سلفيت – نظام تخمين وإدارة ضريبة الأملاك GIS

تطبيق ويب ثابت (HTML/CSS/JS) يعمل على GitHub Pages دون خادم.

## التشغيل عبر المتصفح فقط
1. أنشئ مستودعاً جديداً على GitHub (Public).
2. Add file ← Upload files ← اسحب كل الملفات والمجلدات (index.html, css, js, assets) ← Commit.
3. Settings ← Pages ← Source: Deploy from a branch ← main / root ← Save.
4. الرابط يظهر بعد دقيقة أو دقيقتين.

## حدود هذه النسخة
- البيانات تُحفظ في IndexedDB داخل متصفح كل جهاز، ولا تُشارك بين الموظفين أو الأجهزة.
- لا يوجد تسجيل دخول ولا صلاحيات؛ لا تضع المستودع العام مع بيانات حقيقية. البيانات تُرفع داخل المتصفح فقط ولا تُرفع إلى GitHub.
- النسخ الاحتياطي ملف JSON يُصدَّر ويُستورد يدوياً.

## هيكل المشروع
| الملف | الدور |
|---|---|
| index.html | الواجهة والقائمة |
| css/style.css | التصميم RTL |
| js/db.js | قاعدة البيانات المحلية والجداول |
| js/tax.js | حساب الضرائب فقط (منفصل) |
| js/app.js | التنقل ولوحة التحكم |
| js/map.js, js/import.js, js/reports.js | المراحل القادمة |

## قاعدة البيانات
| الجدول | المفتاح | أهم الحقول |
|---|---|---|
| basins | Basin_Number | name |
| parcels | Parcel_ID = حوض/قطعة | Basin_Number, Parcel_Number, area, quarter |
| buildings | Building_ID (= bqpb_code من طبقة Buildings) | Parcel_ID, Building_Number, Building_Area, Number_Of_Floors, Number_Of_Apartments, Building_Use, Construction_Status |
| floors | Floor_ID | Building_ID, Floor_Number (القبو بالسالب) |
| units | Unit_ID | Building_ID, Floor_ID, Unit_Number, area, use |
| owners | Owner_ID | Owner_Name, national_id, taxpayer_no (رقم المكلف) |
| ownerships | id | Owner_ID, target_type (parcel/building/unit), target_id, share |
| appraisals | id | scope (building/unit), Building_ID, Unit_ID, Appraisal_Value, rate_property, rate_education, status, appraised_at, appraiser, notes |
| settings / rate_history | key / id | نسب الضريبة وسجل تعديلها |
| imports / audit | id | سجل الاستيراد والتعديلات |

## قواعد الحساب
- Property_Tax_17 = Appraisal_Value × rate_property (افتراضياً 0.17)
- Education_Tax_7 = Appraisal_Value × rate_education (افتراضياً 0.07)
- Total_Tax = مجموعهما، بتقريب منزلتين لكل تخمين.
- النسب تُجمَّد داخل كل سجل تخمين، فتغيير الإعدادات لا يغيّر الحسابات السابقة.
- إذا وُجد للمبنى تخمين شقق معتمد يُستبعد تخمين المبنى الكامل من المجاميع (منع الازدواج).
- القيمة المقترحة لا تُعتمد تلقائياً: كل تخمين يبدأ «مسودة» ويعتمده الموظف.

## مكتبات CDN المخططة
Leaflet (الخريطة)، proj4 (تحويل Palestine 1923 Grid إلى WGS84)، shpjs (Shapefile)، SheetJS (Excel)، Chart.js (الرسوم).

## دليل أملاك المالك (js/owners.js + js/portfolio.js)
- البحث بالاسم (بعد توحيد الهمزات والتاء المربوطة) أو رقم الهوية (يُوحَّد إلى 9 خانات ويُتحقق من خانة الفحص) أو Owner_ID / رقم المكلف.
- لا يُدمج مالكان بسبب تشابه الاسم؛ الأسماء المتطابقة بمعرّفات مختلفة والهويات المكررة أو الناقصة تظهر في «سجلات تحتاج مراجعة».
- الملكية المشتركة: جدول ownerships يحمل share لكل مالك؛ يعرض النظام القيمة الكاملة وحصة المالك وضريبتها، وينبّه إذا لم يكن مجموع الحصص 100%.
- كل تغيير ملكية يُسجَّل في ownership_history (القديم، الجديد، التاريخ، المستخدم) عبر Owners.setShare.
- الموقع يُربط على مستوى المبنى عبر Building_ID؛ الشقق تشترك في موقع المبنى. buildings.geometry (GeoJSON بإحداثيات WGS84) أو lat/lng.

## الطبقات الجاهزة (GeoJSON، WGS84)
blocks, parcels, buildings, units (مسح 2022، مربوطة بـ Building_ID مكانياً)، quarters، roads، boundary.
حُوّلت من Palestine 1923 Grid (EPSG:28191) مع إزاحة محلية ثابتة طابقت إحداثيات مسح 2022 بدقة ≈ 10 سم.
أُزيلت من طبقة الوحدات الأسماء والهواتف وأرقام العدادات وروابط الصور، لأن المستودع عام.
