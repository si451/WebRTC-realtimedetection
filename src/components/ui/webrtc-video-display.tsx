"use client"

import React, { useRef, useEffect, useState } from 'react'

interface WebRTCVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function WebRTCVideoDisplay({
  videoStream,
  className = ""
}: WebRTCVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [streamId, setStreamId] = useState<string>('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string>('')
  const [videoReady, setVideoReady] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('🎬 WEBRTC VIDEO: Setting stream', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().length
      })

      setStreamId(videoStream.id)
      setError('')
      setVideoReady(false)

      // WebRTC-specific video setup
      try {
        // Remove all existing event listeners first
        video.removeEventListener('loadedmetadata', handleLoadedMetadata)
        video.removeEventListener('canplay', handleCanPlay)
        video.removeEventListener('playing', handlePlaying)
        video.removeEventListener('error', handleError)

        // Clear existing stream
        video.srcObject = null
        video.load()

        // Set new stream
        video.srcObject = videoStream
        
        // Force video format compatibility for WebRTC
        try {
          // Set video element properties for WebRTC compatibility
          video.preload = 'metadata'
          video.autoplay = true
          video.muted = true
          video.playsInline = true
          
          // CRITICAL: Force WebRTC stream acceptance
          video.setAttribute('data-webrtc', 'true')
          
          // Force video to load metadata
          video.load()
          
          console.log('🔧 WEBRTC VIDEO: Video element configured for compatibility')
          
          // CRITICAL: Force WebRTC stream decoding
          setTimeout(() => {
            if (video.videoWidth === 0 && video.videoHeight === 0) {
              console.log('🔄 WEBRTC VIDEO: Forcing stream re-application...')
              // Remove and re-add stream to force decoding
              const currentStream = video.srcObject
              video.srcObject = null
              video.load()
              setTimeout(() => {
                video.srcObject = currentStream
                console.log('🔄 WEBRTC VIDEO: Stream re-applied, forcing play...')
                video.play().catch(err => console.warn('⚠️ WEBRTC VIDEO: Play failed after re-apply:', err))
              }, 100)
            }
          }, 2000)
          
        } catch (compatError) {
          console.warn('⚠️ WEBRTC VIDEO: Could not configure video compatibility:', compatError)
        }
        
        // Add event listeners BEFORE trying to play
        video.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true })
        video.addEventListener('canplay', handleCanPlay, { once: true })
        video.addEventListener('playing', handlePlaying, { once: true })
        video.addEventListener('error', handleError, { once: true })

        console.log('✅ WEBRTC VIDEO: Stream set, waiting for metadata...')
        
        // ADD METADATA DETECTION LOGGING
        console.log('🔍 WEBRTC VIDEO: Monitoring for metadata events...')
        
        // Check if metadata is already available
        setTimeout(() => {
          console.log('🔍 WEBRTC VIDEO: Metadata check after 1s:', {
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            readyState: video.readyState,
            duration: video.duration,
            hasVideoData: video.videoWidth > 0 && video.videoHeight > 0
          })
        }, 1000)
        
        // Check again after 3 seconds
        setTimeout(() => {
          console.log('🔍 WEBRTC VIDEO: Metadata check after 3s:', {
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            readyState: video.readyState,
            duration: video.duration,
            hasVideoData: video.videoWidth > 0 && video.videoHeight > 0
          })
        }, 3000)
        
        // Check again after 5 seconds
        setTimeout(() => {
          console.log('🔍 WEBRTC VIDEO: Metadata check after 5s:', {
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            readyState: video.readyState,
            duration: video.duration,
            hasVideoData: video.videoWidth > 0 && video.videoHeight > 0
          })
        }, 5000)
        
      } catch (err) {
        console.error('❌ WEBRTC VIDEO: Error setting stream:', err)
        setError('Failed to set video stream')
      }
    } else {
      video.srcObject = null
      setIsPlaying(false)
      setStreamId('')
      setVideoReady(false)
    }
  }, [videoStream])

  const handleLoadedMetadata = () => {
    console.log('📊 WEBRTC VIDEO: Metadata loaded event fired!')
    console.log('📊 WEBRTC VIDEO: Video dimensions at metadata:', {
      width: videoRef.current?.videoWidth,
      height: videoRef.current?.videoHeight,
      readyState: videoRef.current?.readyState
    })
    setVideoReady(true)
    
    // Try to play after metadata is loaded
    if (videoRef.current) {
      videoRef.current.play().catch((err) => {
        console.warn('⚠️ WEBRTC VIDEO: Play failed after metadata:', err)
      })
    }
  }

  const handleCanPlay = () => {
    console.log('🎯 WEBRTC VIDEO: Can play')
    
    // Try to play after canplay event
    if (videoRef.current) {
      videoRef.current.play().catch((err) => {
        console.warn('⚠️ WEBRTC VIDEO: Play failed after canplay:', err)
      })
    }
  }

  const handlePlaying = () => {
    console.log('🎬 WEBRTC VIDEO: Playing event fired')
    setIsPlaying(true)
  }

  const handleError = (e: Event) => {
    console.error('❌ WEBRTC VIDEO: Error:', e)
    setError('Video playback error')
  }

  // Monitor video dimensions
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const checkDimensions = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        console.log('📐 WEBRTC VIDEO: Dimensions detected:', {
          width: video.videoWidth,
          height: video.videoHeight
        })
      }
    }

    const interval = setInterval(checkDimensions, 1000)
    return () => clearInterval(interval)
  }, [])

  const forceRefresh = () => {
    if (videoRef.current && videoStream) {
      console.log('🔄 WEBRTC VIDEO: Force refresh clicked')
      
      const video = videoRef.current
      
      // Remove all event listeners
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('playing', handlePlaying)
      video.removeEventListener('error', handleError)
      
      // Reset video element
      video.srcObject = null
      video.load()
      
      // Re-add stream
      setTimeout(() => {
        if (video && videoStream) {
          video.srcObject = videoStream
          video.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true })
          video.addEventListener('canplay', handleCanPlay, { once: true })
          video.addEventListener('playing', handlePlaying, { once: true })
          video.addEventListener('error', handleError, { once: true })
        }
      }, 100)
    }
  }

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
      {/* WebRTC Video Element */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        controls={false}
        preload="metadata"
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
        <div className="absolute top-4 left-4 bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🔵 WebRTC Video
        </div>
      )}
      
      {/* Debug Info */}
      {videoStream && (
        <div className="absolute bottom-4 left-4 bg-black/80 text-white p-3 rounded text-xs space-y-1">
          <div>Stream: {streamId}</div>
          <div>Playing: {isPlaying ? 'Yes' : 'No'}</div>
          <div>Tracks: {videoStream.getTracks().length}</div>
          <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
          <div>Video Ready: {videoReady ? 'Yes' : 'No'}</div>
          <div>Ready State: {videoRef.current?.readyState || 'Unknown'}</div>
          <div>Video Width: {videoRef.current?.videoWidth || 0}</div>
          <div>Video Height: {videoRef.current?.videoHeight || 0}</div>
        </div>
      )}
      
      {/* Error Display */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">❌</div>
            <div className="text-xl">Error: {error}</div>
          </div>
        </div>
      )}
      
      {/* Video Loading Overlay */}
      {videoStream && !isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">⏳</div>
            <div className="text-xl">WebRTC Video Loading...</div>
            <div className="text-sm text-slate-300 mt-2">
              Stream received, waiting for video metadata
            </div>
            <button
              onClick={forceRefresh}
              className="mt-4 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded text-white"
            >
              🔄 Force Refresh
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
