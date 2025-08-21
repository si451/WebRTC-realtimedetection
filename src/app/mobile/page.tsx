'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function MobileLandingPage() {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const createSessionAndRedirect = async () => {
      try {
        setIsLoading(true)
        
        // Create a new session
        const response = await fetch('/api/create-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          throw new Error('Failed to create session')
        }

        const data = await response.json()
        const { sessionId } = data

        if (sessionId) {
          // Redirect to the mobile client page with the session ID
          router.push(`/mobile/${sessionId}`)
        } else {
          throw new Error('No session ID received')
        }
      } catch (err) {
        console.error('Error creating session:', err)
        setError(err instanceof Error ? err.message : 'Unknown error')
        setIsLoading(false)
      }
    }

    createSessionAndRedirect()
  }, [router])

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center text-red-400">
          <h1 className="text-2xl font-bold mb-4">Error</h1>
          <p className="mb-4">{error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center text-slate-400">
        <div className="text-4xl mb-4">📱</div>
        <h1 className="text-2xl font-bold mb-2">Mobile Client</h1>
        <p>Creating session...</p>
        <div className="mt-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
        </div>
      </div>
    </div>
  )
}
