import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { auth } from '../config/firebase'
import { connectionService } from '../services/firebase'
import Button from './ui/Button'
import { UserPlus, Check, X, MessageSquare } from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

interface ConnectionButtonProps {
  targetUserId: string
  className?: string
  variant?: 'default' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export default function ConnectionButton({
  targetUserId,
  className = '',
  variant = 'default',
  size = 'md',
}: ConnectionButtonProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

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

  const currentUserId = (currentUser as any)?.uid

  // Don't show button if viewing own profile
  if (!currentUserId || currentUserId === targetUserId) {
    return null
  }

  // Get connection status
  const { data: connections } = useQuery({
    queryKey: ['connections', 'all'],
    queryFn: async () => {
      return await connectionService.getConnections()
    },
    enabled: !!currentUserId,
  })

  // Find connection with this user
  const connection = connections?.find((conn: any) => {
    return (
      (conn.fromUserId === currentUserId && conn.toUserId === targetUserId) ||
      (conn.fromUserId === targetUserId && conn.toUserId === currentUserId)
    )
  })

  // Request connection mutation
  const requestConnectionMutation = useMutation({
    mutationFn: async () => {
      return await connectionService.requestConnection(targetUserId)
    },
    onSuccess: () => {
      toast.success('Connection request sent')
      queryClient.invalidateQueries({ queryKey: ['connections'] })
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send connection request')
    },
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

  if (!connection) {
    // No connection - show request button
    return (
      <Button
        variant={variant}
        size={size}
        onClick={() => requestConnectionMutation.mutate()}
        disabled={requestConnectionMutation.isPending}
        className={className}
      >
        <UserPlus className="h-4 w-4 mr-2" />
        {requestConnectionMutation.isPending ? 'Sending...' : 'Connect'}
      </Button>
    )
  }

  if (connection.status === 'requested') {
    if (connection.direction === 'sent') {
      // Request sent - show pending
      return (
        <Button variant="secondary" size={size} disabled className={className}>
          <Check className="h-4 w-4 mr-2" />
          Request Sent
        </Button>
      )
    } else {
      // Request received - show accept/reject
      return (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size={size}
            onClick={() => rejectConnectionMutation.mutate(connection.id)}
            disabled={rejectConnectionMutation.isPending}
            className={className}
          >
            <X className="h-4 w-4" />
          </Button>
          <Button
            size={size}
            onClick={() => acceptConnectionMutation.mutate(connection.id)}
            disabled={acceptConnectionMutation.isPending}
            className={className}
          >
            <Check className="h-4 w-4 mr-2" />
            Accept
          </Button>
        </div>
      )
    }
  }

  if (connection.status === 'accepted') {
    // Connection accepted - show message button
    return (
      <Button
        variant={variant}
        size={size}
        onClick={async () => {
          // Find or navigate to chat
          const chats = await connectionService.getConnections({ status: 'accepted' })
          const conn = chats.find((c: any) => c.id === connection.id)
          if (conn) {
            navigate(`/messages?connectionId=${connection.id}`)
          } else {
            navigate('/messages')
          }
        }}
        className={className}
      >
        <MessageSquare className="h-4 w-4 mr-2" />
        Message
      </Button>
    )
  }

  if (connection.status === 'blocked') {
    // Connection blocked - show nothing or unblock option
    return null
  }

  return null
}

