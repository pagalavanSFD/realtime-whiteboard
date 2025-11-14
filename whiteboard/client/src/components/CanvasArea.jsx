// client/src/components/CanvasArea.jsx
import Konva from 'konva'
Konva.autoDrawEnabled = true

import { nanoid } from 'nanoid'
import { useEffect, useRef, useState } from 'react'
import { Stage, Layer, Line } from 'react-konva'
import { useYjs } from '../hooks/useYjsProvider'
import * as Y from 'yjs'

export default function CanvasArea({ roomId, displayName }) {
  const { doc, awarenessRef, status, synced } = useYjs(roomId)
  const [strokes, setStrokes] = useState([])
  const [size, setSize] = useState({
    w: window.innerWidth - 280,
    h: window.innerHeight - 48
  })

  const isDrawing = useRef(false)
  const currentId = useRef(null)
  const colorRef = useRef('#111111')
  const widthRef = useRef(3)
  const stageRef = useRef(null)

  const normalizeColor = c => {
    if (!c) return '#111111'
    if (c.length === 4) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]
    return c
  }

  // Resize canvas
  useEffect(() => {
    const resize = () =>
      setSize({
        w: window.innerWidth - 280,
        h: window.innerHeight - 48
      })
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  // Sync Yjs objects once initial sync is done
  useEffect(() => {
    if (!doc || !synced) return

    const pages = doc.getArray('pages')

    doc.transact(() => {
      if (pages.length === 0) {
        const page = new Y.Map()
        page.set('id', 'page-1')
        page.set('objects', new Y.Array())
        pages.push([page])
      }
    })

    const page = pages.get(0)
    const objects = page.get('objects')

    // convert Y.Map -> plain object for rendering and flatten points for Konva
    const yToPlain = yObj => {
      if (yObj instanceof Y.Map && yObj.get('type') === 'stroke') {
        const ptsYA = yObj.get('points')
        const raw = ptsYA ? ptsYA.toArray() : []
        // raw is [[x,y],[x,y]] -> flatten for Konva: [x,y,x,y,...]
        const flat = raw.length ? raw.flat() : []
        return {
          id: yObj.get('id'),
          type: 'stroke',
          creator: yObj.get('creator'),
          color: yObj.get('color'),
          width: yObj.get('width'),
          points: flat,
          createdAt: yObj.get('createdAt')
        }
      }
      // non-stroke fallback (rare)
      return yObj
    }

    // Render function using rAF to avoid React batching delay
    const render = () => {
      const arr = objects
        .toArray()
        .map(o => yToPlain(o))
        .sort((a, b) => a.createdAt - b.createdAt)
      // force update on next animation frame
      requestAnimationFrame(() => setStrokes(arr))
    }

    render()

    // IMPORTANT: observeDeep to listen for nested changes (points pushed inside strokes)
    const obs = () => render()
    try {
      // prefer observeDeep if available
      if (typeof objects.observeDeep === 'function') {
        objects.observeDeep(obs)
      } else {
        // fallback
        objects.observe(obs)
      }
    } catch (e) {
      // fallback if observeDeep throws
      objects.observe(obs)
    }

    return () => {
      try {
        if (typeof objects.unobserveDeep === 'function') objects.unobserveDeep(obs)
        else objects.unobserve(obs)
      } catch {}
    }
  }, [doc, synced])

  // Awareness
  useEffect(() => {
    const awareness = awarenessRef?.current
    if (!awareness) return

    const myId = nanoid()
    awareness.setLocalStateField('user', {
      id: myId,
      name: displayName,
      color: colorRef.current,
      isDrawing: false,
      cursor: { x: 0, y: 0 }
    })

    return () => {
      try {
        awareness.setLocalState(null)
      } catch {}
    }
  }, [awarenessRef, displayName])

  // Create new stroke
  const createStroke = pos => {
    if (!doc || !synced) return
    const pages = doc.getArray('pages')
    const objects = pages.get(0).get('objects')

    const id = nanoid()
    currentId.current = id

    doc.transact(() => {
      const yStroke = new Y.Map()
      yStroke.set('id', id)
      yStroke.set('type', 'stroke')
      yStroke.set('creator', displayName || 'anon')
      yStroke.set('color', colorRef.current)
      yStroke.set('width', widthRef.current)

      const pts = new Y.Array()
      // store as pairs; we flatten on read, keeps Yjs compact
      pts.push([pos.x, pos.y])
      yStroke.set('points', pts)

      yStroke.set('createdAt', Date.now())
      objects.push([yStroke])
    })
  }

  // Append point to active stroke
  const appendPoint = pos => {
    if (!doc || !synced) return

    const pages = doc.getArray('pages')
    const objects = pages.get(0).get('objects')
    const arr = objects.toArray()
    const idx = arr.findIndex(o => o.get('id') === currentId.current)
    if (idx === -1) return

    doc.transact(() => {
      const yObj = objects.get(idx)
      let pts = yObj.get('points')
      if (!pts) {
        pts = new Y.Array()
        yObj.set('points', pts)
      }
      pts.push([pos.x, pos.y])
    })
  }

  // Mouse events
  const onDown = e => {
    isDrawing.current = true
    const pos = e.target.getStage().getPointerPosition()
    if (!pos) return
    createStroke(pos)

    const a = awarenessRef?.current
    if (a) {
      const st = a.getLocalState() || {}
      a.setLocalStateField('user', { ...st.user, isDrawing: true })
    }
  }

  const onMove = e => {
    const pos = e.target.getStage().getPointerPosition()
    if (!pos) return

    const a = awarenessRef?.current
    if (a) {
      const st = a.getLocalState() || {}
      a.setLocalStateField('user', {
        ...st.user,
        cursor: { x: pos.x, y: pos.y }
      })
    }

    if (isDrawing.current) appendPoint(pos)
  }

  const onUp = () => {
    isDrawing.current = false
    currentId.current = null

    const a = awarenessRef?.current
    if (a) {
      const st = a.getLocalState() || {}
      a.setLocalStateField('user', { ...st.user, isDrawing: false })
    }
  }

  // Brush UI state
  const [color, setColor] = useState('#111111')
  const [width, setWidth] = useState(3)

  useEffect(() => {
    colorRef.current = normalizeColor(color)
  }, [color])

  useEffect(() => {
    widthRef.current = width
  }, [width])

  if (!synced) {
    return (
      <div style={{ height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        Connecting whiteboard… ⏳
      </div>
    )
  }

  return (
    <div style={{ height: '100%', width: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: 8, display: 'flex', gap: 12, alignItems: 'center', background: '#fafafa', borderBottom: '1px solid #eee' }}>
        <label>
          Color:
          <input type="color" value={color} onChange={e => setColor(normalizeColor(e.target.value))} style={{ marginLeft: 6 }} />
        </label>

        <label>
          Brush:
          <input type="range" min="1" max="30" value={width} onChange={e => setWidth(Number(e.target.value))} style={{ marginLeft: 6 }} />
        </label>

        <div>Strokes: {strokes.length}</div>
        <div style={{ marginLeft: 'auto', fontWeight: 'bold' }}>{status}</div>
      </div>

      <div style={{ flex: 1 }}>
        <Stage
          ref={stageRef}
          width={size.w}
          height={size.h}
          onMouseDown={onDown}
          onMouseMove={onMove}
          onMouseUp={onUp}
          onTouchStart={onDown}
          onTouchMove={onMove}
          onTouchEnd={onUp}
        >
          <Layer>
            {strokes.map(s => (
              <Line
                key={s.id}
                points={s.points}
                stroke={s.color}
                strokeWidth={s.width}
                tension={0} /* smoothing off for fastest rendering */
                lineCap="round"
                lineJoin="round"
              />
            ))}
          </Layer>
        </Stage>
      </div>
    </div>
  )
}
