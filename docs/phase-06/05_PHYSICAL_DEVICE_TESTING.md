# Physical-device testing

Status pending for Android and iPhone. Use the approved private HTTPS staging URL with a device-trusted certificate. Run each checklist on a clean browser profile or device dedicated to the test and record the make, OS, browser version, deployment scope, app version and outcome.

| Step | Android | iPhone |
|---|---|---|
| Install from browser | Chrome install action or menu | Safari Share → На экран «Домой» → Открывать как веб-приложение when available |
| Open installed app | Launch the Home Screen icon | Launch the Home Screen icon |
| Prepare | Wait for **Доступно офлайн** | Wait for **Доступно офлайн** |
| Disconnect | Enable airplane mode, then close and reopen SELECT | Enable airplane mode, then close and reopen SELECT |
| Load fresh details | Search and open a recipe and product that were never individually visited. Verify photo, ingredients, quantities and steps. | Repeat the same offline workflow. |
| Check QR and PDF | Open an original QR and a previously unopened PDF. Try preview and open/download. | Repeat and record how Safari presents or saves the PDF. |
| Verify local data | Set a favourite and a larger text scale. Close and reopen SELECT. | Repeat the same checks. |
| Verify layout | Check keyboard search, rotation, bottom navigation, scrolling and QR framing. | Check safe areas, keyboard search, rotation, bottom navigation and document presentation. |
| Update | Reconnect. On a prepared staging update, choose **Обновить** and repeat the offline check. | Reconnect and repeat the same update check. |

Record which PDFs open inline or through the system viewer, which installation action the browser offered, and whether the favourite and text scale survived each restart and update. Browser emulation supports layout and resource tests. Device installation and system PDF presentation require this checklist.
