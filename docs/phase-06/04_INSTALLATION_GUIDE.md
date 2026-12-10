# Installation and hosting

## Local production preview

```powershell
npm run build
npm run preview
```

Open the loopback preview and wait for **Настройки → Работа офлайн → Доступно офлайн**. `npm run dev` serves the editable app at `http://127.0.0.1:5173/`. Both addresses are local to the computer running the server. [Production preview](http://127.0.0.1:4173/)

## Android

1. Open the approved HTTPS app address in Chrome or another compatible Chromium browser.
2. In **Настройки**, choose **Установить приложение** when the browser offers it. Alternatively, open the browser menu and look for the install entry. The label varies by browser version, including **Установить приложение**, **Установить и создать ярлык** and **Добавить на главный экран**.
3. Launch SELECT from the Home Screen, return to **Работа офлайн** and confirm the content has finished downloading. [Chrome installation guide](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)

## iPhone

1. Open the approved HTTPS app address in Safari.
2. Open **Поделиться** and choose **На экран «Домой»**.
3. Enable **Открывать как веб-приложение** if Safari offers the switch. Tap **Добавить**.
4. Open SELECT from the Home Screen and wait for **Доступно офлайн** in **Настройки**. [Apple's Safari installation guide](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26)

## Private static hosting

Serve the complete `dist/` directory on an approved, reachable HTTPS origin with a certificate trusted by employee devices. Keep the scope's trailing slash, such as `/kitchen/`. Serve `sw.js` as JavaScript and `manifest.webmanifest` as a web app manifest at that same scope. App routes are URL fragments, so static hosting only needs the entry HTML and the actual files. A plain HTTP LAN IP does not provide the secure context required for normal phone installation.

Keep the release and its reviewed content within the approved access boundary. Repository visibility controls GitHub access. The static host needs its own access controls. Verify the app can load its same-origin assets through the chosen access layer, including the manifest fetch and service worker update. Hosting and physical installation are pending. [Physical-device test plan](05_PHYSICAL_DEVICE_TESTING.md)
