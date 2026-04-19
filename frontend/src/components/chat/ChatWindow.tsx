"use client"

import { useState, useEffect, useRef } from "react"
import { Send, Image as ImageIcon, Smile, MoreHorizontal, Phone, Video, Loader2 } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useSocket } from "@/hooks/useSocket"
import { apiClient } from "@/lib/api"

interface Message {
  id: string
  content?: string
  mediaUrl?: string
  senderId: string
  createdAt: string
  convId: string
}

interface ConversationDetails {
  id: string
  type: "dm" | "group"
  name?: string
  otherUsers: { id: string; username: string; avatarUrl?: string }[]
}

export function ChatWindow({ convId }: { convId?: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [convDetails, setConvDetails] = useState<ConversationDetails | null>(null)
  const [inputText, setInputText] = useState("")
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const { send, events } = useSocket()
  const currentUserId = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("user") || "{}").id : null

  // Fetch history and metadata when convId changes
  useEffect(() => {
    if (!convId) return
    
    const fetchAll = async () => {
      try {
        // Fetch Metadata
        const metaRes = await apiClient(`/conversations/${convId}`)
        const meta = await metaRes.json()
        setConvDetails(meta)

        // Fetch History
        const res = await apiClient(`/conversations/${convId}/messages`)
        const data = await res.json()
        setMessages(data)
      } catch (err) {
        console.error("Failed to load conversation data")
      }
    }
    fetchAll()
  }, [convId])

  useEffect(() => {
    const lastEvent = events[events.length - 1]
    if (lastEvent?.event === "RECEIVE_MESSAGE" && lastEvent.payload.convId === convId) {
      setMessages(prev => [...prev, lastEvent.payload])
    }
  }, [events, convId])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!inputText.trim() || !convId) return

    send("SEND_MESSAGE", {
      convId,
      content: inputText
    })
    setInputText("")
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !convId) return

    setUploading(true)
    try {
      const presignRes = await apiClient("/upload/presign", {
        method: "POST"
      })
      const { signature, timestamp, apiKey, cloudName } = await presignRes.json()

      const formData = new FormData()
      formData.append("file", file)
      formData.append("api_key", apiKey)
      formData.append("timestamp", timestamp)
      formData.append("signature", signature)

      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: formData
      })
      const uploadData = await uploadRes.json()

      send("SEND_MESSAGE", {
        convId,
        mediaUrl: uploadData.secure_url
      })
    } catch (err) {
      console.error("Upload failed", err)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  if (!convId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground bg-accent/5 p-8 text-center">
        <div className="p-8 rounded-full bg-accent mb-6">
          <Smile className="h-12 w-12" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Chọn một cuộc trò chuyện để bắt đầu</h3>
        <p className="text-sm max-w-[250px]">Tìm kiếm bạn bè qua mã user_code để nhắn tin 1-1 hoặc tạo nhóm mới</p>
      </div>
    )
  }

  const otherUser = convDetails?.type === "dm" ? convDetails.otherUsers[0] : null
  const chatName = convDetails?.type === "group" ? convDetails.name : otherUser?.username
  const chatAvatar = otherUser?.avatarUrl

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative overflow-hidden">
      <div className="flex-none p-4 border-b flex items-center justify-between bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 border shadow-sm">
            <AvatarImage src={chatAvatar} />
            <AvatarFallback className={cn(convDetails?.type === "group" ? "bg-primary text-primary-foreground" : "")}>
                {convDetails?.type === "group" ? "GRP" : chatName?.[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <h3 className="font-bold leading-none text-sm">{chatName || "Đang tải..."}</h3>
            <span className="text-[10px] text-green-500 font-medium">Đang hoạt động</span>
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8"><Phone className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8"><Video className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 p-4">
        <div className="flex flex-col gap-4">
          {messages.map((msg) => {
            const isMe = msg.senderId === currentUserId
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex max-w-[80%] flex-col gap-1",
                  isMe ? "ml-auto items-end" : "items-start"
                )}
              >
                {msg.content && (
                   <div className={cn(
                    "px-4 py-2 rounded-2xl text-sm",
                    isMe ? "bg-primary text-primary-foreground rounded-tr-none shadow-sm" : "bg-muted rounded-tl-none"
                  )}>
                    {msg.content}
                  </div>
                )}
                {msg.mediaUrl && (
                  <div className="rounded-lg overflow-hidden border shadow-sm">
                    <img src={msg.mediaUrl} alt="Media" className="max-w-xs h-auto cursor-pointer hover:opacity-90 transition-opacity" />
                  </div>
                )}
                <span className="text-[10px] text-muted-foreground px-1">
                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )
          })}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      <div className="flex-none p-4 border-t bg-background">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <input 
            type="file" 
            hidden 
            ref={fileInputRef} 
            accept="image/*"
            onChange={handleFileUpload} 
          />
          <Button 
            variant="ghost" 
            size="icon" 
            type="button" 
            className="h-9 w-9"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" type="button"><Smile className="h-5 w-5" /></Button>
          <Input 
            placeholder="Nhập tin nhắn..." 
            className="flex-1 h-9"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <Button type="submit" size="icon" className="h-9 w-9" disabled={!inputText.trim()}>
            <Send className="h-5 w-5" />
          </Button>
        </form>
      </div>
    </div>
  )
}
