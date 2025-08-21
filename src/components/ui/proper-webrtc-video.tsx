"use client"

import React, { useRef, useEffect, useState } from 'react'
import type { Detection } from '@/lib/types'

interface ProperWebRTCVideoProps {
  videoStream?: MediaStream
  className?: string
  detections?: Detection[]
}

export function ProperWebRTCVideo({
  videoStream,
  className = "",
  detections = []
}: ProperWebRTCVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [streamId, setStreamId] = useState<string>('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string>('')
  const [videoReady, setVideoReady] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (videoStream) {
      console.log('🎬 PROPER WEBRTC: Setting stream using established libraries', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().length
      })

      setStreamId(videoStream.id)
      setError('')
      setVideoReady(false)

      try {
        // Use established WebRTC approach
        video.srcObject = videoStream
        
        // Set proper attributes for WebRTC
        video.autoplay = true
        video.muted = true
        video.playsInline = true
        video.controls = false
        
        console.log('✅ PROPER WEBRTC: Stream set using standard approach')
        
        // Monitor for metadata
        const checkMetadata = () => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            console.log('📊 PROPER WEBRTC: Metadata detected!', {
              width: video.videoWidth,
              height: video.videoHeight,
              readyState: video.readyState
            })
            setVideoReady(true)
            setIsPlaying(true)
            return true
          }
          return false
        }
        
        // Check immediately
        if (checkMetadata()) return
        
        // Check every 500ms
        const interval = setInterval(() => {
          if (checkMetadata()) {
            clearInterval(interval)
          }
        }, 500)
        
        // Clear after 10 seconds
        setTimeout(() => clearInterval(interval), 10000)
        
      } catch (err) {
        console.error('❌ PROPER WEBRTC: Error setting stream:', err)
        setError('Failed to set video stream')
      }
    } else {
      video.srcObject = null
      setIsPlaying(false)
      setStreamId('')
      setVideoReady(false)
    }
  }, [videoStream])

  // Draw detection overlay
  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    // Size the canvas to match the rendered video box
    const w = video.clientWidth || video.videoWidth || 0
    const h = video.clientHeight || video.videoHeight || 0
    if (w === 0 || h === 0) return

    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h

    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Styling
    ctx.lineWidth = 2
    ctx.font = '12px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto'

  detections.forEach(det => {
      const [nx, ny, nw, nh] = det.bbox
      const x = nx * w
      const y = ny * h
      const bw = nw * w
      const bh = nh * h

      // Box
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.95)' // emerald-500
      ctx.strokeRect(x, y, bw, bh)

  // Label background, clamp confidence to [0,1]
  const confPct = Math.round(Math.max(0, Math.min(1, det.confidence)) * 100)
  const label = `${det.class_name} ${confPct}%`
      const padX = 4, padY = 2
      const textW = ctx.measureText(label).width
      const boxH = 16
      ctx.fillStyle = 'rgba(16, 185, 129, 0.95)'
      ctx.fillRect(x, Math.max(0, y - boxH), textW + padX * 2, boxH)

      // Label text
      ctx.fillStyle = 'black'
      ctx.fillText(label, x + padX, Math.max(10, y - boxH + 12 - padY))
    })
  }, [detections, videoStream])

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
      {/* Standard Video Element - No Custom Overrides */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        style={{
          minHeight: '400px',
          backgroundColor: '#000',
          display: 'block'
        }}
      />

      {/* Canvas Overlay for Detections */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 10 }}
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
        <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🟢 Proper WebRTC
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
            <div className="text-xl">Proper WebRTC Loading...</div>
            <div className="text-sm text-slate-300 mt-2">
              Using established libraries for metadata handling
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
