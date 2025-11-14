import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import CanvasArea from './CanvasArea'

export default function Room() {
  const { roomId } = useParams()
  const [name] = useState(() => `User-${Math.floor(Math.random()*1000)}`)

  return (
    <div style={{ display:'flex', height:'100vh' }}>
      <div style={{ flex:1 }}>
        <CanvasArea roomId={roomId} displayName={name} />
      </div>
      <div style={{ width:280, borderLeft:'1px solid #eee', padding:12 }}>
        <h3>Room: {roomId}</h3>
        <p>{name}</p>
        <p>Open this room in another tab to test realtime sync.</p>
      </div>
    </div>
  )
}
