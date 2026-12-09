import { GlassInput } from './vendor/liquid-glass/glass-input.tsx'
import type { GlassInputProps } from './vendor/liquid-glass/glass-input.tsx'

const fieldOptics = { shadow: 0.34, shadowSoftness: 0.85, shadowOffset: 0.55 }

export function PlannerInput(props: Omit<GlassInputProps, 'size' | 'material' | 'className' | 'clearable' | 'optics'>) {
  return <GlassInput {...props} size="lg" material="tinted" className="planner-input" clearable={false} optics={fieldOptics} />
}
