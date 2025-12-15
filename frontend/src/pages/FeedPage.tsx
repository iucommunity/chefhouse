import PostCard from '../components/cards/PostCard'

export default function FeedPage() {
  // Mock data - will be replaced with API call
  const posts = [
    {
      id: '1',
      author: {
        name: 'Marco Rossi',
        avatar: 'https://images.unsplash.com/photo-1581299894007-aaa50297cf16?w=200',
        verified: true,
      },
      content: 'Just finished preparing tonight\'s special - handmade pasta with truffle cream sauce. The aroma in the kitchen is incredible! 🍝✨',
      images: ['https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800'],
      likes: 234,
      comments: 45,
      createdAt: '2h ago',
      restaurant: {
        name: 'The Gourmet Kitchen',
        id: '1',
      },
    },
    {
      id: '2',
      author: {
        name: 'Yuki Tanaka',
        avatar: 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=200',
        verified: true,
      },
      content: 'Fresh sashimi platter for today\'s omakase menu. Each piece is carefully selected and prepared with precision. 🍣',
      images: [
        'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=800',
        'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=800',
      ],
      likes: 456,
      comments: 78,
      createdAt: '5h ago',
      restaurant: {
        name: 'Sakura Sushi',
        id: '2',
      },
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-8 max-w-2xl">
        <h1 className="text-3xl font-heading font-bold text-gray-900 mb-6">
          Your Feed
        </h1>
        
        <div className="space-y-6">
          {posts.map((post) => (
            <PostCard key={post.id} {...post} />
          ))}
        </div>
      </div>
    </div>
  )
}

