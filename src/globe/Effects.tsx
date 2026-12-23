import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { QUALITY } from '../core/quality'
import { useApp } from '../core/store'

/**
 * Low: không composer, renderer tự tone map (ACES, đặt ở Canvas).
 * Medium/high: composer; tone mapping đúng một lần ở cuối (composer tự đặt tone mapping của
 * renderer về None khi đang chạy nên không bị làm hai lần).
 */
export function Effects() {
  const quality = useApp((s) => s.quality)
  const preset = QUALITY[quality]
  if (!preset.bloom) return null
  return (
    <EffectComposer key={preset.multisampling} multisampling={preset.multisampling}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.15} intensity={0.85} radius={0.72} />
      <Vignette offset={0.32} darkness={0.5} eskil={false} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
