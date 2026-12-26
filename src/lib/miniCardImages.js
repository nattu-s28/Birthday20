// Shared ordered list of all mini-card photos (p36, p33, p23, p19 first, remaining shuffled)
// Vite deduplicates identical globbed assets so zero extra image bytes are added to the bundle.
const miniCardModules = import.meta.glob('../images/mini-cards/*.{jpeg,jpg,png,webp}', {
  eager: true,
  import: 'default',
})

const FIRST_FOUR_KEYS = ['p36', 'p33', 'p23', 'p19']

const byKey = Object.fromEntries(
  Object.entries(miniCardModules).map(([path, url]) => [
    path.match(/([^/\\]+)\.[^.]+$/)?.[1]?.toLowerCase() ?? path,
    url,
  ]),
)

function buildOrderedUrls() {
  const pinned = FIRST_FOUR_KEYS.map((key) => byKey[key]).filter(Boolean)
  const pinnedSet = new Set(FIRST_FOUR_KEYS)
  const rest = Object.entries(byKey)
    .filter(([key]) => !pinnedSet.has(key))
    .map(([, url]) => url)

  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = rest[i]
    rest[i] = rest[j]
    rest[j] = tmp
  }
  return [...pinned, ...rest]
}

export const MINI_CARD_URLS = buildOrderedUrls()
