import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MessageSquare, UserPlus, Check, X, User, ChefHat, Search, Send, MoreVertical } from 'lucide-react'
import { connectionService, messagingService } from '../services/firebase'
import { auth, db } from '../config/firebase'
import { collection, query, orderBy, onSnapshot, doc, Timestamp } from 'firebase/firestore'
import toast from 'react-hot-toast'

type TabType = 'chats' | 'connections' | 'requests'

export default function MessagesPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedChatId = searchParams.get('chat')
  const [activeTab, setActiveTab] = useState<TabType>('chats')
  const [searchQuery, setSearchQuery] = useState('')

  // Get current user
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      return new Promise<typeof auth.currentUser>((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          unsubscribe()
          resolve(user)
        })
      })
    },
  })

  // Get chats
  const { data: chats, isLoading: chatsLoading } = useQuery({
    queryKey: ['chats'],
    queryFn: async () => {
      if (!currentUser) {
        throw new Error('User must be authenticated')
      }
      return await messagingService.getChats()
    },
    enabled: !!currentUser,
    retry: false,
  })

  // Get connections
  const { data: connections, isLoading: connectionsLoading } = useQuery({
    queryKey: ['connections', 'accepted'],
    queryFn: async () => {
      return await connectionService.getConnections({ status: 'accepted' })
    },
    enabled: !!currentUser,
  })

  // Get connection requests
  const { data: requests, isLoading: requestsLoading } = useQuery({
    queryKey: ['connections', 'requested'],
    queryFn: async () => {
      return await connectionService.getConnections({ status: 'requested' })
    },
    enabled: !!currentUser,
  })

  // Accept connection mutation
  const acceptConnectionMutation = useMutation({
    mutationFn: async (connectionId: string) => {
      return await connectionService.acceptConnection(connectionId)
    },
    onSuccess: () => {
      toast.success('Connection accepted')
      queryClient.invalidateQueries({ queryKey: ['connections'] })
      queryClient.invalidateQueries({ queryKey: ['chats'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to accept connection')
    },
  })

  // Reject connection mutation
  const rejectConnectionMutation = useMutation({
    mutationFn: async (connectionId: string) => {
      return await connectionService.rejectConnection(connectionId)
    },
    onSuccess: () => {
      toast.success('Connection request rejected')
      queryClient.invalidateQueries({ queryKey: ['connections'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to reject connection')
    },
  })

  // Filter chats by search
  const filteredChats = chats?.filter((chat: any) => {
    if (!searchQuery) return true
    const name = chat.otherUser?.name || chat.otherUser?.email || ''
    return name.toLowerCase().includes(searchQuery.toLowerCase())
  })

  // Filter connections by search
  const filteredConnections = connections?.filter((conn: any) => {
    if (!searchQuery) return true
    const name = conn.otherUser?.name || conn.otherUser?.email || ''
    return name.toLowerCase().includes(searchQuery.toLowerCase())
  })

  // Filter requests (only received requests)
  const receivedRequests = requests?.filter((req: any) => req.direction === 'received') || []
  const filteredRequests = receivedRequests.filter((req: any) => {
    if (!searchQuery) return true
    const name = req.otherUser?.name || req.otherUser?.email || ''
    return name.toLowerCase().includes(searchQuery.toLowerCase())
  })

  // Get selected chat
  const selectedChat = selectedChatId ? chats?.find((c: any) => c.id === selectedChatId) : null

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Please sign in to view messages</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      {/* Two Panel Layout */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* Left Panel - Conversations List */}
        <div className="w-full md:w-96 bg-white border-r border-gray-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-white">
            <h1 className="text-2xl font-heading font-bold text-gray-900 mb-4">
              Messages
            </h1>
            
            {/* Tabs */}
            <div className="flex gap-1 mb-4">
              <button
                onClick={() => setActiveTab('chats')}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'chats'
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Chats
              </button>
              <button
                onClick={() => setActiveTab('connections')}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'connections'
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Connections
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all relative ${
                  activeTab === 'requests'
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Requests
                {filteredRequests.length > 0 && (
                  <span className="absolute top-1 right-2 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                    {filteredRequests.length}
                  </span>
                )}
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
              />
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {activeTab === 'chats' && (
              <ChatsList 
                chats={filteredChats} 
                isLoading={chatsLoading}
                selectedChatId={selectedChatId}
                onSelectChat={(chatId) => setSearchParams({ chat: chatId })}
              />
            )}
            {activeTab === 'connections' && (
              <ConnectionsList
                connections={filteredConnections}
                isLoading={connectionsLoading}
                chats={chats}
                onSelectChat={(chatId) => setSearchParams({ chat: chatId })}
              />
            )}
            {activeTab === 'requests' && (
              <RequestsList
                requests={filteredRequests}
                isLoading={requestsLoading}
                onAccept={(id) => acceptConnectionMutation.mutate(id)}
                onReject={(id) => rejectConnectionMutation.mutate(id)}
              />
            )}
          </div>
        </div>

        {/* Right Panel - Chat View */}
        <div className="flex-1 flex flex-col bg-gray-50 overflow-hidden">
          {selectedChat && currentUser ? (
            <ChatView chat={selectedChat} currentUserId={currentUser.uid} />
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <MessageSquare className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">Select a conversation to start messaging</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Chats List Component
function ChatsList({ 
  chats, 
  isLoading, 
  selectedChatId,
  onSelectChat 
}: { 
  chats: any[] | undefined
  isLoading: boolean
  selectedChatId: string | null
  onSelectChat: (chatId: string) => void
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600 text-sm">Loading chats...</p>
        </div>
      </div>
    )
  }

  if (!chats || chats.length === 0) {
    return (
      <div className="p-8 text-center">
        <MessageSquare className="h-10 w-10 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600 text-sm mb-1">No chats yet</p>
        <p className="text-gray-500 text-xs">
          Start connecting with others to begin messaging
        </p>
      </div>
    )
  }

  return (
    <div>
      {chats.map((chat: any) => (
        <div
          key={chat.id}
          onClick={() => onSelectChat(chat.id)}
          className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${
            selectedChatId === chat.id ? 'bg-primary-50 border-l-4 border-l-primary-500' : ''
          }`}
        >
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 relative">
              {chat.otherUser?.avatar ? (
                <img
                  src={chat.otherUser.avatar}
                  alt={chat.otherUser.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                chat.otherUser?.role === 'chef' ? (
                  <ChefHat className="h-6 w-6 text-primary-500" />
                ) : (
                  <User className="h-6 w-6 text-primary-500" />
                )
              )}
            </div>

            {/* Chat Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-gray-900 text-sm truncate">
                  {chat.otherUser?.name || chat.otherUser?.email || 'Unknown User'}
                </h3>
                {chat.lastMessage && (
                  <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                    {formatTime(chat.lastMessage.createdAt)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {chat.lastMessage ? (
                  <p className="text-sm text-gray-600 truncate flex-1">
                    {chat.lastMessage.text}
                  </p>
                ) : (
                  <p className="text-sm text-gray-400 italic">No messages yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Connections List Component
function ConnectionsList({
  connections,
  isLoading,
  chats,
  onSelectChat,
}: {
  connections: any[] | undefined
  isLoading: boolean
  chats?: any[]
  onSelectChat: (chatId: string) => void
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600 text-sm">Loading connections...</p>
        </div>
      </div>
    )
  }

  if (!connections || connections.length === 0) {
    return (
      <div className="p-8 text-center">
        <UserPlus className="h-10 w-10 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600 text-sm mb-1">No connections yet</p>
        <p className="text-gray-500 text-xs">
          Connect with others to start messaging
        </p>
      </div>
    )
  }

  return (
    <div>
      {connections.map((conn: any) => {
        const chat = chats?.find((c: any) => c.connectionId === conn.id)
        
        return (
          <div
            key={conn.id}
            onClick={async () => {
              if (chat) {
                onSelectChat(chat.id)
              } else {
                try {
                  const newChat = await messagingService.getOrCreateChat(conn.id)
                  onSelectChat(newChat.id)
                } catch (error: any) {
                  toast.error(error.message || 'Failed to start chat')
                }
              }
            }}
            className="p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                {conn.otherUser?.avatar ? (
                  <img
                    src={conn.otherUser.avatar}
                    alt={conn.otherUser.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  conn.otherUser?.role === 'chef' ? (
                    <ChefHat className="h-6 w-6 text-primary-500" />
                  ) : (
                    <User className="h-6 w-6 text-primary-500" />
                  )
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 text-sm mb-1">
                  {conn.otherUser?.name || conn.otherUser?.email || 'Unknown User'}
                </h3>
                <p className="text-xs text-gray-600 capitalize">
                  {conn.otherUser?.role}
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Requests List Component
function RequestsList({
  requests,
  isLoading,
  onAccept,
  onReject,
}: {
  requests: any[]
  isLoading: boolean
  onAccept: (id: string) => void
  onReject: (id: string) => void
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600 text-sm">Loading requests...</p>
        </div>
      </div>
    )
  }

  if (requests.length === 0) {
    return (
      <div className="p-8 text-center">
        <UserPlus className="h-10 w-10 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600 text-sm mb-1">No connection requests</p>
        <p className="text-gray-500 text-xs">You're all caught up!</p>
      </div>
    )
  }

  return (
    <div>
      {requests.map((req: any) => (
        <div
          key={req.id}
          className="p-4 border-b border-gray-100"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
              {req.otherUser?.avatar ? (
                <img
                  src={req.otherUser.avatar}
                  alt={req.otherUser.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                req.otherUser?.role === 'chef' ? (
                  <ChefHat className="h-6 w-6 text-primary-500" />
                ) : (
                  <User className="h-6 w-6 text-primary-500" />
                )
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-sm mb-1">
                {req.otherUser?.name || req.otherUser?.email || 'Unknown User'}
              </h3>
              <p className="text-xs text-gray-600 capitalize">
                {req.otherUser?.role} wants to connect
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onReject(req.id)}
                className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <X className="h-4 w-4 text-gray-600" />
              </button>
              <button
                onClick={() => onAccept(req.id)}
                className="p-2 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Chat View Component
function ChatView({ chat, currentUserId }: { chat: any; currentUserId: string }) {
  const queryClient = useQueryClient()
  const [messages, setMessages] = useState<any[]>([])
  const [messageText, setMessageText] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [otherUserTyping, setOtherUserTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const typingStatusTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Real-time messages subscription
  useEffect(() => {
    if (!chat?.id) return

    const messagesRef = collection(db, 'chats', chat.id, 'messages')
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
        
        // Mark messages as read
        const unreadMessages = msgs.filter(
          (msg: any) => msg.senderId !== currentUserId && !msg.readBy?.includes(currentUserId)
        )
        if (unreadMessages.length > 0) {
          messagingService.markMessagesAsRead(chat.id).catch(console.error)
        }
      },
      (error) => {
        console.error('Messages subscription error:', error)
      }
    )

    return unsubscribe
  }, [chat?.id, currentUserId])

  // Real-time typing status subscription
  useEffect(() => {
    if (!chat?.id) return

    const chatDocRef = doc(db, 'chats', chat.id)
    const unsubscribe = onSnapshot(chatDocRef, (docSnapshot) => {
      const chatData = docSnapshot.data()
      const typing = chatData?.typing || {}
      const otherUserId = chat.otherUser?.id
      
      if (otherUserId && typing[otherUserId]) {
        const typingTimestamp = typing[otherUserId]
        const now = Timestamp.now()
        const typingTime = typingTimestamp?.toMillis ? typingTimestamp.toMillis() : 0
        const timeDiff = now.toMillis() - typingTime
        
        // Show typing if updated within last 3 seconds
        setOtherUserTyping(timeDiff < 3000)
      } else {
        setOtherUserTyping(false)
      }
    })

    return unsubscribe
  }, [chat?.id, chat.otherUser?.id])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, otherUserTyping])

  // Handle typing indicator
  const handleTyping = (text: string) => {
    setMessageText(text)
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }
    
    // Clear existing typing status timeout
    if (typingStatusTimeoutRef.current) {
      clearTimeout(typingStatusTimeoutRef.current)
    }

    // If user is typing and not already marked as typing
    if (text.length > 0 && !isTyping) {
      setIsTyping(true)
      messagingService.updateTypingStatus(chat.id, true).catch(console.error)
    }

    // Stop typing after 3 seconds of no input
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false)
      messagingService.updateTypingStatus(chat.id, false).catch(console.error)
      typingStatusTimeoutRef.current = null
    }, 3000)
  }

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!chat?.id) throw new Error('No active chat')
      return await messagingService.sendMessage(chat.id, text)
    },
    onSuccess: () => {
      setMessageText('')
      setIsTyping(false)
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
      messagingService.updateTypingStatus(chat.id, false).catch(console.error)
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

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Chat Header */}
      <div className="p-4 border-b border-gray-200 bg-white flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
            {chat.otherUser?.avatar ? (
              <img
                src={chat.otherUser.avatar}
                alt={chat.otherUser.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              chat.otherUser?.role === 'chef' ? (
                <ChefHat className="h-5 w-5 text-primary-500" />
              ) : (
                <User className="h-5 w-5 text-primary-500" />
              )
            )}
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">
              {chat.otherUser?.name || chat.otherUser?.email || 'Unknown User'}
            </h2>
            {otherUserTyping ? (
              <p className="text-xs text-primary-500 italic">typing...</p>
            ) : (
              <p className="text-xs text-gray-500 capitalize">
                {chat.otherUser?.role}
              </p>
            )}
          </div>
        </div>
        <button className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          <MoreVertical className="h-5 w-5 text-gray-600" />
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 bg-gray-50 min-h-0 scrollbar-hide">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No messages yet. Start the conversation!</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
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
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                      isOwn
                        ? 'bg-primary-500 text-white rounded-br-sm'
                        : 'bg-white text-gray-900 shadow-sm rounded-bl-sm'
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
            {otherUserTyping && (
              <div className="flex justify-start">
                <div className="bg-white px-4 py-2 rounded-2xl rounded-bl-sm shadow-sm">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-gray-200 bg-white flex-shrink-0">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <input
            type="text"
            value={messageText}
            onChange={(e) => handleTyping(e.target.value)}
            onBlur={() => {
              setIsTyping(false)
              messagingService.updateTypingStatus(chat.id, false).catch(console.error)
            }}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2.5 border border-gray-300 rounded-full focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            disabled={sendMessageMutation.isPending}
          />
          <button
            type="submit"
            disabled={!messageText.trim() || sendMessageMutation.isPending}
            className="p-2.5 bg-primary-500 text-white rounded-full hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  )
}

// Helper function to format time
function formatTime(timestamp: any): string {
  if (!timestamp) return ''
  
  const date = timestamp.seconds 
    ? new Date(timestamp.seconds * 1000)
    : timestamp instanceof Date 
    ? timestamp 
    : new Date(timestamp)
  
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 7) {
    return date.toLocaleDateString()
  } else if (days > 0) {
    return `${days}d ago`
  } else if (hours > 0) {
    return `${hours}h ago`
  } else if (minutes > 0) {
    return `${minutes}m ago`
  } else {
    return 'Just now'
  }
}
