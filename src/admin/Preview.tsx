import { useEffect, useRef, useState } from 'react'
import { Dialog, Tabs } from './ui'

type Size = 'mobile' | 'tablet' | 'desktop'
const WIDTH: Record<Size, number> = { mobile: 390, tablet: 820, desktop: 1360 }

/** Shows the real public page at a real device width, scaled down to fit. */
export function Preview({ src, onClose, title = 'معاينة قبل النشر' }: { src: string; onClose: () => void; title?: string }) {
  const [size, setSize] = useState<Size>(window.innerWidth < 700 ? 'mobile' : 'desktop')
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height }))
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const k = room.w ? Math.min(1, room.w / WIDTH[size]) : 1
  return (
    <Dialog title={title} size="wide" onClose={onClose}>
      <Tabs
        label="حجم الشاشة"
        value={size}
        onChange={setSize}
        tabs={[
          ['mobile', 'هاتف'],
          ['tablet', 'لوحي'],
          ['desktop', 'حاسوب'],
        ]}
      />
      <div className="a-preview" ref={box}>
        <div style={{ width: WIDTH[size] * k, height: room.h }}>
          <iframe
            title={title}
            src={src}
            // Escape must close the dialog even while focus is inside the previewed page.
            onLoad={(e) => e.currentTarget.contentWindow?.addEventListener('keydown', (k) => k.key === 'Escape' && onClose())}
            style={{ width: WIDTH[size], height: room.h / k, transform: `scale(${k})` }}
          />
        </div>
      </div>
    </Dialog>
  )
}
