import { ThemeProvider } from './theme/ThemeProvider'

export default function App() {
  return (
    <ThemeProvider>
      <main style={{ padding: 40 }}>
        <h1 className="display">
          My<span className="accent">Deck</span>
        </h1>
      </main>
    </ThemeProvider>
  )
}
