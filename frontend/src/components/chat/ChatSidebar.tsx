"use client"

import { useState, useEffect } from "react"
import { Search, MoreVertical, Check, X, Settings, LogOut, MessageSquarePlus } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { CreateGroupModal } from "./CreateGroupModal"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api"

interface Conversation {
  id: string
  type: "dm" | "group"
  name?: string
  otherUsers: { id: string; username: string; avatarUrl?: string }[]
  lastMessage?: { content: string; createdAt: string }
  myStatus: "pending" | "active"
}

export function ChatSidebar({ 
  onSelectConversation, 
  selectedId 
}: { 
  onSelectConversation: (id: string) => void
  selectedId?: string
}) {
  const router = useRouter()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [searchCode, setSearchCode] = useState("")
  const [searchResult, setSearchResult] = useState<any>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [isSearching, setIsSearching] = useState(false)

  const handleLogout = () => {
    localStorage.clear()
    router.push("/login")
  }

  const fetchConversations = async () => {
    try {
      const res = await apiClient("/conversations")
      const data = await res.json()

      if (Array.isArray(data)) {
        setConversations(data)
      } else {
        setConversations([])
      }
    } catch (err) {
      console.error("Failed to fetch conversations", err)
      setConversations([])
    }
  }

  useEffect(() => {
    fetchConversations()
    const user = localStorage.getItem("user")
    if (user) {
        try {
            setCurrentUser(JSON.parse(user))
        } catch (e) { console.error(e) }
    }
  }, [])

  const handleSearch = async () => {
    if (!searchCode.trim()) {
        setSearchResult(null)
        setIsSearching(false)
        return
    }
    
    setIsSearching(true)
    try {
      const res = await apiClient(`/users/search?code=${searchCode.toUpperCase()}`)
      if (res.ok) {
        const user = await res.json()
        setSearchResult(user)
      } else {
        setSearchResult(null)
      }
    } catch (err) {
      setSearchResult(null)
    }
  }

  const startDM = async (targetUserId: string) => {
    try {
      const res = await apiClient("/conversations", {
        method: "POST",
        body: JSON.stringify({ targetUserId })
      })
      if (res.ok) {
        const conv = await res.json()
        setSearchCode("")
        setSearchResult(null)
        setIsSearching(false)
        await fetchConversations()
        onSelectConversation(conv.id)
      }
    } catch (err) {
      console.error("Failed to start DM")
    }
  }

  const handleAction = async (id: string, action: 'accept' | 'decline') => {
    try {
      await apiClient(`/conversations/rooms/${id}/join`, {
        method: "PATCH",
        body: JSON.stringify({ action })
      })
      fetchConversations()
    } catch (err) {
      console.error("Action failed")
    }
  }

  return (
    <div className="flex flex-col h-full border-r bg-background w-80 overflow-hidden">
      <div className="p-4 flex items-center justify-between border-b">
        <h2 className="text-xl font-bold">Tin nhắn</h2>
        <div className="flex gap-1">
          <CreateGroupModal onGroupCreated={fetchConversations} />
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Tìm mã user_code (VD: ABCD)..." 
            className="pl-8 h-9" 
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
        </div>
        
        {searchCode && (
            <div className="bg-accent/30 rounded-lg p-2 border border-dashed border-primary/20">
                {searchResult ? (
                    <div className="flex items-center justify-between gap-2 p-1">
                        <div className="flex items-center gap-2 overflow-hidden">
                            <Avatar className="h-8 w-8">
                                <AvatarImage src={searchResult.avatarUrl} />
                                <AvatarFallback>{searchResult.username[0]}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium truncate">{searchResult.username}</span>
                        </div>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startDM(searchResult.id)}>
                            <MessageSquarePlus className="h-4 w-4 text-primary" />
                        </Button>
                    </div>
                ) : (
                    <div className="text-[10px] text-center text-muted-foreground py-1">
                        {isSearching ? "Đang tìm..." : "Không tìm thấy người dùng"}
                    </div>
                )}
            </div>
        )}
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="flex flex-col gap-1 p-2">
          {conversations.map((conv) => {
            const isGroup = conv.type === "group"
            const otherUser = conv.otherUsers?.[0]
            const name = isGroup ? conv.name : otherUser?.username
            const isActive = selectedId === conv.id
            const isPending = conv.myStatus === "pending"

            return (
              <div key={conv.id} className="relative group">
                <button
                  onClick={() => !isPending && onSelectConversation(conv.id)}
                  disabled={isPending}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg transition-colors text-left",
                    isActive ? "bg-accent" : "hover:bg-accent/50",
                    isPending && "opacity-80"
                  )}
                >
                  <Avatar className="h-12 w-12 border">
                    {isGroup ? (
                       <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">GRP</AvatarFallback>
                    ) : (
                      <>
                        <AvatarImage src={otherUser?.avatarUrl} />
                        <AvatarFallback>{name?.charAt(0).toUpperCase()}</AvatarFallback>
                      </>
                    )}
                  </Avatar>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold truncate flex items-center gap-1.5">
                        {name}
                        {isPending && <Badge variant="secondary" className="text-[10px] px-1 h-3.5">Lời mời</Badge>}
                      </span>
                      {!isPending && conv.lastMessage && (
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {isPending ? "Bạn được mời vào nhóm" : (conv.lastMessage?.content || "Chưa có tin nhắn")}
                    </p>
                  </div>
                </button>
                
                {isPending && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 bg-background p-1 rounded-md border shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600 hover:bg-green-50" onClick={() => handleAction(conv.id, 'accept')}>
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:bg-red-50" onClick={() => handleAction(conv.id, 'decline')}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </ScrollArea>

      {currentUser && (
        <div className="p-4 border-t flex items-center justify-between bg-accent/5">
          <div className="flex items-center gap-3 overflow-hidden">
            <Avatar className="h-9 w-9 border">
              <AvatarImage src={currentUser.avatarUrl} />
              <AvatarFallback>{currentUser.username?.[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-bold truncate">{currentUser.username}</span>
              <span className="text-[10px] text-primary font-mono font-bold leading-none">#{currentUser.userCode}</span>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" />}>
              <Settings className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem render={<Link href="/settings/profile" className="cursor-pointer flex items-center" />}>
                <Settings className="mr-2 h-4 w-4" /> Hồ sơ cá nhân
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-destructive cursor-pointer">
                <LogOut className="mr-2 h-4 w-4" /> Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  )
}
