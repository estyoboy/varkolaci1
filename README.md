# Върколаци: мобилна игра с онлайн сървър

Играчите влизат с **име и код на стая**, без акаунт. Водещият създава стая, вижда всички роли, отбелязва отпадналите и рестартира партията със същия код. Дизайнът и текстовете са от `design/` (Screen-Spec.md, Role-Copy.json).

```
server/    сървър (Node.js 18+, без външни зависимости)
app/www/   клиентът (HTML/JS/CSS), същият за браузър и за приложение
app/       Capacitor обвивка за Android и iOS
design/    правила и спецификации от дизайн пакета
```

Как работи: сървърът раздава ролите на случаен принцип, така че играчите получават само своята. Обновяването е на живо през Server-Sent Events. Сървърът обслужва и клиента, така че играчите могат да играят и през браузър на `https://твоя-адрес/?code=ABCD`.

## 1. Пробвай локално (2 минути)

```
cd server
node test.js     # автоматична проверка на сървъра
node server.js   # http://localhost:3000
```
Отвори `http://localhost:3000` в няколко прозореца: един е водещ, останалите са играчи.

## 2. Пусни сървъра онлайн (Render, безплатно)

1. Качи цялата папка в нов GitHub репозиторий.
2. На render.com: **New → Blueprint** (или **Web Service**), избери репозиторията. Файловете `render.yaml` и `Dockerfile` са готови.
3. След няколко минути получаваш адрес като `https://varkolaci.onrender.com`. Провери `https://…/api/health`.

Бележки:
- Безплатният план на Render заспива след неактивност и първото отваряне може да отнеме около минута. Отвори адреса няколко минути преди игра. Платен план го държи буден.
- Стаите са в паметта. Ако сървърът се рестартира, стаите се губят и се създава нова. Стая без активност се изтрива след 12 часа.
- Работи и на Railway, Fly.io или всеки VPS с `node server/server.js` (порт от променливата `PORT`). Нужен е HTTPS.

## 3. Android APK за тест

Най-лесно, без да инсталираш нищо на компютъра:
1. В GitHub репозиторията: **Settings → Secrets and variables → Actions → Variables → New variable**: `SERVER_URL` = адресът от стъпка 2 (без `/` накрая).
2. **Actions → Android APK → Run workflow**.
3. След ~5 минути свали `varkolaci-debug-apk` от Artifacts, разархивирай го и прати `app-debug.apk` на телефоните. Разреши „инсталиране от неизвестни източници“.

Локално (нужни са Node, JDK 17 и Android Studio):
```
# в app/www/config.js сложи: window.SERVER_URL = 'https://твоя-адрес';
cd app
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug   # APK: app/build/outputs/apk/debug/app-debug.apk
```
Това е debug APK само за тест. За Google Play ти трябва подписан release (AAB) и акаунт за разработчик.

## 4. iPhone и TestFlight

Нужни са: **Apple Developer Program** (99 $/год.) и **Mac с Xcode**. Без Mac може да ползваш облачна сборка (Codemagic, Xcode Cloud).

1. В `app/www/config.js` сложи адреса на сървъра.
2. На Mac: `cd app && npm install && npx cap add ios && npx cap sync ios && npx cap open ios`
3. В Xcode: цел **App → Signing & Capabilities** → избери своя Team. Bundle Identifier е `bg.varkolaci.app` (смени го, ако е зает).
4. На developer.apple.com / App Store Connect: **My Apps → +** → New App със същия Bundle ID.
5. В Xcode: устройство **Any iOS Device** → **Product → Archive** → **Distribute App → App Store Connect → Upload**.
6. В App Store Connect → **TestFlight**: след обработка (10–30 мин.) добави тестери по имейл или публичен линк. Те инсталират приложението от приложението TestFlight.

Иконата и началният екран са стандартните на Capacitor. Свои може да добавиш с `@capacitor/assets`.

## Какво е тествано

- Сървърът: автоматични проверки (`server/test.js`): създаване на стая, влизане, дублирани имена, раздаване, права на водещия, отбелязване и връщане, рестарт със същия код.
- Клиентът: в браузър (Chromium, размер на телефон) с водещ и 6 играча: влизане, QR код, настройка на роли, раздаване, задържане за показване на карта, отбелязване, нощен ред, рестарт и презареждане.
- **Не е тествано:** сборката на APK и iOS (тук няма Android SDK, Xcode и интернет). Стъпките са стандартни за Capacitor 6, но при първа сборка е възможно да има дребни грешки, които ще се виждат в лога на GitHub Actions.
