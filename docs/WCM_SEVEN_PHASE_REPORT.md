# WCM — ఏడు ఫేజ్‌ల మార్పులు

ఈ రిపోర్ట్ ప్రస్తుతం తెరిచిన wcm-app-main ఫోల్డర్‌కు వర్తిస్తుంది. మొదట ఇచ్చిన ZIP మార్చలేదు. ఇక్కడి మార్పులు లైవ్‌లో డిప్లాయ్ కాలేదు. కోడ్ బ్యాకప్‌లో డేటాబేస్ రికార్డులు లేదా స్థానిక రహస్యాలు ఉండవు.

## 1. యాక్సెస్, ఫైళ్లు, ఖాతాలు

- ఫైల్ చదివే ముందు లింక్ ఉన్న రిపోర్ట్‌కు యూజర్‌కు అనుమతి ఉందో చెక్ చేస్తుంది. డ్రాఫ్ట్ యజమానికి యాక్సెస్ ఉంటుంది. మీటింగ్ అటాచ్మెంట్లు వాటి ప్రత్యేక రూట్ ద్వారా అందుతాయి. ప్రైవేట్ ఫైళ్లకు no-store అమర్చాం.
- కొత్త ఫైళ్లకు ప్రత్యేక పేర్లు, డేటాబేస్‌లో కొత్త రికార్డు. ఫారమ్‌లో తొలగించిన మీడియా సేవ్ చేసినప్పుడే రిపోర్ట్ నుంచి వేరవుతుంది. అసలు బైట్లు stored_media లో మిగులుతాయి. పాత DELETE API ఇప్పుడు 409 ఇస్తుంది. రికవరీకి పాత storage_path, రిపోర్ట్ లింకు అవసరం. ఆటోమేటిక్ పర్జ్ లేదు. స్టోరేజ్ వినియోగాన్ని గమనించాలి.
- చరిత్ర ఉన్న ఖాతా తొలగింపును ఆపి deactivate చేయమని సూచిస్తుంది. ప్రొడక్షన్‌లో డెమో ఖాతాల ప్యానెల్ ఆఫ్. పాత బ్రౌజర్ స్టోర్ నుంచి యూజర్ వివరాలు తొలగుతాయి. నిజమైన డెమో ఖాతాల పాస్‌వర్డ్‌లు మార్చలేదు.

## 2. మీటింగ్, బుకింగ్, అప్రూవల్

- మీటింగ్ నంబర్లు రెండు సృష్టి మార్గాల్లో ఒకే డేటాబేస్ లాక్ ద్వారా వస్తాయి. రోజు తనిఖీ ఆ IST రోజు పరిధిలోనే జరుగుతుంది. తేదీ మార్చినప్పుడు పాత, కొత్త తేదీలకు ఒకే క్రమంలో లాక్ తీసుకుంటుంది.
- రద్దు చేసిన బుకింగ్‌కు లింక్ ఉన్న మీటింగ్ కూడా అదే లావాదేవీలో రద్దవుతుంది. పూర్తయిన మీటింగ్‌కు రక్షణ ఉంది. హోల్డ్ క్రమం సరిచేసాం. ఎంపిక చేయని ప్రయాణం Pending గా ఉంటుంది. పాత Car విలువలు అలాగే ఉంటాయి.
- మూడు ఫారమ్‌లలో సేవ్, లింకులు, హిస్టరీ, వర్తించే బుకింగ్ మార్పులు ఒకే లావాదేవీలో ఉంటాయి. పాత వెర్షన్ నుంచి చేసిన సేవ్ తిరస్కరించబడుతుంది. కొత్త డేటా రీలోడ్ చేసేముందు వ్రాసిన మార్పులను కాపీ చేసుకోవాలి. మూడు ఫారమ్‌లు పూర్తయినప్పుడే పూర్తిగా ఆమోదం వస్తుంది.

## 3. డేటాబేస్, ప్రొఫైల్

- ఖాళీ డేటాబేస్‌కు ప్రారంభ స్కీమా, రెండు పాత మైగ్రేషన్లు, బుకింగ్ ఇండెక్స్ మరియు ప్రయాణ డిఫాల్ట్ మార్పు వరుసగా పరీక్షించాం. ప్రొఫైల్ కాలమ్స్ లేని పాత డేటాబేస్‌కు అనుకూలంగా Prisma లో @ignore వాడాం. అదనపు ఫీల్డులు, ఖాతా మార్పులు కలిసి సేవ్ అవుతాయి.
- ఇప్పటికే రికార్డులున్న Neon లో ప్రారంభ మైగ్రేషన్ నేరుగా అమలు చేయకూడదు. ముందుగా సరైన ప్రాజెక్ట్, బ్రాంచ్, బ్యాకప్, రీస్టోర్ ధృవీకరించాలి. క్లోన్‌లో migration history మరియు అసలు స్కీమా పోల్చాలి. ఇప్పటికే పూర్తిగా ఉన్న దశలను మాత్రమే applied గా గుర్తించాలి. పాక్షికంగా ఉన్న దశలకు అవసరమైన మార్పులు మాత్రమే చేయాలి. కొత్త ఇండెక్స్, డిఫాల్ట్, ప్రొఫైల్ కాలమ్స్ వచ్చాయో, రికార్డుల లెక్కలు, ఫైల్ సైజులు అలాగే ఉన్నాయో చూసి విడుదల చేయాలి. reset లేదా force push అవసరం లేదు.

## 4. రిపోర్టులు, గణాంకాలు, మీడియా

- 150 రికార్డులతో ఆగిపోయే బదులు స్థిరమైన క్రమంలో బ్యాచ్‌లుగా చదివి ఫిల్టర్లు వర్తిస్తాయి. పాత క్లయింట్‌కు మొత్తం జాబితా వస్తుంది. page, limit వాడితే X-Has-More హెడర్ వస్తుంది. పూర్తి జాబితాకు మెమరీ ఖర్చు ఇంకా ఉంటుంది.
- కాల్ గణాంకాలు ఎంచుకున్న తేదీ, రిపోర్టుల పరిధిలో లెక్కిస్తాయి. వీడియో range కోసం అడిగిన బైట్లు మాత్రమే డేటాబేస్ నుంచి వస్తాయి.

## 5. కాల్స్, నోటిఫికేషన్లు, మొబైల్

- తెలియని కాల్ ఫలితం completed గా నమోదు కాదు. ఆలస్యంగా వచ్చిన డ్యురేషన్, కాల్ లాక్ కలిసి సేవ్ అవుతాయి. పంపిన ఫోన్లకు మళ్లీ పంపకుండా తాత్కాలికంగా విఫలమైన టోకెన్లకు రీట్రై ఉంటుంది.
- ఇన్‌బాక్స్ కౌంట్ మొదటి 40 సందేశాలకు పరిమితం కాదు. ఫోన్ రిజిస్ట్రేషన్‌కు సర్వర్ నిర్ధారణ, పరిమిత రీట్రై, లాగౌట్ వద్ద పెండింగ్ రీట్రై నిలిపివేత ఉన్నాయి.
- Vercel క్రాన్ ఉదయం 08:00 IST కి సెటప్ చేశాం. విడుదలలో CRON_SECRET సెట్ చేయాలి. నిజమైన కాల్స్, పుష్, క్రాన్ పంపలేదు. iOS లో FirebaseCore మరియు FirebaseMessaging ఉత్పత్తులు App target కు జోడించాలి. సరైన GoogleService-Info.plist, Push Notifications entitlement, APNs key మరియు సైనింగ్ అవసరం. ఇవి ఉన్నప్పుడు మాత్రమే కొత్త Swift callback FCM token ఇస్తుంది. ఫిజికల్ పరికరాలపై లాగిన్, లాగౌట్, ఖాతా మార్పు, ట్యాప్ రూటింగ్ పరీక్షలు మిగిలాయి.

## 6. క్యాలెండర్, ఫారమ్‌లు, డ్యాష్‌బోర్డ్

- ఊరి పేర్లు, గ్రిడ్, స్టైలింగ్ అలాగే ఉంచాం. IST తేదీ మార్పు, అసాధ్యమైన తేదీలు, వారం ముందుకు వెనక్కి వెళ్లడం, అడ్మిన్ రిపోర్ట్ లింక్ సరిచేసాం. కోఆర్డినేటర్‌కు అడ్మిన్ ఎడిట్ కంట్రోల్స్ దాచాం.
- సేవ్ కాని ఫారమ్ దశ మార్చే ముందు హెచ్చరిక, సర్వర్ వాలిడేషన్ వివరాలు చూపించే మార్పులు ఉన్నాయి. పాత డ్యాష్‌బోర్డ్ రిక్వెస్టు కొత్త ఫలితాలను మార్చకుండా చెక్ ఉంది.

## 7. పరీక్షలు మరియు పరిమితులు

- npm test లో 14 పరీక్షలు. TypeScript, ESLint, Prisma validate, Next production build, Android offline debug build పరీక్షించాం. iOS ప్లగిన్ sync పూర్తి. Swift syntax చెక్ పూర్తి Xcode build కి సమానం కాదు.
- scripts/isolated-workflow.ts పరీక్ష కేవలం తాత్కాలిక స్థానిక PostgreSQL కోసం. ఒకేసారి నంబర్లు, డ్రాఫ్టులు, విఫలమైన లావాదేవీ, మీడియా range, అసలు ఫైల్ నిల్వ, కాల్ వివరాలు, రద్దయిన మీటింగ్ సేవ్ నిరోధం పరీక్షించాం. కొత్త డేటాబేస్‌కు స్కీమా తేడా లేదు.
- అన్ని రోల్స్‌లో పూర్తి బ్రౌజర్, మొబైల్ స్క్రీన్ పోలికలు, ప్రొడక్షన్ డేటా మైగ్రేషన్, బయటి సర్వీసుల డెలివరీ ఇంకా ధృవీకరించలేదు. మూడు అసలు రిపోర్టుల పూర్తి పాఠాలు ఒకేచోట అందుబాటులో లేనందున ప్రతి పంక్తిని వేరుగా సరిపోల్చిన జాబితా కాదు.

## ఈ దశలో మారిన ఫైళ్లు

- `.env.example`
- `ios/App/App/AppDelegate.swift`
- `ios/App/CapApp-SPM/Package.swift`
- `prisma/migrations/20261201_initial/migration.sql`
- `prisma/migrations/20261224_booking_index/migration.sql`
- `prisma/schema.prisma`
- `scripts/isolated-workflow.ts`
- `scripts/regression-tests.ts`
- `src/app/admin/dashboard/page.tsx`
- `src/app/admin/meetings/page.tsx`
- `src/app/api/admin/bookings/[id]/route.ts`
- `src/app/api/admin/bookings/route.ts`
- `src/app/api/calls/sync/route.ts`
- `src/app/api/confirmations/[id]/route.ts`
- `src/app/api/media/file/[id]/route.ts`
- `src/app/api/media/upload/route.ts`
- `src/app/api/meetings/[id]/attachments/[attachmentId]/route.ts`
- `src/app/api/meetings/[id]/forward/route.ts`
- `src/app/api/meetings/route.ts`
- `src/app/api/notifications/devices/route.ts`
- `src/app/api/notifications/reminders/route.ts`
- `src/app/api/notifications/route.ts`
- `src/app/api/reports/[id]/review/route.ts`
- `src/app/api/reports/[id]/route.ts`
- `src/app/api/reports/[id]/submit/route.ts`
- `src/app/api/reports/after-meeting/route.ts`
- `src/app/api/reports/attendance/route.ts`
- `src/app/api/reports/route.ts`
- `src/app/api/reports/verification/route.ts`
- `src/app/api/users/[id]/route.ts`
- `src/app/api/users/profile/route.ts`
- `src/app/api/webhooks/omnidimension/route.ts`
- `src/app/coordinator/dashboard/page.tsx`
- `src/app/login/page.tsx`
- `src/app/profile/page.tsx`
- `src/components/calendar/AddHoldSheet.tsx`
- `src/components/calendar/CompletedVerificationsCalendar.tsx`
- `src/components/calendar/DateDetailsSheet.tsx`
- `src/components/calendar/utils.ts`
- `src/components/documents/DocumentMediaGallery.tsx`
- `src/components/documents/DocumentVideoUploader.tsx`
- `src/components/forms/AttendanceForm.tsx`
- `src/components/forms/EvaluationForm.tsx`
- `src/components/forms/MeetingWorkspace.tsx`
- `src/components/forms/VerificationForm.tsx`
- `src/components/media-uploader.tsx`
- `src/components/shell/AppShell.tsx`
- `src/components/shell/NotificationCenter.tsx`
- `src/lib/analytics-engine.ts`
- `src/lib/booking-sync.ts`
- `src/lib/call-state.ts`
- `src/lib/form-schemas.ts`
- `src/lib/media-sync.ts`
- `src/lib/meeting-reference.ts`
- `src/lib/meeting-workflow.ts`
- `src/lib/native/native-notification-manager.ts`
- `src/lib/notifications/push-notification-service.ts`
- `src/lib/person-service.ts`
- `src/lib/report-state.ts`
- `src/lib/storage.ts`
- `src/store/ui-store.ts`
- `vercel.json`
