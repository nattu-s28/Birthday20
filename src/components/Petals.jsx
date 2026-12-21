import { useMemo } from 'react'
import Scatter from './Scatter'
import { rng, pick, DIM } from '../lib/utils'

export default function Petals({ mobile }) {
  const items = useMemo(() => {
    const r = rng(21)
    const cols = ['#f1c4c8', '#e8a5b0', '#f6e3d3', '#fff1e2', '#d98fa0']
    const n = mobile ? 120 : 280
    return Array.from({ length: n }, () => {
      // denser at the entrance and around the table, sparse in between
      const u = r()
      const z = u < 0.3 ? -r() * 10 : u < 0.6 ? -(44 + r() * 12) : -r() * (DIM.L - 4)
      const sc = 0.05 + r() * 0.04
      return { p: [(r() - 0.5) * 4.6, 0.012, z], s: [sc, sc * 1.5, 1], r: [-Math.PI / 2 + (r() - 0.5) * 0.25, 0, r() * 6.28], c: pick(r, cols) }
    })
  }, [mobile])
  return (
    <Scatter items={items} roughness={0.55}>
      <circleGeometry args={[1, 7]} />
    </Scatter>
  )
}
