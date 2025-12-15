import axios from 'axios'

interface UnsplashImage {
  id: string
  url: string
  fullUrl: string
  thumbUrl: string
  alt: string
  photographer: string
  photographerUrl: string
}

class ImageService {
  private unsplashApiKey: string
  private unsplashBaseUrl = 'https://api.unsplash.com'
  private pexelsApiKey?: string
  private pexelsBaseUrl = 'https://api.pexels.com/v1'

  constructor() {
    this.unsplashApiKey = process.env.UNSPLASH_ACCESS_KEY || ''
    this.pexelsApiKey = process.env.PEXELS_API_KEY
  }

  async searchUnsplash(query: string, count: number = 10): Promise<UnsplashImage[]> {
    try {
      const response = await axios.get(`${this.unsplashBaseUrl}/search/photos`, {
        params: {
          query,
          per_page: count,
          orientation: 'landscape',
          client_id: this.unsplashApiKey,
        },
      })

      return response.data.results.map((photo: any) => ({
        id: photo.id,
        url: photo.urls.regular,
        fullUrl: photo.urls.full,
        thumbUrl: photo.urls.thumb,
        alt: photo.alt_description || query,
        photographer: photo.user.name,
        photographerUrl: photo.user.links.html,
      }))
    } catch (error) {
      console.error('Unsplash API error:', error)
      // Fallback to Pexels if available
      if (this.pexelsApiKey) {
        return this.searchPexels(query, count)
      }
      throw error
    }
  }

  async searchPexels(query: string, count: number = 10): Promise<UnsplashImage[]> {
    if (!this.pexelsApiKey) {
      throw new Error('Pexels API key not configured')
    }

    try {
      const response = await axios.get(`${this.pexelsBaseUrl}/search`, {
        params: {
          query,
          per_page: count,
          orientation: 'landscape',
        },
        headers: {
          Authorization: this.pexelsApiKey,
        },
      })

      return response.data.photos.map((photo: any) => ({
        id: photo.id.toString(),
        url: photo.src.large,
        fullUrl: photo.src.original,
        thumbUrl: photo.src.medium,
        alt: photo.alt || query,
        photographer: photo.photographer,
        photographerUrl: photo.photographer_url,
      }))
    } catch (error) {
      console.error('Pexels API error:', error)
      throw error
    }
  }

  async getRestaurantImages(cuisine: string, type: 'food' | 'ambiance' = 'food'): Promise<UnsplashImage[]> {
    const queries = {
      food: `${cuisine} food dish restaurant`,
      ambiance: `${cuisine} restaurant interior dining`,
    }

    return this.searchUnsplash(queries[type], 15)
  }

  async getChefPortrait(): Promise<UnsplashImage[]> {
    return this.searchUnsplash('professional chef portrait', 5)
  }
}

export default new ImageService()

