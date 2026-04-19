"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Loader2, Camera } from "lucide-react"

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [username, setUsername] = useState("")
  const [bio, setBio] = useState("")
  const [avatarUrl, setAvatarUrl] = useState("")
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const checkAuth = async () => {
      const res = await apiClient("/users/me")
      if (res.ok) {
        const data = await res.json()
        setUser(data)
        setUsername(data.username)
        setBio(data.bio || "")
        setAvatarUrl(data.avatarUrl || "")
      }
    }
    checkAuth()
  }, [])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    const token = localStorage.getItem("accessToken")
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
      setAvatarUrl(uploadData.secure_url)
    } catch (err) {
      console.error("Upload failed")
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async () => {
    setLoading(true)
    const token = localStorage.getItem("accessToken")
    try {
      const res = await apiClient("/users/me", {
        method: "PATCH",
        body: JSON.stringify({ username, bio, avatarUrl })
      })
      if (res.ok) {
        const updated = await res.json()
        localStorage.setItem("user", JSON.stringify(updated))
        router.push("/")
      }
    } catch (err) {
      console.error("Save failed")
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-accent/5 p-4 md:p-10 flex flex-col items-center">
      <div className="w-full max-w-xl flex items-center mb-8">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại
        </Button>
      </div>

      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle className="text-2xl">Cài đặt hồ sơ</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-4">
            <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
              <Avatar className="h-32 w-32 border-4 border-background shadow-xl">
                <AvatarImage src={avatarUrl} />
                <AvatarFallback className="text-4xl">{username?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                {uploading ? <Loader2 className="h-8 w-8 text-white animate-spin" /> : <Camera className="h-8 w-8 text-white" />}
              </div>
              <input type="file" hidden ref={fileInputRef} accept="image/*" onChange={handleAvatarUpload} />
            </div>
            <div className="text-center">
              <h3 className="font-bold text-lg">{user.username}</h3>
              <p className="text-sm text-muted-foreground">Mã của bạn: <span className="font-mono text-primary font-bold">{user.userCode}</span></p>
            </div>
          </div>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="username">Tên hiển thị</Label>
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bio">Giới thiệu (Bio)</Label>
              <Input id="bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Hãy nói gì đó về bản thân..." />
            </div>
          </div>

          <Button className="w-full" onClick={handleSave} disabled={loading || uploading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Lưu thay đổi
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
