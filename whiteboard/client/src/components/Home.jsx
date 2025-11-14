import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { nanoid } from 'nanoid'

export default function Home() {
  const navigate = useNavigate()
  const [roomId, setRoomId] = useState('')

  const handleCreate = () => navigate(`/room/${nanoid(8)}`)
  const handleJoin = () => roomId.trim() && navigate(`/room/${roomId}`)

  return (
    <div style={{ padding: 24 }}>
      <h1>Realtime Whiteboard</h1>
      <div style={{ marginTop: 16 }}>
        <button onClick={handleCreate}>Create New Room</button>
      </div>
      <div style={{ marginTop: 16 }}>
        <input type="text" placeholder="Enter Room ID" value={roomId} onChange={e=>setRoomId(e.target.value)} />
        <button onClick={handleJoin}>Join Room</button>
      </div>
    </div>
  )
}
