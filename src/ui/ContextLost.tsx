import { useEffect, useRef } from 'react'
import { useApp } from '../core/store'

/** Hiện khi trình duyệt thu hồi ngữ cảnh WebGL: cảnh 3D đã mất, chỉ còn cách tải lại. */
export function ContextLost() {
  const lost = useApp((s) => s.contextLost)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (lost) btn.current?.focus({ preventScroll: true })
  }, [lost])
  if (!lost) return null
  return (
    <div className="ctxlost" role="alertdialog" aria-modal="true" aria-labelledby="ctx-title" aria-describedby="ctx-desc">
      <div className="ctxlost-card">
        <h2 id="ctx-title">Cảnh 3D tạm dừng</h2>
        <p id="ctx-desc">Thiết bị vừa thu hồi bộ nhớ đồ họa, thường do chuyển sang ứng dụng khác hoặc máy đang quá tải. Bấm tải lại để tiếp tục.</p>
        <button ref={btn} type="button" className="btn primary" onClick={() => location.reload()}>Tải lại</button>
      </div>
    </div>
  )
}
