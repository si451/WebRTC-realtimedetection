'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Video, VideoOff, Wifi, WifiOff, Loader2 } from 'lucide-react';

interface NewMobileClientProps {
  sessionId: string;
}

const NewMobileClient = ({ sessionId }: NewMobileClientProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const videoSender = useRef<RTCRtpSender | null>(null);
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [errorMessage, setErrorMessage] = useState('');
  const [streamInfo, setStreamInfo] = useState<any>(null);

  // Cleanup function
  const cleanup = useCallback(() => {
    console.log('🧹 [Mobile] Cleaning up WebRTC resources...');
    
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => {
        track.stop();
        console.log(`🛑 [Mobile] Stopped track: ${track.kind}`);
      });
      localStream.current = null;
    }
    
    if (peerConnection.current) {
      peerConnection.current.close();
      peerConnection.current = null;
      console.log('🔌 [Mobile] Closed peer connection');
    }
    
    setIsStreaming(false);
    setConnectionStatus('disconnected');
    setStreamInfo(null);
  }, []);

  // Initialize camera stream
  const initializeCamera = useCallback(async (): Promise<MediaStream> => {
    console.log('📷 [Mobile] Initializing camera...');
    
    try {
      // Simple, reliable constraints
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      });

      console.log('✅ [Mobile] Camera initialized successfully');
      
      // Validate stream
      const videoTracks = stream.getVideoTracks();
      if (videoTracks.length === 0) {
        throw new Error('No video tracks found');
      }

      const videoTrack = videoTracks[0];
      console.log('🎯 [Mobile] Video track details:', {
        kind: videoTrack.kind,
        enabled: videoTrack.enabled,
        readyState: videoTrack.readyState,
        muted: videoTrack.muted,
        label: videoTrack.label,
        settings: videoTrack.getSettings ? videoTrack.getSettings() : 'Not available'
      });

                // CRITICAL: Ensure track is not muted and has proper settings
          if (videoTrack.muted) {
            console.warn('⚠️ [Mobile] Video track is muted, attempting to unmute...');
          }
          
          // Force track to be enabled
          videoTrack.enabled = true;
          
          // Check track settings and constraints
          const settings = videoTrack.getSettings();
          console.log('📊 [Mobile] Track settings:', settings);
          
          if (settings.frameRate === 0 || !settings.frameRate) {
            console.warn('⚠️ [Mobile] Track has no frameRate, this may cause issues');
          }
          
          // Apply constraints to ensure proper video transmission
          try {
            await videoTrack.applyConstraints({
              width: { ideal: 1280, max: 1920 },
              height: { ideal: 720, max: 1080 },
              frameRate: { ideal: 30, min: 15 }
            });
            console.log('✅ [Mobile] Applied constraints to video track');
            
            // Log updated settings
            const updatedSettings = videoTrack.getSettings();
            console.log('📊 [Mobile] Updated track settings:', updatedSettings);
            
            // STRATEGY: Force keyframe generation to prevent muting
            // This helps ensure the track stays active and unmuted
            if (videoTrack.getConstraints) {
              try {
                const constraints = videoTrack.getConstraints();
                console.log('🔑 [Mobile] Current constraints:', constraints);
                
                // Force a refresh by reapplying constraints with slight variation
                setTimeout(async () => {
                  try {
                    await videoTrack.applyConstraints({
                      width: { ideal: 1280, max: 1920 },
                      height: { ideal: 720, max: 1080 },
                      frameRate: { ideal: 30, min: 15 }
                    });
                    console.log('🔄 [Mobile] Reapplied constraints to force keyframe');
                  } catch (e) {
                    console.warn('⚠️ [Mobile] Constraint reapplication failed:', e);
                  }
                }, 2000);
              } catch (error) {
                console.warn('⚠️ [Mobile] Could not get constraints:', error);
              }
            }
          } catch (error) {
            console.warn('⚠️ [Mobile] Failed to apply constraints:', error);
          }

      // Set stream info for display
      setStreamInfo({
        id: stream.id,
        active: stream.active,
        videoTrackCount: videoTracks.length,
        videoTrack: {
          enabled: videoTrack.enabled,
          readyState: videoTrack.readyState,
          muted: videoTrack.muted,
          label: videoTrack.label
        }
      });

      // CRITICAL: Monitor track for muting (will trigger auto-replacement later)
      videoTrack.addEventListener('mute', () => {
        console.log('🔇 [Mobile] Video track muted event detected!');
        console.log('⚠️ [Mobile] Track muted - please use "Replace Muted Track" button');
      });

      videoTrack.addEventListener('unmute', () => {
        console.log('🔊 [Mobile] Video track unmuted');
      });

      // Display local video
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        console.log('📺 [Mobile] Local video preview set');
      }

      return stream;
      
    } catch (error) {
      console.error('❌ [Mobile] Camera initialization failed:', error);
      throw error;
    }
  }, []);

  // Create WebRTC peer connection
  const createPeerConnection = useCallback((): RTCPeerConnection => {
    console.log('🔗 [Mobile] Creating peer connection...');
    
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ]
    });

    // Enhanced logging
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('🧊 [Mobile] ICE candidate generated:', event.candidate.candidate);
      } else {
        console.log('✅ [Mobile] ICE gathering complete');
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log(`🔗 [Mobile] ICE connection state: ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'connected') {
        setConnectionStatus('connected');
      } else if (['failed', 'disconnected', 'closed'].includes(pc.iceConnectionState)) {
        setConnectionStatus('error');
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`📡 [Mobile] Connection state: ${pc.connectionState}`);
    };

    return pc;
  }, []);

  // Send WebRTC offer
  const sendOffer = useCallback(async (stream: MediaStream) => {
    console.log('📤 [Mobile] Creating and sending WebRTC offer...');
    
    try {
      const pc = createPeerConnection();
      peerConnection.current = pc;

      // Add ALL tracks to peer connection with explicit configuration
      stream.getTracks().forEach((track, index) => {
        console.log(`🛤️ [Mobile] Adding track ${index}:`, {
          kind: track.kind,
          enabled: track.enabled,
          readyState: track.readyState,
          muted: track.muted,
          id: track.id
        });

        // CRITICAL: Ensure track is enabled before adding
        track.enabled = true;
        
        const sender = pc.addTrack(track, stream);
        console.log(`✅ [Mobile] Track added to peer connection:`, sender);
        
        // Store video sender for potential track replacement
        if (track.kind === 'video') {
          videoSender.current = sender;
          console.log('📹 [Mobile] Video sender stored for track replacement');
        }
      });

      // Create offer with explicit options
      const offer = await pc.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false
      });

      await pc.setLocalDescription(offer);
      console.log('📋 [Mobile] Local description set');
      console.log('📄 [Mobile] Offer SDP preview:', offer.sdp?.substring(0, 300) + '...');

      // Send to server
      const response = await fetch(`${window.location.origin}/api/connection-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request',
          sessionId,
          mobileData: {
            offer: offer.sdp,
            timestamp: Date.now()
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to send offer: ${response.status}`);
      }

      console.log('✅ [Mobile] Offer sent successfully');
      
      // Start polling for answer
      pollForAnswer();
      
    } catch (error) {
      console.error('❌ [Mobile] Failed to send offer:', error);
      throw error;
    }
  }, [sessionId]);

  // Poll for desktop answer
  const pollForAnswer = useCallback(() => {
    console.log('🔄 [Mobile] Starting to poll for desktop answer...');
    
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`${window.location.origin}/api/connection-request?sessionId=${sessionId}`);
        
        if (response.ok) {
          const data = await response.json();
          
          if (data.status === 'accepted' && data.desktopAnswer && peerConnection.current) {
            console.log('🎉 [Mobile] Desktop answer received!');
            clearInterval(pollInterval);
            
            // Set remote description
            await peerConnection.current.setRemoteDescription(new RTCSessionDescription({
              type: 'answer',
              sdp: data.desktopAnswer
            }));
            
            console.log('✅ [Mobile] WebRTC connection established');
            setConnectionStatus('connected');
          }
        }
      } catch (error) {
        console.error('❌ [Mobile] Polling error:', error);
      }
    }, 1000);

    // Cleanup after 30 seconds
    setTimeout(() => {
      clearInterval(pollInterval);
    }, 30000);
  }, [sessionId]);

  // Main start streaming function
  const startStreaming = useCallback(async () => {
    console.log('🚀 [Mobile] Starting streaming process...');
    setConnectionStatus('connecting');
    setErrorMessage('');

    try {
      // Step 1: Initialize camera
      const stream = await initializeCamera();
      localStream.current = stream;

      // Step 2: Send WebRTC offer
      await sendOffer(stream);
      
      setIsStreaming(true);
      console.log('🎬 [Mobile] Streaming started successfully');
      
    } catch (error) {
      console.error('❌ [Mobile] Streaming failed:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Unknown error');
      setConnectionStatus('error');
      cleanup();
    }
  }, [initializeCamera, sendOffer, cleanup]);

  // BREAKTHROUGH: Replace muted track using sender.replaceTrack()
  const replaceMutedTrack = useCallback(async () => {
    console.log('🔄 [Mobile] Attempting to replace muted track...');
    
    if (!videoSender.current) {
      console.warn('⚠️ [Mobile] No video sender available for track replacement');
      return false;
    }

    try {
      // Get fresh camera stream
      console.log('📷 [Mobile] Getting fresh camera stream for track replacement...');
      const freshStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          frameRate: { ideal: 30, min: 15 }
        },
        audio: false
      });

      const freshVideoTrack = freshStream.getVideoTracks()[0];
      if (!freshVideoTrack) {
        throw new Error('No video track in fresh stream');
      }

      console.log('🆕 [Mobile] Fresh track obtained:', {
        enabled: freshVideoTrack.enabled,
        muted: freshVideoTrack.muted,
        readyState: freshVideoTrack.readyState,
        label: freshVideoTrack.label
      });

      // CRITICAL: Use replaceTrack to replace the muted track
      await videoSender.current.replaceTrack(freshVideoTrack);
      console.log('✅ [Mobile] Track replaced successfully using sender.replaceTrack()');

      // Update local stream and display
      localStream.current = freshStream;
      if (videoRef.current) {
        videoRef.current.srcObject = freshStream;
        console.log('📺 [Mobile] Updated local video display with fresh stream');
      }

      // Update stream info
      setStreamInfo({
        id: freshStream.id,
        active: freshStream.active,
        videoTrackCount: freshStream.getVideoTracks().length,
        videoTrack: {
          enabled: freshVideoTrack.enabled,
          readyState: freshVideoTrack.readyState,
          muted: freshVideoTrack.muted,
          label: freshVideoTrack.label
        }
      });

      return true;
    } catch (error) {
      console.error('❌ [Mobile] Track replacement failed:', error);
      return false;
    }
  }, []);

  // Stop streaming
  const stopStreaming = useCallback(() => {
    console.log('🛑 [Mobile] Stopping streaming...');
    cleanup();
  }, [cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4">
      <div className="max-w-md mx-auto space-y-6">
        
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Mobile Camera Stream</h1>
          <p className="text-gray-400">Session: {sessionId}</p>
        </div>

        {/* Video Preview */}
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          
          {!isStreaming && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
              <VideoOff className="w-16 h-16 text-gray-500" />
            </div>
          )}

          {/* Status indicator */}
          <div className="absolute top-4 left-4">
            {connectionStatus === 'connected' && (
              <div className="bg-green-500 text-white px-2 py-1 rounded text-sm flex items-center gap-1">
                <Wifi className="w-4 h-4" />
                LIVE
              </div>
            )}
            {connectionStatus === 'connecting' && (
              <div className="bg-yellow-500 text-white px-2 py-1 rounded text-sm flex items-center gap-1">
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting
              </div>
            )}
            {connectionStatus === 'error' && (
              <div className="bg-red-500 text-white px-2 py-1 rounded text-sm flex items-center gap-1">
                <WifiOff className="w-4 h-4" />
                Error
              </div>
            )}
          </div>
        </div>

        {/* Stream Information */}
        {streamInfo && (
          <div className="bg-gray-800 rounded-lg p-4 text-sm">
            <h3 className="font-semibold mb-2">Stream Details</h3>
            <div className="space-y-1 text-gray-300">
              <div>Stream ID: {streamInfo.id}</div>
              <div>Active: {streamInfo.active ? 'Yes' : 'No'}</div>
              <div>Video Tracks: {streamInfo.videoTrackCount}</div>
              <div>Track Enabled: {streamInfo.videoTrack.enabled ? 'Yes' : 'No'}</div>
              <div>Track State: {streamInfo.videoTrack.readyState}</div>
              <div>Track Muted: {streamInfo.videoTrack.muted ? 'Yes' : 'No'}</div>
              <div>Label: {streamInfo.videoTrack.label}</div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {errorMessage && (
          <div className="bg-red-900 border border-red-700 rounded-lg p-4">
            <p className="text-red-200">{errorMessage}</p>
          </div>
        )}

        {/* Controls */}
        <div className="space-y-3">
          {!isStreaming ? (
            <Button 
              onClick={startStreaming}
              disabled={connectionStatus === 'connecting'}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {connectionStatus === 'connecting' ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 mr-2" />
                  Start Streaming
                </>
              )}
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
          
          {/* Track Replacement Button - Always visible when streaming */}
          {isStreaming && (
            <Button 
              onClick={replaceMutedTrack}
              className="w-full bg-purple-600 hover:bg-purple-700 mt-2"
            >
              🔄 Replace Muted Track
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default NewMobileClient;
