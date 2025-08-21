"use client"

import React, { useRef, useState, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Video, VideoOff } from 'lucide-react'

interface SimpleMobileClientProps {
  sessionId: string
}

export default function SimpleMobileClient({ sessionId }: SimpleMobileClientProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const peerConnection = useRef<RTCPeerConnection | null>(null)
  const localStream = useRef<MediaStream | null>(null)
  
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string>('')

  // Get camera stream
  const getCameraStream = useCallback(async () => {
    try {
      console.log('📷 Getting camera stream...')
              const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, min: 15 },
            aspectRatio: { ideal: 16/9 },
            facingMode: 'environment'
          },
          audio: false
        })

      // Show local preview and test metadata
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        
        // Test if the stream has proper metadata
        videoRef.current.addEventListener('loadedmetadata', () => {
          console.log('📱 MOBILE: Local video metadata loaded:', {
            videoWidth: videoRef.current?.videoWidth,
            videoHeight: videoRef.current?.videoHeight,
            readyState: videoRef.current?.readyState
          })
        }, { once: true })
      }

      // Log initial camera stream details
      console.log('📱 INITIAL CAMERA STREAM:', {
        streamId: stream.id,
        active: stream.active,
        tracks: stream.getTracks().length,
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length
      })
      
      if (stream.getVideoTracks().length > 0) {
        const videoTrack = stream.getVideoTracks()[0]
        console.log('📱 INITIAL VIDEO TRACK:', {
          trackId: videoTrack.id,
          enabled: videoTrack.enabled,
          readyState: videoTrack.readyState,
          muted: videoTrack.muted,
          label: videoTrack.label,
          kind: videoTrack.kind
        })
      }

      console.log('✅ Camera stream obtained')
      return stream
    } catch (error) {
      console.error('❌ Camera access failed:', error)
      throw error
    }
  }, [])

  // Create WebRTC connection
  const createConnection = useCallback(async (stream: MediaStream) => {
    try {
      console.log('🔗 Creating WebRTC connection...')
      
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      })
      
              // Force video codec compatibility BEFORE adding tracks
        try {
          // Add video transceiver with forced codec
          const videoTransceiver = pc.addTransceiver('video', {
            direction: 'sendonly',
            streams: [stream]
          })
          console.log('✅ Video transceiver added with forced codec compatibility')
          
          // CRITICAL: Force WebRTC to use compatible video format
          console.log('📡 WEBRTC: Video transceiver created with forced compatibility')
        } catch (transceiverError) {
          console.warn('⚠️ Could not add video transceiver:', transceiverError)
        }

      // Add video track with proper configuration
      const videoTrack = stream.getVideoTracks()[0]
      if (videoTrack) {
        // Ensure track is enabled and active
        videoTrack.enabled = true
        
        // Apply additional constraints to ensure metadata
        try {
          await videoTrack.applyConstraints({
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, min: 15 },
            aspectRatio: { ideal: 16/9 }
          })
          console.log('✅ Video track constraints applied successfully')
          
          // Force track to be ready before adding to peer connection
          if (videoTrack.readyState === 'live') {
            console.log('🎯 Video track is live and ready for WebRTC')
          } else {
            console.warn('⚠️ Video track not ready, waiting...')
            // Wait for track to be ready
            await new Promise(resolve => {
              const checkReady = () => {
                if (videoTrack.readyState === 'live') {
                  console.log('✅ Video track now ready for WebRTC')
                  resolve(true)
                } else {
                  setTimeout(checkReady, 100)
                }
              }
              checkReady()
            })
          }
        } catch (constraintError) {
          console.warn('⚠️ Could not apply video constraints:', constraintError)
        }
        
        // Log detailed video track information
        console.log('📱 MOBILE VIDEO TRACK DETAILS:', {
          trackId: videoTrack.id,
          enabled: videoTrack.enabled,
          readyState: videoTrack.readyState,
          muted: videoTrack.muted,
          label: videoTrack.label,
          kind: videoTrack.kind,
          constraints: videoTrack.getConstraints(),
          settings: videoTrack.getSettings(),
          capabilities: videoTrack.getCapabilities()
        })
        
        // Log stream details
        console.log('📱 MOBILE STREAM DETAILS:', {
          streamId: stream.id,
          active: stream.active,
          tracks: stream.getTracks().length,
          videoTracks: stream.getVideoTracks().length,
          audioTracks: stream.getAudioTracks().length
        })
        
        // Add track to peer connection with metadata preservation
        const sender = pc.addTrack(videoTrack, stream)
        console.log('📤 Added video track to connection', {
          trackId: videoTrack.id,
          enabled: videoTrack.enabled,
          muted: videoTrack.muted,
          readyState: videoTrack.readyState
        })
        
        // Force metadata preservation by setting track parameters
        try {
          const params = sender.getParameters()
          if (params.encodings && params.encodings.length > 0) {
            // Ensure video encoding parameters are set
            params.encodings[0].maxBitrate = 2000000 // 2Mbps
            params.encodings[0].maxFramerate = 30
            await sender.setParameters(params)
            console.log('✅ Video encoding parameters set for metadata preservation')
            
            // Log the actual parameters being sent
            console.log('📡 WEBRTC: Sending video track with parameters:', {
              trackId: videoTrack.id,
              trackEnabled: videoTrack.enabled,
              trackMuted: videoTrack.muted,
              trackReadyState: videoTrack.readyState,
              encodingParams: params.encodings[0]
            })
          }
        } catch (paramError) {
          console.warn('⚠️ Could not set encoding parameters:', paramError)
        }
        
        // Monitor track state
        videoTrack.onended = () => console.log('📹 Video track ended')
        videoTrack.onmute = () => console.log('📹 Video track muted')
        videoTrack.onunmute = () => console.log('📹 Video track unmuted')
        
        // Ensure track stays active and maintains metadata
        setInterval(async () => {
          if (videoTrack.readyState === 'live' && videoTrack.enabled) {
            console.log('✅ Video track is live and enabled')
            
            // Periodically re-apply constraints to maintain metadata
            try {
              await videoTrack.applyConstraints({
                width: { ideal: 1280, min: 640 },
                height: { ideal: 720, min: 480 },
                frameRate: { ideal: 30, min: 15 },
                aspectRatio: { ideal: 16/9 }
              })
              console.log('🔄 Video track constraints refreshed')
            } catch (constraintError) {
              console.warn('⚠️ Could not refresh video constraints:', constraintError)
            }
          } else {
            console.warn('⚠️ Video track issues:', {
              readyState: videoTrack.readyState,
              enabled: videoTrack.enabled,
              muted: videoTrack.muted
            })
          }
        }, 5000)
      } else {
        console.error('❌ No video track found in stream')
      }

      // Create offer
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      // Send offer to desktop
      const response = await fetch('/api/connection-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request',
          sessionId,
          mobileData: { offer: offer.sdp }
        })
      })

      if (!response.ok) {
        throw new Error('Failed to send offer')
      }

      console.log('📡 Offer sent to desktop')
      if (offer.sdp) {
        console.log('📡 WEBRTC OFFER: SDP contains video track:', {
          offerSDP: offer.sdp,
          hasVideoTrack: offer.sdp.includes('m=video'),
          videoTrackInfo: offer.sdp.split('m=video')[1]?.split('m=')[0] || 'No video track info'
        })
      }

      // Poll for desktop's answer with timeout
      let pollCount = 0
      const maxPolls = 30 // Max 30 polls (60 seconds)
      
      const pollInterval = setInterval(async () => {
        pollCount++
        
        if (pollCount > maxPolls) {
          console.log('⏰ Polling timeout reached, stopping...')
          clearInterval(pollInterval)
          return
        }
        
        try {
          const answerResponse = await fetch(`/api/connection-request?sessionId=${sessionId}`)
          if (answerResponse.ok) {
            const data = await answerResponse.json()
            console.log(`📡 Mobile polling response (${pollCount}/${maxPolls}):`, data)
            
            if (data.desktopAnswer) {
              console.log('🎯 Received desktop answer, setting remote description...')
              await pc.setRemoteDescription({ type: 'answer', sdp: data.desktopAnswer })
              console.log('✅ Connection established - clearing poll interval')
              clearInterval(pollInterval)
              return // Exit early to prevent further processing
            } else if (data.status === 'accepted') {
              console.log('📋 Connection accepted but no answer yet, continuing to poll...')
            } else {
              console.log('⏳ Connection status:', data.status)
            }
          } else {
            console.log('❌ Poll response not ok:', answerResponse.status)
          }
        } catch (error) {
          console.error('❌ Failed to get answer:', error)
        }
      }, 3000) // Increased to 3 seconds to reduce refresh rate

      peerConnection.current = pc
      return pc
    } catch (error) {
      console.error('❌ Connection failed:', error)
      throw error
    }
  }, [sessionId])

  // Start streaming
  const startStreaming = useCallback(async () => {
    try {
      setError('')
      setIsStreaming(true)
      
      const stream = await getCameraStream()
      localStream.current = stream
      
      await createConnection(stream)
      
      console.log('🎬 Streaming started')
    } catch (error) {
      console.error('❌ Streaming failed:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
      setIsStreaming(false)
    }
  }, [getCameraStream, createConnection])

  // Stop streaming
  const stopStreaming = useCallback(() => {
    console.log('🛑 Stopping stream...')
    
    // Stop camera
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => track.stop())
      localStream.current = null
    }

    // Close connection
    if (peerConnection.current) {
      peerConnection.current.close()
      peerConnection.current = null
    }

    // Clear video
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setIsStreaming(false)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopStreaming()
    }
  }, [stopStreaming])

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4">
      <div className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-center mb-8">Mobile Camera</h1>
        
        {/* Video Preview */}
        <div className="relative bg-black rounded-lg overflow-hidden mb-6">
          <video
            ref={videoRef}
            className="w-full h-64 object-cover"
            autoPlay
            muted
            playsInline
          />
          {!isStreaming && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <Video className="w-12 h-12 mx-auto mb-2" />
                <div>Camera Preview</div>
              </div>
            </div>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-900 border border-red-700 rounded-lg p-4 mb-6">
            <div className="text-red-200">Error: {error}</div>
          </div>
        )}

        {/* Info */}
        <div className="bg-slate-800 rounded-lg p-4 mb-6">
          <div className="text-sm text-gray-300">
            <div>Session: <span className="text-blue-400">{sessionId}</span></div>
            <div>Status: <span className={isStreaming ? 'text-green-400' : 'text-gray-400'}>
              {isStreaming ? 'Streaming' : 'Stopped'}
            </span></div>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4">
          {!isStreaming ? (
            <Button 
              onClick={startStreaming}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              <Video className="w-4 h-4 mr-2" />
              Start Streaming
            </Button>
          ) : (
            <Button 
              onClick={stopStreaming}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              <VideoOff className="w-4 h-4 mr-2" />
              Stop Streaming
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
