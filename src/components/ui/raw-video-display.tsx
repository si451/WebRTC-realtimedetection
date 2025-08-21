"use client"

import React, { useRef, useEffect, useState } from 'react'

interface RawVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function RawVideoDisplay({
  videoStream,
  className = ""
}: RawVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [streamId, setStreamId] = useState<string>('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('🎬 RAW VIDEO: Setting stream bypassing all processing', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().length
      })

      setStreamId(videoStream.id)
      setError('')

      // Direct assignment - no processing, no YOLO
      try {
        // Clear any existing stream first
        video.srcObject = null
        
        // Set the new stream
        video.srcObject = videoStream
        console.log('✅ RAW VIDEO: Direct stream assignment')
        
        // Ensure video element is properly configured
        video.muted = true
        video.autoplay = true
        video.playsInline = true
        video.controls = true
        video.preload = 'auto'
        
        // Force play with retry logic
        const attemptPlay = async () => {
          try {
            await video.play()
            setIsPlaying(true)
            console.log('🎥 RAW VIDEO: Playing successfully')
          } catch (err) {
            console.warn('⚠️ RAW VIDEO: Play failed, retrying...', err)
            
                         // Wait for video to be ready and try again
             video.addEventListener('canplay', async () => {
               try {
                 await video.play()
                 setIsPlaying(true)
                 console.log('🎥 RAW VIDEO: Play successful after canplay event')
               } catch (err2) {
                 console.error('❌ RAW VIDEO: All play attempts failed:', err2)
                 setError(`Play failed: ${err2 instanceof Error ? err2.message : 'Unknown error'}`)
               }
             }, { once: true })
          }
        }
        
        attemptPlay()
      } catch (err) {
        console.error('❌ RAW VIDEO: Error setting stream:', err)
        setError('Failed to set video stream')
      }
    } else {
      video.srcObject = null
      setIsPlaying(false)
      setStreamId('')
    }
  }, [videoStream])

  // Monitor video state
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handlePlay = () => {
      setIsPlaying(true)
      console.log('🎬 RAW VIDEO: Play event fired')
    }

    const handlePause = () => {
      setIsPlaying(false)
      console.log('⏸️ RAW VIDEO: Pause event fired')
    }

    const handleLoadedData = () => {
      console.log('📊 RAW VIDEO: Data loaded')
    }

    const handleCanPlay = () => {
      console.log('🎯 RAW VIDEO: Can play')
    }

    const handleError = (e: Event) => {
      console.error('❌ RAW VIDEO: Error:', e)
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
      {/* Raw Video Element - No Processing */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        controls={true}
        preload="auto"
        style={{
          minHeight: '400px',
          backgroundColor: '#000',
          display: 'block'
        }}
      />
      
      {/* Loading State - Only show when no stream */}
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
        <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🟢 RAW VIDEO (No YOLO)
        </div>
      )}
      
      {/* Debug Info */}
      {videoStream && (
        <div className="absolute bottom-4 left-4 bg-black/80 text-white p-3 rounded text-xs space-y-1">
          <div>Stream: {streamId}</div>
          <div>Playing: {isPlaying ? 'Yes' : 'No'}</div>
          <div>Tracks: {videoStream.getTracks().length}</div>
          <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
          <div>Mode: RAW (Bypassed)</div>
          <div>Video Ready: {videoRef.current?.readyState === 4 ? 'Yes' : 'No'}</div>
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
      
      {/* Video Status Overlay */}
      {videoStream && !isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">⏳</div>
            <div className="text-xl">Video Loading...</div>
            <div className="text-sm text-slate-300 mt-2">
              Stream received, waiting for video to load
            </div>
            <button
              onClick={() => {
                if (videoRef.current && videoStream) {
                  console.log('🔄 RAW VIDEO: Manual refresh clicked')
                  videoRef.current.srcObject = null
                  setTimeout(() => {
                    if (videoRef.current) {
                      videoRef.current.srcObject = videoStream
                      videoRef.current.play().catch(console.error)
                    }
                  }, 100)
                }
              }}
              className="mt-4 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded text-white"
            >
              🔄 Force Refresh Video
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
