"use client"

import React, { useRef, useEffect, useState } from 'react'

interface SimpleVideoDisplayProps {
  videoStream?: MediaStream
  className?: string
}

export default function SimpleVideoDisplay({
  videoStream,
  className = ""
}: SimpleVideoDisplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) {
      console.log('❌ No video element found')
      return
    }

    if (videoStream) {
      console.log('🎥 SimpleVideoDisplay: Setting video stream with unmuting strategies:', {
        streamId: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().map(t => ({ kind: t.kind, enabled: t.enabled, readyState: t.readyState, muted: t.muted }))
      })
      
      // AGGRESSIVE UNMUTING STRATEGIES
      const videoTracks = videoStream.getVideoTracks();
      videoTracks.forEach((track, index) => {
        console.log(`🔧 [SimpleVideoDisplay] Processing track ${index}:`, {
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState
        });
        
        // Force track enabled
        track.enabled = true;
        
        // If track is muted, try aggressive unmuting
        if (track.muted) {
          console.log(`⚠️ [SimpleVideoDisplay] Track ${index} is muted, applying fixes...`);
          
          // Strategy 1: Toggle enabled state rapidly
          try {
            track.enabled = false;
            setTimeout(() => {
              track.enabled = true;
              console.log(`🔄 [SimpleVideoDisplay] Toggled track ${index} enabled state`);
            }, 50);
          } catch (e) {
            console.warn(`❌ [SimpleVideoDisplay] Track toggle failed:`, e);
          }
          
          // Strategy 2: Apply constraints refresh
          if (track.applyConstraints) {
            track.applyConstraints({}).then(() => {
              console.log(`✅ [SimpleVideoDisplay] Applied refresh constraints to track ${index}`);
            }).catch(e => {
              console.warn(`❌ [SimpleVideoDisplay] Constraint refresh failed:`, e);
            });
          }
        }
      });
      
      // Clear any existing stream
      if (video.srcObject) {
        video.srcObject = null
      }
      
      // Set the new stream
      video.srcObject = videoStream
      
      // Reset video ready state
      setVideoReady(false)
      
      // Event handlers
      const handleLoadedMetadata = () => {
        console.log('✅ Video metadata loaded:', {
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          duration: video.duration
        })
        setVideoReady(true)
      }
      
             const handleLoadedData = () => {
         console.log('✅ Video data loaded, attempting safe play...')
         if (video.paused) {
           const playPromise = video.play()
           if (playPromise !== undefined) {
             playPromise.catch(error => {
               if (error.name === 'AbortError') {
                 console.log('⚠️ Video play aborted on loadeddata (video being reloaded)')
               } else {
                 console.error('❌ Video play failed on loadeddata:', error)
               }
             })
           }
         }
       }
       
       const handleCanPlay = () => {
         console.log('✅ Video can play, attempting safe play...')
         if (video.paused) {
           const playPromise = video.play()
           if (playPromise !== undefined) {
             playPromise.catch(error => {
               if (error.name === 'AbortError') {
                 console.log('⚠️ Video play aborted on canplay (video being reloaded)')
               } else {
                 console.error('❌ Video play failed on canplay:', error)
               }
             })
           }
         }
       }
      
      const handlePlay = () => {
        console.log('✅ Video started playing successfully')
      }
      
      const handleError = (event: Event) => {
        console.error('❌ Video error:', event, video.error)
      }
      
      // Add event listeners
      video.addEventListener('loadedmetadata', handleLoadedMetadata)
      video.addEventListener('loadeddata', handleLoadedData)
      video.addEventListener('canplay', handleCanPlay)
      video.addEventListener('play', handlePlay)
      video.addEventListener('error', handleError)
      
             // Coordinated play attempts with conflict prevention
       let currentPlayPromise: Promise<void> | null = null
       
       const safePlay = (attempt: number, delay: number) => {
         return setTimeout(async () => {
           if (video.paused && !currentPlayPromise) {
             console.log(`🔄 Safe play attempt #${attempt} (${delay}ms)`)
             try {
               currentPlayPromise = video.play()
               await currentPlayPromise
               console.log(`✅ Safe play #${attempt} successful`)
               currentPlayPromise = null
             } catch (error) {
               currentPlayPromise = null
               if (error instanceof Error && error.name === 'AbortError') {
                 console.log(`⚠️ Safe play #${attempt} was aborted (expected if new load occurred)`)
               } else {
                 console.log(`❌ Safe play #${attempt} failed:`, error)
               }
             }
           }
         }, delay)
       }
       
       const playTimeout1 = safePlay(1, 1000)
       const playTimeout2 = safePlay(2, 3000)
      
      const playTimeout3 = setTimeout(() => {
        console.log('🔍 Final video state check:', {
          paused: video.paused,
          readyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          currentTime: video.currentTime,
          srcObject: !!video.srcObject
        })
      }, 5000)
      
      return () => {
        clearTimeout(playTimeout1)
        clearTimeout(playTimeout2)
        clearTimeout(playTimeout3)
        video.removeEventListener('loadedmetadata', handleLoadedMetadata)
        video.removeEventListener('loadeddata', handleLoadedData)
        video.removeEventListener('canplay', handleCanPlay)
        video.removeEventListener('play', handlePlay)
        video.removeEventListener('error', handleError)
        
        // Clear the stream
        if (video.srcObject) {
          video.srcObject = null
        }
      }
    } else {
      console.log('🔍 SimpleVideoDisplay: No video stream provided')
      setVideoReady(false)
      
      // Clear existing stream
      if (video.srcObject) {
        video.srcObject = null
      }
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
        style={{
          display: 'block',
          minHeight: '400px',
          backgroundColor: '#000'
        }}
      />
      
      {!videoStream && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">📹</div>
            <div className="text-xl">Waiting for video stream...</div>
          </div>
        </div>
      )}
      
      {videoStream && !videoReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80 text-white">
          <div className="text-center">
            <div className="text-4xl mb-4">🔄</div>
            <div className="text-xl">Loading video...</div>
          </div>
        </div>
      )}
      
      {videoStream && videoReady && (
        <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium">
          🔴 LIVE
        </div>
      )}
      
      {/* Debug button for testing */}
      {videoStream && (
        <button
          onClick={() => {
            const video = videoRef.current
            if (video) {
              console.log('🔧 Manual video debug triggered')
              console.log('📊 Current video state:', {
                paused: video.paused,
                muted: video.muted,
                readyState: video.readyState,
                currentTime: video.currentTime,
                videoWidth: video.videoWidth,
                videoHeight: video.videoHeight,
                srcObject: !!video.srcObject
              })
              
                             if (video.paused) {
                 console.log('🎬 Attempting manual play with safe logic...')
                 const playPromise = video.play()
                 if (playPromise !== undefined) {
                   playPromise.then(() => {
                     console.log('✅ Manual play successful')
                   }).catch(error => {
                     if (error.name === 'AbortError') {
                       console.log('⚠️ Manual play was aborted (video being reloaded)')
                     } else {
                       console.error('❌ Manual play failed:', error)
                     }
                   })
                 }
               }
            }
          }}
          className="absolute top-4 right-4 bg-blue-500 text-white px-3 py-1 rounded text-sm hover:bg-blue-600"
        >
          Debug Video
        </button>
      )}
      
      {/* Test Synthetic Video Button */}
      <button
        onClick={async () => {
          const video = videoRef.current
          if (video) {
            console.log('🧪 Creating synthetic video stream for testing...')
            try {
              // Create a canvas element for synthetic video
              const canvas = document.createElement('canvas')
              canvas.width = 640
              canvas.height = 480
              const ctx = canvas.getContext('2d')
              
              // Draw a simple pattern
              if (ctx) {
                ctx.fillStyle = '#ff0000'
                ctx.fillRect(0, 0, 320, 240)
                ctx.fillStyle = '#00ff00' 
                ctx.fillRect(320, 0, 320, 240)
                ctx.fillStyle = '#0000ff'
                ctx.fillRect(0, 240, 320, 240)
                ctx.fillStyle = '#ffff00'
                ctx.fillRect(320, 240, 320, 240)
                
                // Add some text
                ctx.fillStyle = '#ffffff'
                ctx.font = '30px Arial'
                ctx.fillText('TEST VIDEO', 200, 250)
              }
              
              // Get stream from canvas
              const stream = canvas.captureStream(30) // 30 FPS
              console.log('✅ Synthetic stream created:', stream)
              
              // Set it on video element
              video.srcObject = stream
              await video.play()
              
              console.log('🎬 Synthetic video should be playing now')
            } catch (error) {
              console.error('❌ Synthetic video test failed:', error)
            }
          }
        }}
        className="absolute top-4 left-20 bg-purple-500 text-white px-3 py-1 rounded text-sm hover:bg-purple-600"
      >
        Test Synthetic
      </button>
      
      {/* Test Sample Video URL Button */}
      <button
        onClick={async () => {
          const video = videoRef.current
          if (video) {
            console.log('🎬 Testing with sample video URL...')
            try {
              // Clear existing stream
              video.srcObject = null
              
              // Use a sample video URL
              video.src = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
              video.controls = true
              video.loop = true
              
              await video.play()
              console.log('✅ Sample video should be playing')
            } catch (error) {
              console.error('❌ Sample video test failed:', error)
            }
          }
        }}
        className="absolute top-16 left-20 bg-orange-500 text-white px-3 py-1 rounded text-sm hover:bg-orange-600"
      >
        Test Sample URL
      </button>

      {/* Test Local Camera Button */}
      <button
        onClick={async () => {
          const video = videoRef.current
          if (video) {
            console.log('📷 Testing with direct camera access...')
            try {
              // Get direct camera access
              const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
              })
              
              console.log('📸 Direct camera stream obtained:', {
                id: stream.id,
                active: stream.active,
                tracks: stream.getTracks().map(t => ({
                  kind: t.kind,
                  enabled: t.enabled,
                  readyState: t.readyState,
                  muted: t.muted
                }))
              })
              
              // Clear existing properties
              video.src = ''
              video.controls = false
              
              // Set stream
              video.srcObject = stream
              await video.play()
              
              console.log('📱 Direct camera should be playing')
            } catch (error) {
              console.error('❌ Direct camera test failed:', error)
            }
          }
        }}
        className="absolute top-28 left-20 bg-green-500 text-white px-3 py-1 rounded text-sm hover:bg-green-600"
      >
        Test Camera
      </button>

      {/* Create Raw Video Element Button */}
      <button
        onClick={() => {
          console.log('🔧 Creating raw HTML video element...')
          
          // Create a new video element completely outside React
          const rawVideo = document.createElement('video')
          rawVideo.controls = true
          rawVideo.autoplay = true
          rawVideo.muted = true
          rawVideo.style.width = '300px'
          rawVideo.style.height = '200px'
          rawVideo.style.position = 'fixed'
          rawVideo.style.top = '10px'
          rawVideo.style.left = '10px'
          rawVideo.style.zIndex = '9999'
          rawVideo.style.border = '2px solid red'
          rawVideo.style.backgroundColor = 'black'
          
          // Test with Big Buck Bunny sample
          rawVideo.src = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
          
          // Add to body
          document.body.appendChild(rawVideo)
          
          console.log('✅ Raw video element created and added to page')
          
          // Remove after 10 seconds
          setTimeout(() => {
            if (document.body.contains(rawVideo)) {
              document.body.removeChild(rawVideo)
              console.log('🗑️ Raw video element removed')
            }
          }, 10000)
        }}
        className="absolute top-40 left-20 bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
      >
        Test Raw Video
      </button>

             {/* Force Unmute Button */}
       <button
         onClick={async () => {
           console.log('🔧 Force unmuting current video stream...')
           
           if (videoStream) {
             const tracks = videoStream.getVideoTracks()
             tracks.forEach((track, i) => {
               console.log(`🎯 Force unmuting track ${i}:`, {
                 before: { enabled: track.enabled, muted: track.muted, readyState: track.readyState }
               })
               
               // Strategy 1: Multiple unmuting strategies
               track.enabled = false
               setTimeout(() => track.enabled = true, 10)
               
               if (track.applyConstraints) {
                 track.applyConstraints({}).catch(e => console.warn('Constraint apply failed:', e))
               }
               
               // Strategy 2: Try to clone and replace
               if (track.clone) {
                 try {
                   const cloned = track.clone()
                   cloned.enabled = true
                   const newStream = new MediaStream([cloned])
                   const video = videoRef.current
                   if (video) {
                     video.srcObject = newStream
                     console.log('✅ Replaced with cloned track')
                   }
                 } catch (e) {
                   console.warn('Clone failed:', e)
                 }
               }
               
               console.log(`🎯 After unmuting track ${i}:`, {
                 after: { enabled: track.enabled, muted: track.muted, readyState: track.readyState }
               })
             })
             
             // Strategy 3: If still muted, request fresh camera stream
             const stillMuted = videoStream.getVideoTracks().some(t => t.muted)
             if (stillMuted) {
               console.log('🚨 Tracks still muted, requesting fresh camera stream...')
               try {
                 const freshStream = await navigator.mediaDevices.getUserMedia({
                   video: { 
                     width: { ideal: 1280 }, 
                     height: { ideal: 720 } 
                   },
                   audio: false
                 })
                 
                 const video = videoRef.current
                 if (video) {
                   video.srcObject = freshStream
                   console.log('✅ Replaced with fresh camera stream:', {
                     tracks: freshStream.getVideoTracks().map(t => ({
                       enabled: t.enabled,
                       muted: t.muted,
                       readyState: t.readyState
                     }))
                   })
                 }
               } catch (error) {
                 console.error('❌ Failed to get fresh camera stream:', error)
               }
             }
           }
         }}
         className="absolute top-52 left-20 bg-purple-500 text-white px-3 py-1 rounded text-sm hover:bg-purple-600"
       >
         Force Unmute
       </button>
      
      {/* Stream debug info */}
      {videoStream && (
        <div className="absolute top-16 right-4 bg-black/80 text-white p-2 rounded text-xs max-w-xs">
          <div>Stream ID: {videoStream.id}</div>
          <div>Active: {videoStream.active ? 'Yes' : 'No'}</div>
          <div>Tracks: {videoStream.getTracks().length}</div>
          {videoStream.getVideoTracks().map((track, i) => (
            <div key={i}>
              <div>Track {i}: {track.kind}</div>
              <div>Enabled: {track.enabled ? 'Yes' : 'No'}</div>
              <div>Ready: {track.readyState}</div>
              <div>Muted: {track.muted ? 'Yes' : 'No'}</div>
              <div>Label: {track.label}</div>
              {track.getSettings && (
                <div>Settings: {JSON.stringify(track.getSettings())}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
