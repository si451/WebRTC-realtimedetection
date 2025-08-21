"use client"

import React, { useRef, useEffect, useState } from 'react'

interface AggressiveVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function AggressiveVideoDisplay({
  videoStream,
  className = ""
}: AggressiveVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const playPromiseRef = useRef<Promise<void> | null>(null)
  const [streamId, setStreamId] = useState<string>('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string>('')
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('🎬 AggressiveVideoDisplay: Setting new stream', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().length
      })

      setStreamId(videoStream.id)
      setError('')

      // Strategy 1: Direct assignment
      try {
        video.srcObject = videoStream
        console.log('✅ Strategy 1: Direct srcObject assignment')
        
        // Force video element properties
        video.muted = true
        video.autoplay = true
        video.playsInline = true
        video.controls = false
        video.preload = 'auto'
        
        // Set explicit dimensions
        video.width = 1280
        video.height = 720
        video.style.width = '100%'
        video.style.height = '100%'
        video.style.objectFit = 'cover'
        
                 // Coordinated play function
         const coordinatedPlay = async () => {
           // Cancel any existing play promise
           if (playPromiseRef.current) {
             try {
               await playPromiseRef.current
             } catch (e) {
               // Ignore errors from cancelled play
             }
             playPromiseRef.current = null
           }
           
           try {
             playPromiseRef.current = video.play()
             await playPromiseRef.current
             setIsPlaying(true)
             console.log('🎥 Video playing successfully')
             playPromiseRef.current = null
           } catch (err) {
             console.warn('⚠️ Play failed:', err)
             playPromiseRef.current = null
             
             // Try again after metadata loads
             video.addEventListener('loadedmetadata', () => {
               console.log('📊 Metadata loaded, trying play again...')
               coordinatedPlay()
             }, { once: true })
           }
         }
         
         // Start coordinated play
         coordinatedPlay()
        
      } catch (err) {
        console.error('❌ Error in Strategy 1:', err)
        setError('Failed to set video stream')
      }

    } else {
      video.srcObject = null
      setIsPlaying(false)
      setStreamId('')
    }
  }, [videoStream])

  // Monitor video element state and dimensions
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const updateDimensions = () => {
      setVideoDimensions({
        width: video.videoWidth || video.offsetWidth || 0,
        height: video.videoHeight || video.offsetHeight || 0
      })
    }

    const handlePlay = () => {
      setIsPlaying(true)
      console.log('🎬 Video play event fired')
      updateDimensions()
    }

    const handlePause = () => {
      setIsPlaying(false)
      console.log('⏸️ Video pause event fired')
    }

    const handleLoadedData = () => {
      console.log('📊 Video data loaded')
      updateDimensions()
    }

    const handleCanPlay = () => {
      console.log('🎯 Video can play')
      updateDimensions()
    }

    const handleLoadedMetadata = () => {
      console.log('📋 Video metadata loaded')
      updateDimensions()
    }

    const handleError = (e: Event) => {
      console.error('❌ Video error:', e)
      setError('Video playback error')
    }

    // Add all event listeners
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('loadeddata', handleLoadedData)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('error', handleError)

    // Monitor dimensions periodically
    const dimensionInterval = setInterval(updateDimensions, 1000)

    return () => {
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('loadeddata', handleLoadedData)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('error', handleError)
      clearInterval(dimensionInterval)
    }
  }, [])

  // Force refresh video element
  const forceRefresh = () => {
    if (videoRef.current && videoStream) {
      console.log('🔄 Force refreshing video element...')
      const video = videoRef.current
      
      // Cancel any existing play promise
      if (playPromiseRef.current) {
        playPromiseRef.current.catch(() => {})
        playPromiseRef.current = null
      }
      
      // Clear and reset
      video.srcObject = null
      video.load()
      
      setTimeout(() => {
        video.srcObject = videoStream
        
        // Use coordinated play
        const coordinatedPlay = async () => {
          try {
            playPromiseRef.current = video.play()
            await playPromiseRef.current
            setIsPlaying(true)
            console.log('🎥 Force refresh play successful')
            playPromiseRef.current = null
          } catch (err) {
            console.warn('⚠️ Force refresh play failed:', err)
            playPromiseRef.current = null
          }
        }
        
        coordinatedPlay()
      }, 200) // Increased delay to ensure proper cleanup
    }
  }

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
      {/* Video Element with explicit attributes */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        controls={false}
        preload="auto"
        width="1280"
        height="720"
        style={{
          minHeight: '400px',
          backgroundColor: '#000',
          display: 'block',
          objectFit: 'cover'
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
      
      {/* Enhanced Debug Info */}
      {videoStream && (
        <div className="absolute bottom-4 left-4 bg-black/80 text-white p-3 rounded text-xs space-y-1">
          <div>Stream: {streamId}</div>
          <div>Playing: {isPlaying ? 'Yes' : 'No'}</div>
          <div>Tracks: {videoStream.getTracks().length}</div>
          <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
          <div>Video: {videoDimensions.width}x{videoDimensions.height}</div>
          <div>Element: {videoRef.current?.offsetWidth || 0}x{videoRef.current?.offsetHeight || 0}</div>
        </div>
      )}
      
      {/* Error Display */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">❌</div>
            <div className="text-xl">Error: {error}</div>
            <button
              onClick={forceRefresh}
              className="mt-4 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded"
            >
              Force Refresh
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
                   const video = videoRef.current
                   
                   // Cancel any existing play promise
                   if (playPromiseRef.current) {
                     playPromiseRef.current.catch(() => {})
                     playPromiseRef.current = null
                   }
                   
                   // Use coordinated play
                   const coordinatedPlay = async () => {
                     try {
                       playPromiseRef.current = video.play()
                       await playPromiseRef.current
                       setIsPlaying(true)
                       console.log('🎥 Manual play successful')
                       playPromiseRef.current = null
                     } catch (err) {
                       console.warn('⚠️ Manual play failed:', err)
                       playPromiseRef.current = null
                     }
                   }
                   
                   coordinatedPlay()
                 }
               }}
               className="mt-4 bg-green-500 hover:bg-green-600 px-6 py-3 rounded-lg text-lg font-medium"
             >
               Play Video
             </button>
            <button
              onClick={forceRefresh}
              className="mt-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded block w-full"
            >
              Force Refresh
            </button>
          </div>
        </div>
      )}
      
      {/* Force Refresh Button (always visible when streaming) */}
      {videoStream && (
        <button
          onClick={forceRefresh}
          className="absolute top-4 right-4 bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs"
        >
          🔄
        </button>
      )}
    </div>
  )
}
