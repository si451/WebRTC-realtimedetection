'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Video, VideoOff, Play, Wifi, WifiOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface MobilePageClientProps {
  sessionId: string;
}

const MobilePageClient = ({ sessionId }: MobilePageClientProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [errorMessage, setErrorMessage] = useState('');
  const [desktopConnected, setDesktopConnected] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsClient(true);
    // Cleanup on unmount
    return () => {
      console.log('MobilePageClient unmounting, stopping all activity.');
      stopStreaming();
    };
  }, []);

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
    if (isPolling) {
      setIsPolling(false);
      console.log('⏹️ [Mobile] Polling stopped.');
    }
  }, [isPolling]);

  const startStreaming = async () => {
    try {
      console.log('🚀 [Mobile] Attempting to start streaming...');
      setConnectionStatus('connecting')
      setErrorMessage('')
      
      console.log('🎥 [Mobile] Requesting user media (camera)...');
      
      // Try with simplified constraints first
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 1280 }, 
            height: { ideal: 720 },
            facingMode: 'environment'
          }, 
          audio: false 
        });
      } catch (error) {
        console.warn('⚠️ [Mobile] Failed with environment camera, trying any camera:', error);
        // Fallback to any available camera
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: true, 
          audio: false 
        });
      }
      
      localStream.current = stream;
      console.log('✅ [Mobile] User media obtained successfully:', {
        streamId: stream.id,
        active: stream.active,
        tracks: stream.getTracks().length,
        videoTracks: stream.getVideoTracks().length
      });
      
      // Validate video tracks
      const videoTracks = stream.getVideoTracks();
      if (videoTracks.length === 0) {
        throw new Error('No video tracks found in stream');
      }
      
      const videoTrack = videoTracks[0];
      console.log('🎯 [Mobile] Primary video track:', {
        kind: videoTrack.kind,
        enabled: videoTrack.enabled,
        readyState: videoTrack.readyState,
        muted: videoTrack.muted,
        label: videoTrack.label
      });
      
      if (videoTrack.getSettings) {
        console.log('⚙️ [Mobile] Video track settings:', videoTrack.getSettings());
      }
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        console.log('🔌 [Mobile] Attached stream to video element.');
      }
      
      console.log('🧊 [Mobile] Creating new RTCPeerConnection...');
      peerConnection.current = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      });
      console.log('✅ [Mobile] RTCPeerConnection created.');

      peerConnection.current.onicecandidate = (event) => {
        if (event.candidate) {
          console.log('🧊 [Mobile] New ICE candidate found:', event.candidate);
        } else {
          console.log('✅ [Mobile] All ICE candidates have been gathered.');
        }
      };

      peerConnection.current.oniceconnectionstatechange = () => {
        if (peerConnection.current) {
          console.log(`🔗 [Mobile] ICE Connection State changed to: ${peerConnection.current.iceConnectionState}`);
        }
      };
      
      stream.getTracks().forEach(track => {
        if (peerConnection.current) {
          console.log(`🛤️ [Mobile] Adding track to PeerConnection:`, {
            kind: track.kind,
            enabled: track.enabled,
            readyState: track.readyState,
            muted: track.muted,
            label: track.label,
            id: track.id
          });
          
          // Get track settings if available
          if (track.getSettings) {
            console.log(`⚙️ [Mobile] Track settings:`, track.getSettings());
          }
          
          peerConnection.current.addTrack(track, stream)
          console.log(`✅ [Mobile] Track added successfully`);
        }
      });
      
      console.log('📄 [Mobile] Creating WebRTC offer...');
      const offer = await peerConnection.current.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false  // We're sending video, not receiving
      });
      await peerConnection.current.setLocalDescription(offer);
      console.log('✅ [Mobile] WebRTC offer created and set as local description.');
      console.log('📝 [Mobile] Offer SDP preview:', offer.sdp?.substring(0, 200) + '...');
      
      console.log(`📡 [Mobile] Sending connection offer for session: ${sessionId}`);
      
      const baseUrl = window.location.origin;
      const response = await fetch(`${baseUrl}/api/connection-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'request',
          sessionId,
          mobileData: {
            offer: offer.sdp,
            timestamp: Date.now()
          }
        })
      });

      if (response.ok) {
        console.log('✅ [Mobile] Connection request sent successfully to server.');
        setConnectionStatus('connected');
        setIsStreaming(true);
        pollForDesktopResponse();
      } else {
        const errorText = await response.text();
        console.error(`❌ [Mobile] Failed to send connection request. Status: ${response.status}`, errorText);
        throw new Error(`Failed to send connection request: ${response.status}`);
      }
      
    } catch (error) {
      console.error('❌ [Mobile] Error in startStreaming:', error);
      setErrorMessage(`Failed to start streaming. Error: ${error instanceof Error ? error.message : String(error)}`);
      setConnectionStatus('error');
    }
  };

  const pollForDesktopResponse = useCallback(() => {
    if (isPolling) {
      console.warn('⚠️ [Mobile] Already polling, ignoring request to start again.');
      return;
    }
    
    setIsPolling(true);
    console.log('🔄 [Mobile] Starting to poll for desktop response...');
    
    pollIntervalRef.current = setInterval(async () => {
      try {
        const baseUrl = window.location.origin;
        console.log(`🔍 [Mobile] Polling for desktop response on session: ${sessionId}`);
        const response = await fetch(`${baseUrl}/api/connection-request?sessionId=${sessionId}`);
        
        if (response.ok) {
          const data = await response.json();
          console.log('📲 [Mobile] Received polling response from server:', data);
          
          if (data.status === 'accepted' && peerConnection.current && data.desktopAnswer) {
            console.log('✅ [Mobile] Desktop has accepted the connection!');
            stopPolling();
            
            console.log('📄 [Mobile] Setting remote description with desktop answer...');
            try {
              await peerConnection.current.setRemoteDescription(new RTCSessionDescription({
                type: 'answer',
                sdp: data.desktopAnswer
              }));
              console.log('✅ [Mobile] WebRTC remote description (answer) set successfully.');
              setDesktopConnected(true);
              
              peerConnection.current.onconnectionstatechange = () => {
                if (peerConnection.current) {
                  const state = peerConnection.current.connectionState;
                  console.log(`🔗 [Mobile] WebRTC Connection State changed to: ${state}`);
                  if (state === 'connected') {
                    console.log('🎉 [Mobile] WebRTC connection established successfully!');
                  } else if (['disconnected', 'failed', 'closed'].includes(state)) {
                    console.error(`🔌 [Mobile] WebRTC connection lost. State: ${state}`);
                    setErrorMessage('WebRTC connection lost.');
                    setConnectionStatus('error');
                  }
                }
              };
              
            } catch (error) {
              console.error('❌ [Mobile] Error setting remote description:', error);
              setErrorMessage('Failed to establish WebRTC connection with desktop.');
              setConnectionStatus('error');
            }
          } else {
            console.log(`⏳ [Mobile] Desktop has not accepted yet. Status: ${data.status}`);
          }
        } else if (response.status === 404) {
          console.warn('❓ [Mobile] Desktop session not found yet, continuing to poll...');
        } else {
          console.error(`⚠️ [Mobile] Unexpected polling response status: ${response.status}`);
        }
      } catch (error) {
        console.error('❌ [Mobile] Error during polling:', error);
      }
    }, 2000);

    pollTimeoutRef.current = setTimeout(() => {
      if (isPolling) {
        console.error('⏰ [Mobile] Polling timeout reached. Desktop did not respond.');
        setErrorMessage('Desktop did not respond in time. Please ensure the desktop page is open and connected.');
        setConnectionStatus('error');
        stopPolling();
      }
    }, 30000); // 30 seconds
  }, [isPolling, sessionId, stopPolling]);

  const stopStreaming = useCallback(() => {
    console.log('🛑 [Mobile] Stopping stream and all connections...');
    stopPolling();

    if (peerConnection.current) {
      console.log('🔌 [Mobile] Closing PeerConnection.');
      peerConnection.current.close();
      peerConnection.current = null;
    }
    
    if (localStream.current) {
      console.log('🎥 [Mobile] Stopping camera tracks.');
      localStream.current.getTracks().forEach(track => track.stop());
      localStream.current = null;
    }
    
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject = null;
    }
    
    setIsStreaming(false);
    setConnectionStatus('disconnected');
    setDesktopConnected(false);
    setErrorMessage('');
    console.log('✅ [Mobile] Streaming stopped and resources cleaned up.');
  }, [stopPolling]);

  const getStatusIcon = () => {
    switch (connectionStatus) {
      case 'disconnected':
        return <WifiOff className="h-5 w-5 text-red-400" />;
      case 'connecting':
        return <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />;
      case 'connected':
        return <CheckCircle2 className="h-5 w-5 text-emerald-400" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-400" />;
      default:
        return <WifiOff className="h-5 w-5 text-red-400" />;
    }
  };

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'disconnected':
        return 'text-red-400';
      case 'connecting':
        return 'text-blue-600';
      case 'connected':
        return 'text-emerald-400';
      case 'error':
        return 'text-red-400';
      default:
        return 'text-red-400';
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-slate-100">Mobile Camera Stream</h1>
          <p className="text-slate-400">Session ID: {sessionId}</p>
          <div className="flex items-center justify-center gap-2">
            {getStatusIcon()}
            <span className={`text-sm font-medium ${getStatusColor()}`}>
              {connectionStatus.charAt(0).toUpperCase() + connectionStatus.slice(1)}
            </span>
          </div>
        </div>

        {/* Connection Status */}
        <div className="bg-slate-800 rounded-lg p-4 space-y-3">
          <h3 className="font-medium text-slate-100">Connection Status</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="text-center">
              <p className="text-slate-400">Signaling</p>
              <Badge variant={connectionStatus === 'connected' ? 'default' : 'secondary'}>
                {connectionStatus === 'connected' ? 'Ready' : 'Not Ready'}
              </Badge>
            </div>
            <div className="text-center">
              <p className="text-slate-400">Desktop</p>
              <Badge variant={desktopConnected ? 'default' : 'secondary'}>
                {desktopConnected ? 'Connected' : 'Waiting'}
              </Badge>
            </div>
          </div>
        </div>

        {/* Video Preview */}
        <div className="bg-slate-800 rounded-lg p-4 space-y-3">
          <h3 className="font-medium text-slate-100">Camera Preview</h3>
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-64 bg-slate-700 rounded-lg object-cover"
            />
            {!isStreaming && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-700/50 rounded-lg">
                <div className="text-center text-slate-400">
                  <VideoOff className="h-12 w-12 mx-auto mb-2" />
                  <p>Camera not active</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Error Display */}
        {errorMessage && (
          <div className="p-3 bg-red-400/10 border border-red-400/20 rounded-lg">
            <p className="text-red-400 text-sm">{errorMessage}</p>
          </div>
        )}

        {/* Controls */}
        <div className="flex gap-3 justify-center">
          {!isStreaming ? (
            <Button 
              onClick={startStreaming} 
              disabled={connectionStatus === 'connecting'}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {connectionStatus === 'connecting' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              Start Streaming
            </Button>
          ) : (
            <Button 
              onClick={stopStreaming} 
              variant="outline"
              className="border-red-600 text-red-400 hover:bg-red-600 hover:text-white"
            >
              <VideoOff className="mr-2 h-4 w-4" />
              Stop Streaming
            </Button>
          )}
        </div>

        {/* Instructions */}
        <div className="bg-blue-400/10 border border-blue-400/20 rounded-lg p-4">
          <h4 className="font-medium text-blue-400 mb-2">How to Connect:</h4>
          <ol className="text-sm text-blue-300 space-y-1 list-decimal list-inside">
            <li>Ensure desktop is running and waiting for connection</li>
            <li>Click "Start Streaming" to begin camera stream</li>
            <li>Allow camera permissions when prompted</li>
            <li>Wait for desktop to accept the connection</li>
          </ol>
        </div>

        {/* Current Connection URL */}
        <div className="bg-slate-800 rounded-lg p-3">
          <p className="text-sm text-slate-400 mb-2">Current Connection URL:</p>
          <p className="text-sm font-mono text-slate-200 break-all">
            {isClient ? window.location.href : ''}
          </p>
        </div>
      </div>
    </div>
  );
};

export default MobilePageClient;
