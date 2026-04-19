"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ChatSidebar } from "@/components/chat/ChatSidebar"
import { ChatWindow } from "@/components/chat/ChatWindow"
import { TooltipProvider } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api"

export default function HomePage() {
  const router = useRouter()
  const [selectedConvId, setSelectedConvId] = useState<string>()
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await apiClient("/users/me")
        if (res.ok) {
          setIsReady(true)
        } else {
          // Lỗi này sẽ được apiClient xử lý và chuyển hướng nếu refresh thất bại
        }
      } catch (err) {
        // Có thể redirect ngay nếu muốn
      }
    }
    checkAuth()
  }, [])

  if (!isReady) return null

  return (
    <TooltipProvider>
      <main className="flex h-screen overflow-hidden bg-background">
        <ChatSidebar 
          selectedId={selectedConvId} 
          onSelectConversation={(id) => setSelectedConvId(id)} 
        />
        <ChatWindow convId={selectedConvId} />
      </main>
    </TooltipProvider>
  )
}
