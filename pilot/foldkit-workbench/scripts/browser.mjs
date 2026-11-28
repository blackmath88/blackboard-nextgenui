/**
 * Browser launch options shared by the studio evidence scripts.
 *
 * Order: PW_EXECUTABLE (explicit binary) → PW_CHANNEL (explicit channel) →
 * a system Chromium when one exists (Linux hosts) → the Chrome channel (macOS).
 * Always headless; callers create fresh, synthetic contexts.
 */
import { existsSync } from 'node:fs'

const systemChromium = ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find((path) => existsSync(path))

export const launchOptions = () => {
  if (process.env.PW_EXECUTABLE) return { executablePath: process.env.PW_EXECUTABLE, headless: true }
  if (process.env.PW_CHANNEL) return { channel: process.env.PW_CHANNEL, headless: true }
  if (systemChromium) return { executablePath: systemChromium, headless: true }
  return { channel: 'chrome', headless: true }
}
