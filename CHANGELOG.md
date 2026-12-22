# Changelog

## 1.15.0 (2026-12-22)

- **All 28 kuih rebuilt in 3D.** Each one is a newly sculpted model, with details you can see up close: grated coconut, rice grains, pastry crimps, leaf folds and cake crumb. They have rounded arms and legs that bend, hands, shoes, and glossy 3D eyes and smiles.
- **Every stretch refitted.** Arms go around each kuih's own shape and stay below its smile, in all 13 stretches and when drinking water.
- **Festive outfits refitted.** Hats sit on each kuih's head and clothes follow its shape. For Merdeka, your kuih holds the flag up high.
- The phone app's pictures use the new kuih too.
- Classic 2D is unchanged: turn off **3D kuih** in Settings, and PCs without 3D graphics still get the flat drawings.
- **PCs without 3D graphics really do keep the flat drawings.** On Windows, Lapis could draw 3D kuih with the processor instead, which is slow and uses more battery. It now checks for this.
- **3D kuih can be turned back on.** After turning off **3D kuih** and restarting Lapis, the switch was missing from Settings > Display. It now always shows on PCs that can draw 3D.
- **Easier to read.** Day numbers on the month calendar now stand out on every shade, in Light and Dark mode, and the text on pink buttons is easier to read in Dark mode.
- **Keyboard use.** Lapis no longer loses the button you're on when the 3D kuih finish loading, when you switch 3D kuih or the language, when you turn a stretch on or off, or when you choose **Different stretch**.

## 1.14.0 (2026-11-15)

- **3D kuih.** All 28 kuih are now 3D characters everywhere they appear: the reminder pop-up, the desktop widget, the Today page, the collection and the stretch cards. Round kuih are real shapes (Onde-onde and Ladoo are balls, Kuih Celorot is a cone, Kuih Koci a pyramid, Kuih Cincin a ring you can see through), pastries like Karipap are puffed up, and flat cakes like Kuih Lapis are thick slabs. Each one keeps its own artwork, golden look, moods and props, and still acts out every stretch. Festive hats are 3D too (songkok, CNY cap, jasmine garland, siga, hornbill feathers, Merdeka headband, Santa hat and the late-night nightcap), and each kuih has a plain back in its own colours. The easter-egg dance is 3D too: your kuih turns to each side with the music and twirls every few beats, and the kuih raining down tumble as they fall. **Drag any kuih to turn it, or flick it to make it spin**; it slows down and turns back to face you. Dragging never counts as a click, so it won't pick a kuih or start a stretch. Prefer the old look? Turn off **3D kuih** in Settings > Display. PCs that can't draw 3D graphics keep the flat drawings automatically. The tray icon stays flat.
- **3D kuih, continued.** Each stretch is now shown from the angle that makes it clearest: from the side for chin tucks (sliding back for real), a true turn of the body for the seated twist, three-quarter views for thoracic extension, the walkaround and the leg and calf raises. The water glass, the flag and the festive props (ketupat, mandarin orange, diya lamp and present) are 3D and turn with your kuih. Your kuih on the desktop widget and the Today page looks towards your mouse.
- **Easier on your battery.** While your laptop runs on battery, kuih stop their idle breathing, bobbing and blinking (they still move for reminders, stretches and when you drag them), and the widget stops following the mouse.
- **Faster to start.** The 3D library loads only when a window shows a 3D kuih, and never with Classic 2D or on a PC without 3D graphics.
- **Your kuih acts out every stretch.** Chin tucks, neck side stretch, thoracic extension, seated twist and wrist stretch now move too. A kuih has no neck or wrists, so it uses its whole body: it slides back for chin tucks, tilts each way for the neck, lifts tall with hands behind its head, turns each way for the twist, and pulls back each hand in turn for the wrist stretch.
- **Send feedback.** Settings > About has a button that opens a short form on GitHub in your browser, with only your Lapis and Windows version filled in. Lapis itself sends nothing; you see everything before you submit (a free GitHub account is needed).

## 1.13.0 (2026-11-11)

- **Choose your stretches.** On the Stretches page, each stretch has a switch. Turn off any you can't or shouldn't do and Lapis leaves it out of your reminders, the "coming up" list and the "different stretch" button. At least one stretch always stays on. You can still click a switched-off stretch to do it now.
- **Four new stretches:** deep breathing, arm circles, seated leg raise and calf raises, with "How to" steps in every language. Your kuih acts out all four on the reminder card. The "Try 9 different stretches" and "9 different stretches in one day" kuih goals now count any nine of the thirteen.
- **Chinese (Simplified) and Tamil.** Every screen, reminder, tray menu, stretch and kuih description now also comes in 中文 and தமிழ். Choose in Settings > Display, or on the welcome screen. They were translated with AI help and haven't yet been checked by a native speaker; corrections are welcome as GitHub issues.
- **Accessibility.** Automatic accessibility scans (axe) of every page in Light and Dark now run with the tests. Fixed tab buttons announced with the wrong attributes, the water-glass row having no role, and low-contrast text on the month calendar, the kuih origin tag and the working-day buttons in Dark mode. Keyboard-only use of the sidebar and the stretch switches is tested, and every switch has a spoken name.
- **Microsoft Store copy only:** once, after 50 stretches and a 5-day streak, Lapis asks whether you'd like to rate it. **Rate in the Store** opens the Store's review page; **No thanks** closes it. Either way it never asks again. The GitHub installer and portable copies never ask.
- Tests: the click-through tests now cover choosing stretches, switching language, the rating question and the accessibility scans (10 tests on top of the 43 unit tests).

## 1.12.0 (2026-11-10)

- **Watch and copy.** On the reminder card, your kuih now acts out shoulder rolls, stand and reach, the walkaround and the 20-20-20 eye break, and the shoulder roll and stand-and-reach instructions are shorter. Stretches a kuih body can't show accurately (chin tucks, neck, thoracic, twist, wrist) keep their picture and text. The kuih stays still if Windows is set to show fewer animations.
- **Welcome screen:** the language, kuih and settings choices on the first-launch welcome screen can be clicked again. They had stopped responding, so every new user started with the defaults. A new automatic test guards against this coming back.
- **Malay:** the end-of-day goodbye now says "Balik rumah!" (time to go home) instead of "Balik kerja!", which could read as "back to work".

## 1.11.3 (2026-10-17)

- Groundwork for a Microsoft Store version. A copy installed from the Store gets its updates from the Store and starts with Windows through Windows' own Startup settings, so it never checks GitHub for updates and makes no internet connections at all. Nothing changes for the regular download.

## 1.11.2 (2026-10-17)

Security and privacy review of everything added since 1.5.1.
- **Reset my data now also deletes the daily backup copy**, so none of the old history stays on your PC.
- The uninstaller double-checks the Lapis data folder can be found before removing it.
- SECURITY.md describes the backup file, the uninstall question, the widget's full-screen check and the idle check.

## 1.11.1 (2026-10-16)

- One of the secret codes can now be switched off again by entering it a second time.

## 1.11.0 (2026-10-16)

- **Safer saving.** Lapis now writes your progress to a temporary file and swaps it in, so a power cut mid-save can't break it. It also keeps a daily backup (`state.bak.json`) and, if the main file ever can't be read, picks up from the backup and tells you.
- **The uninstaller asks** whether to remove your Lapis data as well (No keeps it for a reinstall). It never asks during updates.
- **Lighter.** Closing the Lapis window now unloads it to free memory; reminders, the widget and the tray keep running, and the window reopens from the tray. When Lapis starts with Windows, the window isn't loaded until you open it.
- **Smaller install.** Only the English and Malay interface files from Chromium are included.
- **Settings in four tabs:** Reminders, Health (daily goal, water, Ramadan), Display (language, text size, theme, widget, kuih collection) and About.
- **Fresher welcome.** First-time setup now has a "Your working day" step for working hours, lunch and water reminders.
- Fixed: the "What's new" card could show an empty list after an update that had nothing new to list.

## 1.10.0 (2026-10-16)

- **8 new kuih, 28 in all.** Malay: Kuih Koci, Putu Piring, Tepung Pelita and Kuih Ketayap. Chinese & Nyonya: Apam Balik and Kuih Talam. Indian: Mysore Pak. Sabah & Sarawak: Kuih Jala. Each has its own unlock rule, and any your history already earns are unlocked straight away.
- **New unlock rules:** reach your water goal on 5 days (Apam Balik), reach your daily goal on 10 days (Kuih Koci), up to 1,000 stretches in total (Kuih Jala).
- Every new kuih works with all the poses, festive outfits, moods, dances and the golden easter egg.

## 1.9.0 (2026-10-16)

- **Streak saver** (on by default). One missed working day a week no longer breaks your streak; the streak just doesn't grow that day. Progress shows whether this week's saver is still ready.
- **Kuih moods.** While you wait for the next stretch, your kuih stands proud with hands on hips once you reach your daily goal, looks sleepy after you snooze, and looks a little sad after three skipped reminders in a row, with a gentle "Just one?" on Today.
- **Bigger text.** Choose Normal, Large or Larger in Settings. The main window, the reminder card and the desktop widget all grow to fit.

## 1.8.0 (2026-10-16)

- **Pause for a while.** Pause for 30 minutes, 1 hour, 2 hours, until tomorrow, or until you resume, from the tray menu, the widget or the sidebar. Lapis shows when reminders come back on and resumes by itself.
- **Countdown ring on the tray icon.** A ring around your kuih fills as the next stretch gets closer (can be turned off in Settings).
- **The widget hides itself while an app is full screen or presenting**, so it never shows up on a projector (on by default).
- **Chime sound and volume.** Choose Bell, Marimba, Soft or Pop, set the volume, and try it with Test. The volume also applies to the dance songs.
- **Light or Dark mode**, or follow Windows, in Settings.
- **"What's new" card** after each update, listing what changed since the version you last used.
- **Resting screen.** Outside working hours, Today shows a single "Stretch anyway" button instead of the usual buttons.
- **Month numbers** beside the Progress calendar: total, days at your goal, average per working day and your best day.
- **Reset my data** in Settings clears your history, collected kuih and badges (it asks twice). Your settings stay.
- Behind the scenes: automatic tests (dates, festivals, Ramadan, streaks, translations, saved settings and every kuih drawing) now run before every release, and a release is never published if any fail.

## 1.7.1 (2026-10-16)

- A few new surprises for the curious: something rare and shiny, a Friday afternoon tradition, and a kuih that thinks you should be in bed. The secret code box has more to give, too.
- The secret code box on Your kuih now stays visible even after you've collected every kuih.

## 1.7.0 (2026-10-16)

- **Time away counts as a break.** Stepping away for 5 minutes, or locking your PC for a minute or more, now also clears a reminder that was waiting for you, and Lapis says "Welcome back" with how long you were away. The reminder no longer chimes again while you're away.
- **Ramadan mode** (on by default). During the fasting month, water reminders pause and the 2-minute walkaround (which ends with a drink) is left out of the cycle until Hari Raya. Today shows which day of Ramadan it is.
- **Balik kerja wrap-up** (on by default). When your working hours end and you're still at the PC, your kuih waves goodbye with today's stretches, glasses and streak. On the day of the Friday summary, the summary says goodbye instead.
- **More festive outfits:** Merdeka (31 August) and Malaysia Day (16 September), with a striped headband, a blue top with a gold sash and the Jalur Gemilang, and Christmas (25 December), with a Santa hat and a present.
- **Month calendar** on Progress, for both stretches and water. Each day is shaded by how close it got to your goal; go back up to 12 months.

## 1.6.2 (2026-10-16)

- Progress is split into two tabs, **Stretches** and **Water**, so each shows only its own numbers and 7-day chart. "See progress" on Today's Daily goal tile opens Stretches; on the Water tile it opens Water.

## 1.6.1 (2026-10-16)

- Sidebar order is now Today, Progress, Stretches, Your kuih, Settings.
- Settings tidied into fewer, grouped cards in two balanced columns: Reminders, Working hours, Meetings and breaks on the left; Daily goal, Water, Kuih collection, Display and language on the right; About and updates along the bottom.
- Progress now shows water too: glasses today, the daily average and days at your goal, with a 7-day chart. The Water tile on Today has a "See progress" link straight to it.
- The kuih in the sidebar responds to taps, just like the one on Today.

## 1.6.0 (2026-10-16)

- **Working hours.** Reminders only on your working days and hours (Monday to Friday, 9:00 am to 6:00 pm by default), with lunch (1:00 to 2:00 pm) skipped. Outside them Lapis rests and the widget shows when it's back. All of it can be changed in Settings.
- **Quiet in meetings and presentations.** While an app is full screen or presenting, or Windows Do not disturb is on, the reminder waits and comes 2 minutes after you're done. No microphone or camera checks.
- **Water reminders.** Every hour (you choose), your kuih holds up a glass of water; "Done, I drank" counts it toward your 8 glasses a day. New artwork of every kuih holding and drinking a glass.
- **Daily goal** of 8 stretches (you choose), shown on Today and the widget, and a **Friday summary** of your week 30 minutes before the end of your last working day.
- **Kuih collection.** New users start with Kuih Lapis, Ang Ku Kueh, Murukku and Kek Lapis Sarawak and unlock the other 16 by stretching, with each kuih's rule and progress shown on Your kuih. Existing users keep what their history has already earned and the kuih they use now. Turn off Collect kuih in Settings to have all 20 at once. There's also a place to enter a secret code.
- **Festive outfits.** For Hari Raya Aidilfitri, Chinese New Year, Deepavali, Pesta Kaamatan and Hari Gawai, every kuih wears that festival's traditional outfit for the 4 days before and on the day itself.
- **Bahasa Melayu.** Choose English or Bahasa Melayu on the welcome screen or in Settings; every screen, reminder, the tray menu and notifications follow it.
- Streaks now count working days where you reach your daily goal; days off don't break them.

## 1.5.2 (2026-10-16)

- **The countdown carries on after a quick restart.** If Lapis is back within 5 minutes (after "Restart to update", or quitting and reopening), it picks up the countdown where it left off instead of starting a fresh 20 minutes. After a longer break, such as overnight, it still starts fresh.
- If a stretch was already due, it pops up again right after the restart.
- Updating from the tray menu while the Lapis window is closed no longer opens the window afterwards.

## 1.5.1 (2026-10-16)

Security hardening. Nothing changes in how Lapis looks or works, and your settings and history are kept.

- Updated Electron to 44.8.0 for the latest Chromium security fixes.
- The app's pages now load from a private `lapis://app/` address that serves only Lapis's own files, instead of `file://`.
- Every browser permission (camera, microphone, location, notifications...) is denied, and windows can't navigate away, open new windows, embed webviews or download files.
- The main process only accepts messages from Lapis's own pages, and the saved settings file is checked field by field when it's loaded.
- Tighter Content Security Policy: no network requests, plugins, frames or workers from the pages.
- Electron fuses: Lapis.exe can no longer be run as Node.js or opened for debugging with `--inspect` or `NODE_OPTIONS`; the installer also checks the integrity of its app files.
- Release pipeline: least-privilege tokens, actions pinned to exact commits, a Windows start-up check before publishing, and Dependabot for security updates.
- Added SECURITY.md.

## 1.5.0 (2026-10-16)

- The surprise hidden in your kuih now has four versions, one for each kuih group: Malay, Chinese & Nyonya, Indian, and Sabah & Sarawak. Try a different kuih to find them all.

## 1.4.0 (2026-10-16)

- A little surprise is hidden in your kuih. Be quick with it.
- Clicking your kuih on the Today timer or the desktop widget now gives it a small squish.

## 1.3.0 (2026-10-16)

- **New main window:** a sidebar with five pages instead of one long scrolling screen.
  - **Today:** countdown, the next stretch, today's tally with the week chart, and the next four stretches coming up.
  - **Stretches:** all nine stretches with how to do them; click one to do it now.
  - **Your kuih:** the 20-kuih picker with a large preview of your choice.
  - **Progress:** today, last 7 days, best day and your streak, plus today's stretches by type.
  - **Settings:** grouped into Reminders, Alerts, Desktop, When you step away, Updates and About.
- Reminder status and Pause live in the sidebar; Today shows a red dot when a stretch is waiting.
- **First-launch setup** for new installs: welcome, pick your kuih, choose how often, done. Existing users skip it; Settings > About > "Show the welcome again" reopens it.
- Narrow windows collapse the sidebar to icons.

## 1.2.0 (2026-10-16)

- **Your kuih:** pick your stretch buddy from 20 Malaysian kuih in four groups: Malay (Kuih Lapis, Onde-onde, Seri Muka, Karipap, Kuih Bahulu), Chinese & Nyonya (Ang Ku Kueh, Kuih Kapit, Huat Kueh, Kuih Bulan, Tart Nenas), Indian (Murukku, Ladoo, Putu Mayam, Vadai, Jalebi) and Sabah & Sarawak (Kek Lapis Sarawak, Kuih Celorot, Pinjaram, Kuih Cincin, Hinompuka).
- Your kuih appears on the reminder card, the desktop widget, the main window, the stretch list and the tray icon. Every kuih does every stretch.
- Kuih Lapis stays the default; your choice is saved with your settings.

## 1.1.0 (2026-10-16)

- New installer, `Lapis-Setup-<version>.exe`: per-user, no admin rights, Start menu entry and a proper uninstall.
- Installed copies update themselves: Lapis checks when it starts and once a day, downloads in the background, then shows **Restart to update** (in the window, the tray menu and a Windows notification). Ignored updates install the next time you quit.
- **Update automatically** is on by default and replaces the old "Check for updates" switch. **Check now** still checks on demand.
- The portable zip is still available; it shows a Download link when a new version is out.
- Release workflow builds the installer on Windows and refuses to publish if the tag doesn't match `package.json`.

## 1.0.3 (2026-10-16)

- Optional update check, off by default: Settings > Check for updates, or Check now. Shows a Download button when a newer release is out; never downloads anything by itself.
- The current version is shown in Settings.

## 1.0.1 (2026-10-16)

- Released under the MIT licence; the licence now ships inside the app folder.
- `Lapis.exe` file details now show the app version.
- Release builds use current GitHub Actions versions.

## 1.0.0 (2026-10-16)

- First release: pop-up stretch reminders, desktop countdown widget, tray icon, nine desk stretches with how-to guides, daily and weekly tally, away-from-desk timer reset, and start with Windows.
