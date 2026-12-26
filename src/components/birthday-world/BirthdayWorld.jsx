import { useEffect, useMemo } from 'react'
import { Stars } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { getResponsiveCameraProfile } from '../memory-gallery/MemoryGalleryConfig'
import { getGraphicsProfile } from '../../lib/graphicsProfile'
import { createWindUniforms, useWindField } from '../TulipWind'
import CelebrationArea from './CelebrationArea'
import DecoratedBridge from './DecoratedBridge'
import Fireflies from './Fireflies'
import FlowerPark from './FlowerPark'
import PetalRain from './PetalRain'
import SerialLightTunnel from './SerialLightTunnel'
import TunnelPhotoCards from './TunnelPhotoCards'
import Waterway from './Waterway'

function NightMoon() {
  return (
    <group position={[42, 46, -155]}>
      <mesh>
        <sphereGeometry args={[6.2, 24, 18]} />
        <meshBasicMaterial color="#eef3ff" toneMapped={false} />
      </mesh>
      <mesh scale={1.55}>
        <sphereGeometry args={[6.2, 20, 14]} />
        <meshBasicMaterial color="#7da2e0" transparent opacity={0.14} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function BirthdayWorld({ mobile, welcomeStarted, onReady, onGiftSelect, onBalloonKiss, onCakeClick, onLetterClick }) {
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const profile = useMemo(() => getResponsiveCameraProfile(width, height), [width, height])
  const gfx = getGraphicsProfile(mobile)
  const windUniforms = useMemo(createWindUniforms, [])
  useWindField(windUniforms)

  useEffect(() => {
    onReady?.()
  }, [onReady])

  return (
    <>
      <Stars
        radius={190}
        depth={70}
        count={gfx.stars}
        factor={mobile ? 3.5 : 4.2}
        saturation={0.25}
        fade
        speed={0.4}
      />
      <NightMoon />
      <group position={[0, 0, profile.endZ]}>
        <FlowerPark mobile={mobile} windUniforms={windUniforms} />
        <Waterway mobile={mobile} />
        <DecoratedBridge mobile={mobile} />
        <SerialLightTunnel mobile={mobile} />
        <TunnelPhotoCards mobile={mobile} windUniforms={windUniforms} />
        <CelebrationArea mobile={mobile} welcomeStarted={welcomeStarted} windUniforms={windUniforms} onGiftSelect={onGiftSelect} onBalloonKiss={onBalloonKiss} onCakeClick={onCakeClick} onLetterClick={onLetterClick} />
        <PetalRain mobile={mobile} welcomeStarted={welcomeStarted} windUniforms={windUniforms} />
        <Fireflies mobile={mobile} />
      </group>
    </>
  )
}
