import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ArrowLeft, Send, User, ChefHat, MessageSquare } from 'lucide-react'
import { messagingService, connectionService } from '../services/firebase'
import { auth, db } from '../config/firebase'
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore'
import Button from '../components/ui/Button'
import toast from 'react-hot-toast'

export default function ChatPage() {
  const { chatId } = useParams<{ chatId: string }>()
  const [searchParams] = useSearchParams()
  const connectionId = searchParams.get('connectionId')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [messageText, setMessageText] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)

  // Get current user
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setCurrentUserId(user?.uid || null)
    })
    return unsubscribe
  }, [])

  // Get chat data
  const { data: chat } = useQuery({
    queryKey: ['chat', chatId],
    queryFn: async () => {
      if (!chatId) return null
      const chats = await messagingService.getChats()
      return chats.find((c: any) => c.id === chatId) || null
    },
    enabled: !!chatId,
  })

  // Get or create chat from connection
  const { data: connectionChat } = useQuery({
    queryKey: ['connectionChat', connectionId],
    queryFn: async () => {
      if (!connectionId) return null
      const chats = await messagingService.getChats()
      const connection = await connectionService.getConnections({ status: 'accepted' })
      const conn = connection.find((c: any) => c.id === connectionId)
      if (!conn) return null
      
      // Find chat for this connection
      const existingChat = chats.find((c: any) => {
        const otherUserId = c.otherUser?.id
        return otherUserId === conn.otherUserId
      })
      
      return existingChat || null
    },
    enabled: !!connectionId && !chatId,
  })

  const activeChat = chat || connectionChat

  // Real-time messages subscription
  const [messages, setMessages] = useState<any[]>([])
  const [isLoadingMessages, setIsLoadingMessages] = useState(true)

  useEffect(() => {
    if (!activeChat?.id || !currentUserId) {
      setIsLoadingMessages(false)
      return
    }

    const messagesRef = collection(db, 'chats', activeChat.id, 'messages')
    const messagesQuery = query(messagesRef, orderBy('createdAt', 'asc'))

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const msgs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate ? doc.data().createdAt.toDate() : doc.data().createdAt,
        }))
        setMessages(msgs)
        setIsLoadingMessages(false)

        // Mark messages as read
        const unreadMessages = msgs.filter(
          (msg: any) => msg.senderId !== currentUserId && !msg.readBy?.includes(currentUserId)
        )
        if (unreadMessages.length > 0) {
          messagingService.markMessagesAsRead(activeChat.id).catch(console.error)
        }
      },
      (error) => {
        console.error('Messages subscription error:', error)
        setIsLoadingMessages(false)
      }
    )

    return unsubscribe
  }, [activeChat?.id, currentUserId])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!activeChat?.id) throw new Error('No active chat')
      return await messagingService.sendMessage(activeChat.id, text)
    },
    onSuccess: () => {
      setMessageText('')
      queryClient.invalidateQueries({ queryKey: ['chats'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send message')
    },
  })

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault()
    if (!messageText.trim() || sendMessageMutation.isPending) return
    sendMessageMutation.mutate(messageText.trim())
  }

  if (!activeChat) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Chat not found</p>
          <Button onClick={() => navigate('/messages')} className="mt-4">
            Back to Messages
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="container-custom py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => navigate('/messages')}
              className="p-2"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>

            {/* Other User Info */}
            <div className="flex items-center gap-3 flex-1">
              <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                {activeChat.otherUser?.avatar ? (
                  <img
                    src={activeChat.otherUser.avatar}
                    alt={activeChat.otherUser.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  activeChat.otherUser?.role === 'chef' ? (
                    <ChefHat className="h-5 w-5 text-primary-500" />
                  ) : (
                    <User className="h-5 w-5 text-primary-500" />
                  )
                )}
              </div>
              <div>
                <h2 className="font-semibold text-gray-900">
                  {activeChat.otherUser?.name || activeChat.otherUser?.email || 'Unknown User'}
                </h2>
                <p className="text-xs text-gray-500 capitalize">
                  {activeChat.otherUser?.role}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto container-custom py-6">
        {isLoadingMessages ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading messages...</p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg: any) => {
              const isOwn = msg.senderId === currentUserId
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      isOwn
                        ? 'bg-primary-500 text-white'
                        : 'bg-white text-gray-900 shadow-sm'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                    <p
                      className={`text-xs mt-1 ${
                        isOwn ? 'text-primary-100' : 'text-gray-500'
                      }`}
                    >
                      {msg.createdAt
                        ? new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </p>
                  </div>
                </motion.div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="bg-white border-t border-gray-200 sticky bottom-0">
        <div className="container-custom py-4">
          <form onSubmit={handleSendMessage} className="flex items-center gap-2">
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              disabled={sendMessageMutation.isPending}
            />
            <Button
              type="submit"
              disabled={!messageText.trim() || sendMessageMutation.isPending}
              className="p-2"
            >
              <Send className="h-5 w-5" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}

