"use client"

import { useState } from "react"
import { apiClient } from "@/lib/api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { UserPlus, X, Search } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export function CreateGroupModal({ onGroupCreated }: { onGroupCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [groupName, setGroupName] = useState("")
  const [searchCode, setSearchCode] = useState("")
  const [foundUsers, setFoundUsers] = useState<any[]>([])
  const [selectedUsers, setSelectedUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const handleSearch = async () => {
    if (!searchCode) return
    try {
      const res = await apiClient(`/users/search?code=${searchCode}`)
      if (res.ok) {
        const user = await res.json()
        if (!foundUsers.find(u => u.id === user.id) && !selectedUsers.find(u => u.id === user.id)) {
            setFoundUsers([user])
        }
      }
    } catch (err) {
      console.error("Search failed")
    }
  }

  const toggleSelect = (user: any) => {
    if (selectedUsers.find(u => u.id === user.id)) {
      setSelectedUsers(selectedUsers.filter(u => u.id !== user.id))
    } else {
      setSelectedUsers([...selectedUsers, user])
      setFoundUsers([])
      setSearchCode("")
    }
  }

  const handleCreate = async () => {
    if (!groupName || selectedUsers.length === 0) return
    setLoading(true)
    try {
      const res = await apiClient("/conversations/rooms", {
        method: "POST",
        body: JSON.stringify({
          name: groupName,
          userIds: selectedUsers.map(u => u.id)
        })
      })
      if (res.ok) {
        setOpen(false)
        setGroupName("")
        setSelectedUsers([])
        onGroupCreated()
      }
    } catch (err) {
      console.error("Failed to create group")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon" />}>
        <UserPlus className="h-5 w-5" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tạo nhóm chat mới</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Tên nhóm</label>
            <Input 
              placeholder="Ví dụ: Team Project" 
              value={groupName} 
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Thành viên</label>
            <div className="flex gap-2">
              <Input 
                placeholder="Nhập mã user_code (4 ký tự)..." 
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <Button size="icon" variant="secondary" onClick={handleSearch}>
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedUsers.map(u => (
              <div key={u.id} className="flex items-center gap-1 bg-accent px-2 py-1 rounded-md text-sm">
                <span>{u.username}</span>
                <button onClick={() => toggleSelect(u)}><X className="h-3 w-3" /></button>
              </div>
            ))}
          </div>

          {foundUsers.map(u => (
            <div key={u.id} className="flex items-center justify-between p-2 border rounded-md">
              <div className="flex items-center gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={u.avatarUrl} />
                  <AvatarFallback>{u.username[0]}</AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium">{u.username}</span>
              </div>
              <Button size="sm" onClick={() => toggleSelect(u)}>Thêm</Button>
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button onClick={handleCreate} disabled={loading || !groupName || selectedUsers.length === 0}>
            {loading ? "Đang tạo..." : "Tạo nhóm"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
