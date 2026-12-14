import type { CapacitorConfig } from '@capacitor/cli'

// The Android app opens your online MyDeck (same login, same data, always the
// latest version). Set MYDECK_URL to its address before `npx cap sync android`,
// e.g. MYDECK_URL=https://my-mydeck.netlify.app
const url = process.env.MYDECK_URL

const config: CapacitorConfig = {
  appId: 'app.mydeck.personal',
  appName: 'MyDeck',
  webDir: 'dist',
  server: url
    ? {
        url,
        androidScheme: 'https',
        // GitHub login pages open inside the app; other sites open in the browser.
        allowNavigation: ['github.com', '*.github.com'],
      }
    : undefined,
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_mydeck',
      iconColor: '#FF5A4E',
    },
  },
}

export default config
