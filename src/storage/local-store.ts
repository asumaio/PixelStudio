/** JSON values in localStorage. */

export const store = {
  get(k: string) {
    try {
      return JSON.parse(localStorage[`ps_${k}`])
    } catch {
      return null
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage[`ps_${k}`] = JSON.stringify(v)
    } catch {}
  },
}
