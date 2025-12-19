import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MessageSquare, UserPlus, Check, X, User, ChefHat, Search } from 'lucide-react'
import { connectionService, messagingService } from '../services/firebase'
import { auth } from '../config/firebase'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import toast from 'react-hot-toast'

type TabType = 'chats' | 'connections' | 'requests'

export default function MessagesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<TabType>('chats')
  const [searchQuery, setSearchQuery] = useState('')

  // Get current user
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      return new Promise((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          unsubscribe()
          resolve(user)
        })
      })
    },
  })

  // Get chats
  const { data: chats, isLoading: chatsLoading, error: chatsError } = useQuery({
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
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
            Messages
          </h1>
          <p className="text-gray-600 text-lg">
            Connect and chat with your culinary network
          </p>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-xl shadow-sm p-1 mb-6 flex gap-1"
        >
          <button
            onClick={() => setActiveTab('chats')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'chats'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            Chats
          </button>
          <button
            onClick={() => setActiveTab('connections')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'connections'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            Connections
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all relative ${
              activeTab === 'requests'
                ? 'bg-primary-500 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            Requests
            {filteredRequests.length > 0 && (
              <span className="absolute top-1 right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {filteredRequests.length}
              </span>
            )}
          </button>
        </motion.div>

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mb-6"
        >
          <Input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search className="h-4 w-4" />}
          />
        </motion.div>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          {activeTab === 'chats' && (
            <ChatsTab chats={filteredChats} isLoading={chatsLoading} />
          )}
          {activeTab === 'connections' && (
            <ConnectionsTab
              connections={filteredConnections}
              isLoading={connectionsLoading}
              chats={chats}
            />
          )}
          {activeTab === 'requests' && (
            <RequestsTab
              requests={filteredRequests}
              isLoading={requestsLoading}
              onAccept={(id) => acceptConnectionMutation.mutate(id)}
              onReject={(id) => rejectConnectionMutation.mutate(id)}
            />
          )}
        </motion.div>
      </div>
    </div>
  )
}

// Chats Tab Component
function ChatsTab({ chats, isLoading }: { chats: any[] | undefined; isLoading: boolean }) {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading chats...</p>
        </div>
      </div>
    )
  }

  if (!chats || chats.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No chats yet</p>
        <p className="text-gray-500 text-sm">
          Start connecting with others to begin messaging
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {chats.map((chat: any) => (
        <motion.div
          key={chat.id}
          whileHover={{ scale: 1.01 }}
          className="bg-white rounded-xl shadow-sm p-4 hover:shadow-md transition-all cursor-pointer"
          onClick={() => navigate(`/messages/${chat.id}`)}
        >
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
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
                <h3 className="font-semibold text-gray-900 truncate">
                  {chat.otherUser?.name || chat.otherUser?.email || 'Unknown User'}
                </h3>
                {chat.lastMessage && (
                  <span className="text-xs text-gray-500 ml-2">
                    {new Date(chat.lastMessage.createdAt?.seconds * 1000).toLocaleDateString()}
                  </span>
                )}
              </div>
              {chat.lastMessage && (
                <p className="text-sm text-gray-600 truncate">
                  {chat.lastMessage.text}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  )
}

// Connections Tab Component
function ConnectionsTab({
  connections,
  isLoading,
  chats,
}: {
  connections: any[] | undefined
  isLoading: boolean
  chats?: any[]
}) {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading connections...</p>
        </div>
      </div>
    )
  }

  if (!connections || connections.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <UserPlus className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No connections yet</p>
        <p className="text-gray-500 text-sm">
          Connect with others to start messaging
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {connections.map((conn: any) => {
        // Find the chat for this connection
        const chat = chats?.find((c: any) => c.connectionId === conn.id)
        
        return (
          <motion.div
            key={conn.id}
            whileHover={{ scale: 1.01 }}
            className="bg-white rounded-xl shadow-sm p-4 hover:shadow-md transition-all cursor-pointer"
            onClick={async () => {
              // Navigate directly to chat if it exists
              if (chat) {
                navigate(`/messages/${chat.id}`)
              } else {
                // Get or create chat for this connection
                try {
                  const newChat = await messagingService.getOrCreateChat(conn.id)
                  navigate(`/messages/${newChat.id}`)
                } catch (error: any) {
                  console.error('Failed to get or create chat:', error)
                  toast.error(error.message || 'Failed to start chat')
                }
              }
            }}
          >
            <div className="flex items-center gap-4">
              {/* Avatar */}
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

              {/* Connection Info */}
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 mb-1">
                  {conn.otherUser?.name || conn.otherUser?.email || 'Unknown User'}
                </h3>
                <p className="text-sm text-gray-600 capitalize">
                  {conn.otherUser?.role}
                </p>
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

// Requests Tab Component
function RequestsTab({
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
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading requests...</p>
        </div>
      </div>
    )
  }

  if (requests.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-12 text-center">
        <UserPlus className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 text-lg mb-2">No connection requests</p>
        <p className="text-gray-500 text-sm">
          You're all caught up!
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {requests.map((req: any) => (
        <motion.div
          key={req.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-4"
        >
          <div className="flex items-center gap-4">
            {/* Avatar */}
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

            {/* Request Info */}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 mb-1">
                {req.otherUser?.name || req.otherUser?.email || 'Unknown User'}
              </h3>
              <p className="text-sm text-gray-600 capitalize">
                {req.otherUser?.role} wants to connect with you
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onReject(req.id)}
                className="p-2"
              >
                <X className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                onClick={() => onAccept(req.id)}
                className="p-2"
              >
                <Check className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  )
}

