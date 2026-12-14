import { useState } from 'react'
import { isNativeApp } from '../native'
import { notifyState, showNotification, useInstallPrompt } from '../pwa'
import type { NotifyState } from '../pwa'
import { Icon } from './Icon'

/** Where the Android app file can be downloaded, once MyDeck is online (set at build time). */
const APK_URL = import.meta.env.VITE_APK_URL as string | undefined

export function PhoneSection() {
  const install = useInstallPrompt()
  const native = isNativeApp()
  return (
    <section id="phone" className="panel card in" style={{ ['--delay' as string]: '0.2s' }} aria-labelledby="phone-h">
      <h2 id="phone-h" className="panel__title">
        Phone and install
      </h2>
      {native ? (
        <p className="muted panel__text">You’re using the MyDeck Android app. Share anything to MyDeck from other apps and it lands in your Inbox.</p>
      ) : install.installed ? (
        <p className="muted panel__text">MyDeck is installed on this device.</p>
      ) : (
        <>
          <p className="muted panel__text">Install MyDeck like an app: it gets its own icon, opens in its own window, works offline for viewing, and on Android it shows up in the Share menu.</p>
          {install.canInstall ? (
            <button type="button" className="btn btn--primary panel__btn" onClick={() => void install.install()}>
              <Icon name="download" size={16} /> Install MyDeck on this device
            </button>
          ) : (
            <ul className="panel__steps">
              <li>Android (Chrome): open the ⋮ menu, then Install app.</li>
              <li>iPhone (Safari): tap Share, then Add to Home Screen.</li>
              <li>Laptop (Chrome or Edge): click the install icon at the right of the address bar.</li>
            </ul>
          )}
        </>
      )}
      {!native && (
        <p className="muted panel__text">
          <strong>Android app file (APK).</strong>{' '}
          {APK_URL ? (
            <a href={APK_URL} download>
              Download MyDeck for Android
            </a>
          ) : (
            'It works once MyDeck is online, so the download link appears here after that.'
          )}
        </p>
      )}
    </section>
  )
}

const NOTIFY_TEXT: Record<NotifyState, string> = {
  unsupported: 'This browser can’t show notifications. Reminders still pop up inside MyDeck while it’s open.',
  default: 'Get a notification when a task’s “Remind me” time comes.',
  granted: 'Notifications are on. Reminders ring while MyDeck is open or installed.',
  denied: 'Notifications are blocked for MyDeck. Allow them in your browser’s site settings, then come back. Reminders still pop up inside MyDeck.',
}

export function RemindersSection() {
  const [state, setState] = useState<NotifyState>(notifyState)
  const native = isNativeApp()

  async function turnOn() {
    const result = await Notification.requestPermission()
    setState(result as NotifyState)
    if (result === 'granted') void showNotification('Notifications are on', 'MyDeck will remind you about your tasks.')
  }

  return (
    <section className="panel card in" style={{ ['--delay' as string]: '0.24s' }} aria-labelledby="remind-h">
      <h2 id="remind-h" className="panel__title">
        Reminders
      </h2>
      <p className="muted panel__text">
        {native ? 'The Android app rings your reminders even when it’s closed. Allow notifications when your phone asks.' : NOTIFY_TEXT[state]}
      </p>
      {!native && state === 'default' && (
        <button type="button" className="btn btn--primary panel__btn" onClick={() => void turnOn()}>
          <Icon name="bell" size={16} /> Turn on notifications
        </button>
      )}
    </section>
  )
}
