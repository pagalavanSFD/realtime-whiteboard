// client/src/hooks/useYjsProvider.js
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { useEffect, useMemo, useRef, useState } from 'react'

export function useYjs(roomId) {
  const doc = useMemo(() => new Y.Doc(), [roomId])
  const providerRef = useRef(null)
  const awarenessRef = useRef(null)

  const [status, setStatus] = useState('Connecting…')
  const [synced, setSynced] = useState(false)

  useEffect(() => {
    if (!roomId) return

    // Route through Vite proxy (vite.config.js should proxy /yjs -> ws://localhost:1234)
    const WS_URL = 'ws://localhost:3000/yjs'

    const provider = new WebsocketProvider(WS_URL, roomId, doc, {
      retryDelay: 1500,
    })

    providerRef.current = provider
    awarenessRef.current = provider.awareness

    // speed up awareness updates (instant cursor + drawing state)
    try {
      provider.awareness.updateThrottle = 0
    } catch (e) { /* ignore if unavailable */ }

    // prefer binary frames
    try {
      if (provider.ws) provider.ws.binaryType = 'arraybuffer'
    } catch (e) {}

    const handleStatus = e => {
      setStatus(e.status === 'connected' ? 'Connected ✅' : 'Disconnected ⚠️')
    }
    provider.on('status', handleStatus)

    const handleSync = isSynced => {
      if (isSynced) {
        setSynced(true)
        console.log('Yjs initial sync complete 🔄')
      }
    }
    provider.on('sync', handleSync)

    provider.connect()

    return () => {
      try {
        provider.off('status', handleStatus)
        provider.off('sync', handleSync)
        provider.disconnect()
      } catch {}
    }
  }, [roomId, doc])

  return { doc, providerRef, awarenessRef, status, synced }
}
