"use client"

import { useEffect, useRef, useState, useCallback } from "react"

export const useSocket = () => {
  const socket = useRef<WebSocket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [events, setEvents] = useState<{ event: string; payload: any }[]>([])
  const token = "dummy" // Trình duyệt sẽ dùng cookie, biến này chỉ để giữ logic connect

  const connect = useCallback(() => {
    if (socket.current?.readyState === WebSocket.OPEN) return

    const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL}`
    socket.current = new WebSocket(wsUrl)

    socket.current.onopen = () => {
      setIsConnected(true)
      console.log("Connected to WebSocket")
    }

    socket.current.onmessage = (event) => {
      const data = JSON.parse(event.data)
      setEvents((prev) => [...prev, data])
    }

    socket.current.onclose = () => {
      setIsConnected(false)
      console.log("Disconnected from WebSocket")
      // Simple reconnect
      setTimeout(connect, 3000)
    }
  }, [token])

  useEffect(() => {
    connect()
    return () => {
      socket.current?.close()
    }
  }, [connect])

  const send = (event: string, payload: any) => {
    if (socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify({ event, payload }))
    }
  }

  return { isConnected, events, send, setEvents }
}
