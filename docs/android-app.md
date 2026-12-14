# MyDeck on your phone

There are two ways, both free.

## 1. Install the web app (no download needed)

Once MyDeck is online, open it in Chrome on your phone, tap the ⋮ menu, then
**Install app**. You get a MyDeck icon, it opens full screen, you can view your
things offline, and **MyDeck appears in the Share menu** of other apps (links,
text, photos and files).

## 2. The Android app file (APK)

The APK is a small wrapper that opens your online MyDeck. It also:

- shows up in other apps' Share menu (links and text),
- rings task reminders even when MyDeck is closed.

It needs MyDeck to be online first, because a phone can't reach your laptop.

### Build it on GitHub (nothing to install)

1. Put this project on GitHub (free).
2. Open the repository's **Actions** tab, pick **Build Android APK**, press
   **Run workflow** and type your MyDeck address.
3. When it finishes (about 5 minutes), download **MyDeck-android** from the run's
   Artifacts, unzip it, and open `app-debug.apk` on your phone. Android asks
   once to allow installing apps from that source.

### Or build it on this laptop

Needs the Android SDK (a free download of about 1 to 2 GB, e.g. via Android
Studio). Then, in `frontend`:

```powershell
$env:MYDECK_URL = "https://your-mydeck-address"
npm run android:apk
```

The file is `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

### Logging in inside the app

Email and password, and GitHub, work inside the app. Google doesn't allow its
login inside other apps, so for a Google account, use the installed web app
(way 1) or set a password for your account first.
