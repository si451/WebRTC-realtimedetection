"use client"

import React, { useRef, useEffect, useState } from 'react'

interface RobustVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function RobustVideoDisplay({
  videoStream,
  className = ""
}: RobustVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [streamId, setStreamId] = useState<string>('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('🎬 RobustVideoDisplay: Setting new stream', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().length
      })

      // Store stream ID to track changes
      setStreamId(videoStream.id)
      setError('')

      // Clear any existing stream first
      video.srcObject = null
      
      // Small delay to ensure cleanup
      setTimeout(() => {
        try {
          // Set the new stream
          video.srcObject = videoStream
          console.log('✅ Stream set to video element')
          
          // Force play with multiple attempts
          const playVideo = async () => {
            try {
              await video.play()
              setIsPlaying(true)
              console.log('🎥 Video playing successfully')
            } catch (playError) {
              console.warn('⚠️ First play attempt failed:', playError)
              
              // Try again after a short delay
              setTimeout(async () => {
                try {
                  await video.play()
                  setIsPlaying(true)
                  console.log('🎥 Video playing on second attempt')
                } catch (secondError) {
                  console.error('❌ Second play attempt failed:', secondError)
                  setError('Video play failed')
                }
              }, 500)
            }
          }

          // Start playing when metadata is loaded
          video.addEventListener('loadedmetadata', playVideo, { once: true })
          
          // Also try to play when can play
          video.addEventListener('canplay', playVideo, { once: true })
          
          // Force play after a delay
          setTimeout(playVideo, 100)
          
        } catch (err) {
          console.error('❌ Error setting stream:', err)
          setError('Failed to set video stream')
        }
      }, 100)

    } else {
      // Clear stream
      video.srcObject = null
      setIsPlaying(false)
      setStreamId('')
    }
  }, [videoStream])

  // Monitor video element state
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handlePlay = () => {
      setIsPlaying(true)
      console.log('🎬 Video play event fired')
    }

    const handlePause = () => {
      setIsPlaying(false)
      console.log('⏸️ Video pause event fired')
    }

    const handleLoadedData = () => {
      console.log('📊 Video data loaded')
    }

    const handleCanPlay = () => {
      console.log('🎯 Video can play')
    }

    const handleError = (e: Event) => {
      console.error('❌ Video error:', e)
      setError('Video playback error')
    }

    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('loadeddata', handleLoadedData)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('error', handleError)

    return () => {
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('loadeddata', handleLoadedData)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('error', handleError)
    }
  }, [])

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
      {/* Video Element */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        controls={false}
        preload="auto"
        style={{
          minHeight: '400px',
          backgroundColor: '#000',
          display: 'block'
        }}
      />
      
      {/* Loading State */}
      {!videoStream && (
        <div className="absolute inset-0 flex items-center justify-center text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">📹</div>
            <div className="text-xl">Waiting for video stream...</div>
          </div>
        </div>
      )}
      
      {/* Stream Info */}
      {videoStream && (
        <div className="absolute top-4 left-4 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🔴 LIVE
        </div>
      )}
      
      {/* Debug Info */}
      {videoStream && (
        <div className="absolute bottom-4 left-4 bg-black/80 text-white p-2 rounded text-xs">
          <div>Stream: {streamId}</div>
          <div>Playing: {isPlaying ? 'Yes' : 'No'}</div>
          <div>Tracks: {videoStream.getTracks().length}</div>
          <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
        </div>
      )}
      
      {/* Error Display */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">❌</div>
            <div className="text-xl">Error: {error}</div>
            <button
              onClick={() => {
                if (videoRef.current && videoStream) {
                  videoRef.current.srcObject = videoStream
                  videoRef.current.play().catch(console.error)
                }
              }}
              className="mt-4 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      
      {/* Manual Play Button */}
      {videoStream && !isPlaying && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">▶️</div>
            <div className="text-xl">Click to play video</div>
            <button
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.play().catch(console.error)
                }
              }}
              className="mt-4 bg-green-500 hover:bg-green-600 px-6 py-3 rounded-lg text-lg font-medium"
            >
              Play Video
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
