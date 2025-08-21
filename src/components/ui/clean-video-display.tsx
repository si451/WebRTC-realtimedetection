"use client"

import React, { useRef, useEffect } from 'react'

interface CleanVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function CleanVideoDisplay({
  videoStream,
  className = ""
}: CleanVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('📺 Setting video stream - simplified auto-play')
      
      // Clear any existing stream
      video.srcObject = null
      
      // Set new stream
      video.srcObject = videoStream
      
      // Auto-play immediately
      video.play().then(() => {
        console.log('✅ Video auto-played successfully')
      }).catch(error => {
        console.log('❌ Auto-play failed, but continuing:', error)
      })
      
    } else {
      // Clear stream
      video.srcObject = null
    }
  }, [videoStream])

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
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
      
      {!videoStream && (
        <div className="absolute inset-0 flex items-center justify-center text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">📹</div>
            <div className="text-xl">Waiting for video stream...</div>
          </div>
        </div>
      )}
      
      {videoStream && (
        <div className="absolute top-4 left-4 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🔴 LIVE
        </div>
      )}
    </div>
  )
}
