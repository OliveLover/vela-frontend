import { dotWave } from 'ldrs'
import { useThemeStore } from '../../../store/themeStore.ts'

dotWave.register()

export default function Spinner({ size = 40 }: { size?: number }) {
  const { theme } = useThemeStore()
  const color = theme === 'dark' ? '#c7d2fe' : '#4338ca'

  return (
    // @ts-expect-error — ldrs custom element
    <l-dot-wave size={size} speed="1.3" color={color} />
  )
}
