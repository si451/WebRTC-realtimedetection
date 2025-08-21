"use client"

import React, { useRef, useEffect } from 'react'

interface VideoStreamCanvasProps {
  videoStream?: MediaStream
  className?: string
}

export default function VideoStreamCanvas({
  videoStream,
  className = ""
}: VideoStreamCanvasProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  // Set up video stream
  useEffect(() => {
    // Only run on client side to prevent hydration issues
    if (typeof window === 'undefined') return;
    
    console.log('VideoStreamCanvas: videoStream changed:', videoStream)
    
    if (videoRef.current && videoStream) {
      console.log('✅ Setting video srcObject with stream:', videoStream)
      console.log('Stream details:', {
        id: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().map(t => ({ kind: t.kind, enabled: t.enabled, readyState: t.readyState }))
      })
      
      // Validate stream before setting
      const videoTracks = videoStream.getVideoTracks()
      if (videoTracks.length === 0) {
        console.error('❌ No video tracks in stream')
        return
      }
      
      const videoTrack = videoTracks[0]
      if (videoTrack.readyState !== 'live') {
        console.warn('⚠️ Video track not live:', videoTrack.readyState)
      }
      
      if (videoTrack.muted) {
        console.warn('⚠️ Video track is muted')
      }
      
      // Set the video stream
      videoRef.current.srcObject = videoStream
      
      // Ensure video element is visible and ready
      // videoRef.current.style.display = 'block'
      videoRef.current.style.visibility = 'visible'
      videoRef.current.style.opacity = '1'
      
      // Wait for video to be ready
      videoRef.current.onloadedmetadata = () => {
        console.log('🎥 Video metadata loaded')
        if (videoRef.current) {
          // videoRef.current.style.display = 'block'
          videoRef.current.style.visibility = 'visible'
          console.log('🎥 Video element made visible after metadata load')
          
          // Try to play the video
          videoRef.current.play().then(() => {
            console.log('✅ Video autoplay successful after metadata load')
          }).catch(error => {
            console.warn('⚠️ Autoplay failed after metadata load:', error)
          })
        }
      }
      
      // Also try to play when data is loaded
      videoRef.current.onloadeddata = () => {
        console.log('🎥 Video data loaded')
        if (videoRef.current && videoRef.current.paused) {
          videoRef.current.play().then(() => {
            console.log('✅ Video autoplay successful after data load')
          }).catch(error => {
            console.warn('⚠️ Autoplay failed after data load:', error)
          })
        }
      }
      
      // Try to play when can play
      videoRef.current.oncanplay = () => {
        console.log('🎥 Video can play')
        if (videoRef.current && videoRef.current.paused) {
          videoRef.current.play().then(() => {
            console.log('✅ Video autoplay successful after can play')
          }).catch(error => {
            console.warn('⚠️ Autoplay failed after can play:', error)
          })
        }
      }
      
      // Add event listeners for debugging
      videoRef.current.onloadstart = () => console.log('🎥 Video load started')
      videoRef.current.oncanplaythrough = () => console.log('🎥 Video can play through')
      videoRef.current.onplay = () => console.log('✅ Video started playing')
      videoRef.current.onpause = () => console.log('⏸️ Video paused')
      videoRef.current.onerror = (error) => console.error('❌ Video error:', error)
      videoRef.current.onstalled = () => console.log('⚠️ Video stalled')
      videoRef.current.onwaiting = () => console.log('⏳ Video waiting')
      
      // Force video play after a short delay
      setTimeout(() => {
        if (videoRef.current && videoRef.current.paused) {
          console.log('🔄 Force attempting video playback after timeout')
          videoRef.current.play().then(() => {
            console.log('✅ Force video play successful')
          }).catch(error => {
            console.error('❌ Force video play failed:', error)
          })
        }
      }, 1000)
      
      // Additional debugging for video element state
      setTimeout(() => {
        if (videoRef.current) {
          console.log('🎥 Video element state after setup:', {
            display: videoRef.current.style.display,
            visibility: videoRef.current.style.visibility,
            opacity: videoRef.current.style.opacity,
            width: videoRef.current.offsetWidth,
            height: videoRef.current.offsetHeight,
            srcObject: videoRef.current.srcObject ? 'Set' : 'Not set'
          })
          
          // Check if video is actually receiving data
          if (videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream
            console.log('🎥 Stream connected to video element:', {
              streamId: stream.id,
              streamActive: stream.active,
              tracks: stream.getTracks().length,
              videoTracks: stream.getVideoTracks().length
            })
          }
        }
      }, 500)
      
      // Check video element dimensions after a longer delay
      setTimeout(() => {
        if (videoRef.current) {
          console.log('🎥 Video element final state:', {
            offsetWidth: videoRef.current.offsetWidth,
            offsetHeight: videoRef.current.offsetHeight,
            clientWidth: videoRef.current.clientWidth,
            clientHeight: videoRef.current.clientHeight,
            scrollWidth: videoRef.current.scrollWidth,
            scrollHeight: videoRef.current.scrollHeight,
            videoWidth: videoRef.current.videoWidth,
            videoHeight: videoRef.current.videoHeight,
            readyState: videoRef.current.readyState,
            paused: videoRef.current.paused,
            currentTime: videoRef.current.currentTime,
            duration: videoRef.current.duration,
            style: {
              display: videoRef.current.style.display,
              visibility: videoRef.current.style.visibility,
              opacity: videoRef.current.style.opacity,
              width: videoRef.current.style.width,
              height: videoRef.current.style.height
            }
          })
          
          // Check if video is actually playing
          if (videoRef.current.paused) {
            console.warn('⚠️ Video is still paused, attempting to play again')
            videoRef.current.play().then(() => {
              console.log('✅ Video play successful on retry')
            }).catch(error => {
              console.error('❌ Video play failed on retry:', error)
            })
          } else {
            console.log('✅ Video is playing successfully')
          }
        }
      }, 2000)
      
      // Final check after 5 seconds
      setTimeout(() => {
    if (videoRef.current) {
          console.log('🎥 Final video element check:', {
            playing: !videoRef.current.paused,
            currentTime: videoRef.current.currentTime,
            videoWidth: videoRef.current.videoWidth,
            videoHeight: videoRef.current.videoHeight,
            readyState: videoRef.current.readyState,
            srcObject: videoRef.current.srcObject ? 'Connected' : 'Not connected'
          })
        }
      }, 5000)
      
      } else {
      console.log('No video stream or video ref not available')
    }

    // Cleanup function to run when component unmounts or videoStream changes
    return () => {
      if (videoRef.current) {
        console.log('🧹 Cleaning up video stream canvas. Pausing video and clearing srcObject.');
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
    };
  }, [videoStream])

  return (
    <div className={`relative bg-slate-900 rounded-lg overflow-hidden border border-slate-800 shadow-xl ${className}`}>
      {/* Video element */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        style={{
          position: 'relative',
          zIndex: 10,
          minWidth: '100%',
          minHeight: '100%',
          maxWidth: '100%',
          maxHeight: '100%'
        }}
      />
      
      {/* No video stream indicator */}
      {!videoStream && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-800 text-slate-400">
          <div className="text-center">
            <div className="text-4xl mb-2">📹</div>
            <div className="text-lg font-medium">No Video Stream</div>
            <div className="text-sm">Waiting for mobile connection...</div>
          </div>
        </div>
      )}

      {/* Video stream indicator */}
      {videoStream && (
        <div className="absolute top-4 left-4 bg-emerald-900/80 backdrop-blur-sm rounded-lg px-3 py-1.5 text-xs font-mono text-emerald-400">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
            <div className="text-sm">Live Stream</div>
          </div>
        </div>
      )}

      {/* Debug info overlay */}
      {videoStream && (
        <div className="absolute bottom-4 right-4 bg-black/70 backdrop-blur-sm rounded-lg px-3 py-1.5 text-xs font-mono text-white">
          <div className="space-y-1">
            <div>Stream ID: {videoStream.id}</div>
            <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
            <div>Tracks: {videoStream.getTracks().length}</div>
            <div>Video: {videoStream.getVideoTracks().length}</div>
          </div>
        </div>
      )}
    </div>
  )
}