import { useRef, useState, useEffect, useCallback } from 'react'

// ---- LERP function: the core math ----
// P(t) = A(1-t) + B(t)
// t=0 gives shape A, t=1 gives shape B, t=0.5 gives midpoint
function lerp(a, b, t) {
  return a * (1 - t) + b * t
}

// Lerp between two points
function lerpPoint(pA, pB, t) {
  return {
    x: lerp(pA.x, pB.x, t),
    y: lerp(pA.y, pB.y, t),
  }
}

// Draw a polyline on canvas
function drawPolyline(ctx, points, color, lineWidth = 2) {
  if (points.length < 2) return
  ctx.beginPath()
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  ctx.stroke()
}

// Draw dots on each vertex
function drawDots(ctx, points, color, radius = 5) {
  points.forEach(p => {
    ctx.beginPath()
    ctx.fillStyle = color
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
    ctx.fill()
  })
}

// ---- Main App ----
export default function App() {
  const canvasRef = useRef(null)

  // Drawing state
  const [phase, setPhase] = useState('drawA')   // drawA | drawB | animate
  const [polyA, setPolyA] = useState([])
  const [polyB, setPolyB] = useState([])
  const [tempPoints, setTempPoints] = useState([])
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  // Animation state
  const [isAnimating, setIsAnimating] = useState(false)
  const [t, setT] = useState(0)
  const tRef = useRef(0)
  const dirRef = useRef(1)          // 1 = forward, -1 = backward
  const animFrameRef = useRef(null)
  const isAnimatingRef = useRef(false)

  // ---- Animation loop ----
  const animate = useCallback(() => {
    if (!isAnimatingRef.current) return

    tRef.current += 0.008 * dirRef.current

    if (tRef.current >= 1) {
      tRef.current = 1
      dirRef.current = -1
    } else if (tRef.current <= 0) {
      tRef.current = 0
      dirRef.current = 1
    }

    setT(tRef.current)
    animFrameRef.current = requestAnimationFrame(animate)
  }, [])

  const startAnimation = useCallback(() => {
    isAnimatingRef.current = true
    setIsAnimating(true)
    animFrameRef.current = requestAnimationFrame(animate)
  }, [animate])

  const stopAnimation = useCallback(() => {
    isAnimatingRef.current = false
    setIsAnimating(false)
    cancelAnimationFrame(animFrameRef.current)
  }, [])

  const toggleAnimation = useCallback(() => {
    if (isAnimatingRef.current) stopAnimation()
    else startAnimation()
  }, [startAnimation, stopAnimation])

  // Cleanup on unmount
  useEffect(() => {
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [])

  // ---- Keyboard: SPACE = toggle animation ----
  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === 'Space' && phase === 'animate') {
        e.preventDefault()
        toggleAnimation()
      }
      // R = reset everything
      if (e.code === 'KeyR') {
        stopAnimation()
        setPhase('drawA')
        setPolyA([])
        setPolyB([])
        setTempPoints([])
        tRef.current = 0
        setT(0)
        dirRef.current = 1
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [phase, toggleAnimation, stopAnimation])

  // ---- Mouse handlers ----
  const getCanvasPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const handleMouseMove = (e) => {
    setMousePos(getCanvasPos(e))
  }

  // Left click = add point
  const handleClick = (e) => {
    if (e.button !== 0) return
    const pos = getCanvasPos(e)

    if (phase === 'drawA') {
      setTempPoints(prev => [...prev, pos])
    } else if (phase === 'drawB') {
      setTempPoints(prev => [...prev, pos])
    }
  }

  // Right click = complete shape
  const handleContextMenu = (e) => {
    e.preventDefault()
    const pos = getCanvasPos(e)

    if (phase === 'drawA' && tempPoints.length >= 2) {
      const finalA = [...tempPoints, pos]
      setPolyA(finalA)
      setTempPoints([])
      setPhase('drawB')
    } else if (phase === 'drawB' && tempPoints.length >= 2) {
      let finalB = [...tempPoints, pos]

      // Pad shorter polyline with repeated last point so both have same length
      const finalA = polyA
      if (finalA.length > finalB.length) {
        const last = finalB[finalB.length - 1]
        while (finalB.length < finalA.length) finalB.push({ ...last })
      } else if (finalB.length > finalA.length) {
        const last = finalA[finalA.length - 1]
        const paddedA = [...finalA]
        while (paddedA.length < finalB.length) paddedA.push({ ...last })
        setPolyA(paddedA)
      }

      setPolyB(finalB)
      setTempPoints([])
      setPhase('animate')
      // Auto start animation
      setTimeout(() => startAnimation(), 100)
    }
  }

  // ---- Draw everything on canvas ----
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Background grid
    ctx.strokeStyle = 'rgba(0,255,204,0.05)'
    ctx.lineWidth = 1
    for (let x = 0; x < canvas.width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke()
    }
    for (let y = 0; y < canvas.height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke()
    }

    // Draw polyline A (cyan)
    if (polyA.length >= 2) {
      drawPolyline(ctx, polyA, '#00ffcc', 2)
      drawDots(ctx, polyA, '#00ffcc', 4)
    }

    // Draw polyline B (magenta)
    if (polyB.length >= 2) {
      drawPolyline(ctx, polyB, '#ff00ff', 2)
      drawDots(ctx, polyB, '#ff00ff', 4)
    }

    // Draw in-progress line (while drawing)
    if ((phase === 'drawA' || phase === 'drawB') && tempPoints.length > 0) {
      const color = phase === 'drawA' ? '#00ffcc' : '#ff00ff'
      const previewPoints = [...tempPoints, mousePos]
      drawPolyline(ctx, previewPoints, color + '88', 1.5)
      drawDots(ctx, tempPoints, color, 5)
    }

    // Draw LERP tween shape (yellow)
    if (phase === 'animate' && polyA.length >= 2 && polyB.length >= 2) {
      const len = Math.min(polyA.length, polyB.length)
      const tweened = []
      for (let i = 0; i < len; i++) {
        tweened.push(lerpPoint(polyA[i], polyB[i], tRef.current))
      }
      drawPolyline(ctx, tweened, '#ffff00', 3)
      drawDots(ctx, tweened, '#ffff00', 5)
    }

  }, [polyA, polyB, tempPoints, mousePos, phase, t])

  // ---- UI labels ----
  const phaseMessages = {
    drawA: '🖱️ LEFT CLICK to place points for Shape A  |  RIGHT CLICK to finish',
    drawB: '🖱️ LEFT CLICK to place points for Shape B  |  RIGHT CLICK to finish',
    animate: '⎵ SPACE to start/stop animation  |  R to reset',
  }

  const phaseColors = {
    drawA: '#00ffcc',
    drawB: '#ff00ff',
    animate: '#ffff00',
  }

  return (
    <div style={{
      width: '100vw', height: '100vh',
      background: '#000008',
      display: 'flex', flexDirection: 'column',
      fontFamily: 'monospace',
      overflow: 'hidden',
    }}>

      {/* Header */}
      <div style={{
        padding: '10px 20px',
        borderBottom: '1px solid rgba(0,255,204,0.2)',
        background: 'rgba(0,0,8,0.8)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div style={{ color: '#00ffcc', fontSize: '13px', letterSpacing: '3px' }}>
          {'> LERP_TOOL — Lab 08 | HCI & CG'}
        </div>
        <div style={{ color: '#888', fontSize: '11px' }}>
          Rimsha | B23110006138
        </div>
      </div>

      {/* Status bar */}
      <div style={{
        padding: '8px 20px',
        background: 'rgba(0,0,0,0.5)',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div style={{ color: phaseColors[phase], fontSize: '12px', letterSpacing: '1px' }}>
          {phaseMessages[phase]}
        </div>
        {phase === 'animate' && (
          <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <div style={{ color: '#888', fontSize: '11px' }}>
              t = <span style={{ color: '#ffff00' }}>{tRef.current.toFixed(3)}</span>
            </div>
            <button
              onClick={toggleAnimation}
              style={{
                background: isAnimating ? '#ff4444' : '#00ffcc',
                color: '#000',
                border: 'none',
                borderRadius: '4px',
                padding: '4px 14px',
                fontSize: '11px',
                fontFamily: 'monospace',
                fontWeight: 'bold',
                cursor: 'pointer',
                letterSpacing: '1px',
              }}
            >
              {isAnimating ? '⏸ PAUSE' : '▶ PLAY'}
            </button>
          </div>
        )}
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight - 120}
        onMouseMove={handleMouseMove}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        style={{ display: 'block', cursor: 'crosshair', flex: 1 }}
      />

      {/* Footer */}
      <div style={{
        padding: '8px 20px',
        borderTop: '1px solid rgba(0,255,204,0.1)',
        background: 'rgba(0,0,8,0.8)',
        display: 'flex', gap: '30px',
        fontSize: '10px', color: 'rgba(255,255,255,0.3)',
        letterSpacing: '2px',
      }}>
        <span style={{ color: '#27847188' }}>■ SHAPE A</span>
        <span style={{ color: '#8d168d65' }}>■ SHAPE B</span>
        <span style={{ color: '#ffff0088' }}>■ TWEEN P(t)</span>
        <span>P(t) = A(1-t) + B(t)</span>
        <span style={{ marginLeft: 'auto' }}>R = RESET</span>
      </div>

    </div>
  )
}