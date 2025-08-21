"use client"

import React, { useRef, useEffect, useState } from 'react'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Expand, Shrink, Wifi, WifiOff, VideoOff } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface ModernVideoStreamProps {
  videoStream?: MediaStream
  className?: string
}

export default function ModernVideoStream({
  videoStream,
  className = ""
}: ModernVideoStreamProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [videoResolution, setVideoResolution] = useState<string | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (video && videoStream) {
      console.log('🎥 ModernVideoStream: Setting video stream:', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().map(t => ({ kind: t.kind, enabled: t.enabled, readyState: t.readyState }))
      })
      
      video.srcObject = videoStream

      const handleResize = () => {
        if (video.videoWidth > 0) {
          setVideoResolution(`${video.videoWidth}x${video.videoHeight}`)
          console.log('📐 Video dimensions:', { width: video.videoWidth, height: video.videoHeight })
        }
      }

      const handleLoadedData = () => {
        console.log('✅ Video data loaded successfully')
        console.log('📊 Video element state:', {
          readyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          duration: video.duration,
          paused: video.paused,
          currentTime: video.currentTime
        })
      }

      const handleError = (e: Event) => {
        console.error('❌ Video error:', e)
        console.error('📊 Video element error state:', {
          error: video.error,
          networkState: video.networkState,
          readyState: video.readyState
        })
      }

      video.addEventListener('loadedmetadata', handleResize)
      video.addEventListener('loadeddata', handleLoadedData)
      video.addEventListener('error', handleError)
      
      video.play().catch(error => {
        console.error("❌ Video play failed:", error)
      })

      return () => {
        if (video) {
            video.removeEventListener('loadedmetadata', handleResize)
            video.removeEventListener('loadeddata', handleLoadedData)
            video.removeEventListener('error', handleError)
            video.srcObject = null
        }
      }
    } else {
      console.log('🔍 ModernVideoStream: No video element or stream:', { video: !!video, stream: !!videoStream })
    }
  }, [videoStream])

  const toggleFullScreen = () => {
    const container = containerRef.current
    if (!container) return

    if (!document.fullscreenElement) {
      container.requestFullscreen().catch(err => {
        alert(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`)
      })
    } else {
      document.exitFullscreen()
    }
  }

  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullScreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullScreenChange)
  }, [])

  return (
    <Card ref={containerRef} className={`group relative w-full overflow-hidden bg-black border-2 border-slate-800 shadow-2xl transition-all duration-300 ease-in-out ${className}`}>
      <CardContent className="p-0">
        <video
          ref={videoRef}
          className="w-full h-full object-cover transition-opacity duration-500"
          autoPlay
          muted
          playsInline
          controls={false}
          style={{ 
            opacity: videoStream ? 1 : 0,
            minHeight: '400px',
            backgroundColor: '#000'
          }}
        />

        {!videoStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/80 text-slate-400 transition-opacity duration-500">
            <VideoOff className="w-16 h-16 mb-4 text-slate-500" />
            <h3 className="text-xl font-semibold text-slate-200">Stream Offline</h3>
            <p>Waiting for mobile device to connect...</p>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {videoStream ? (
                <Badge variant="outline" className="bg-green-500/20 border-green-500 text-green-400">
                  <Wifi className="w-4 h-4 mr-2 animate-pulse" />
                  LIVE
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <WifiOff className="w-4 h-4 mr-2" />
                  OFFLINE
                </Badge>
              )}
              {videoResolution && (
                <Badge variant="secondary">{videoResolution}</Badge>
              )}
            </div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={toggleFullScreen} className="text-white hover:bg-white/20">
                    {isFullScreen ? <Shrink className="w-5 h-5" /> : <Expand className="w-5 h-5" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{isFullScreen ? 'Exit Fullscreen' : 'Fullscreen'}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
