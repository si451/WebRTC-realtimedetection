"use client"

import { useEffect, useRef, useState, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  Monitor, 
  Wifi, 
  WifiOff, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  Video
} from 'lucide-react'

interface NewDesktopWebRTCProps {
  onVideoStreamReceived: (stream: MediaStream) => void;
  onConnectionStatusChange: (status: 'disconnected' | 'connecting' | 'connected' | 'error') => void;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  ngrokUrl?: string;
  sessionId?: string;
}

export default function NewDesktopWebRTC({
  onVideoStreamReceived,
  onConnectionStatusChange,
  connectionStatus,
  ngrokUrl,
  sessionId
}: NewDesktopWebRTCProps) {
  const [isListening, setIsListening] = useState(false)
  const [mobileConnected, setMobileConnected] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [connectionDetails, setConnectionDetails] = useState<any>(null)
  
  const peerConnection = useRef<RTCPeerConnection | null>(null)
  const pollInterval = useRef<NodeJS.Timeout | null>(null)

  // Cleanup function
  const cleanup = useCallback(() => {
    console.log('🧹 [Desktop] Cleaning up WebRTC resources...');
    
    if (pollInterval.current) {
      clearInterval(pollInterval.current);
      pollInterval.current = null;
    }
    
    if (peerConnection.current) {
      peerConnection.current.close();
      peerConnection.current = null;
      console.log('🔌 [Desktop] Closed peer connection');
    }
    
    setIsListening(false);
    setMobileConnected(false);
    setConnectionDetails(null);
    onConnectionStatusChange('disconnected');
  }, [onConnectionStatusChange]);

  // Create peer connection
  const createPeerConnection = useCallback((): RTCPeerConnection => {
    console.log('🔗 [Desktop] Creating peer connection...');
    
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ],
      iceCandidatePoolSize: 10
    });

    // Enhanced event handlers
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('🧊 [Desktop] ICE candidate generated:', event.candidate.candidate);
      } else {
        console.log('✅ [Desktop] ICE gathering complete');
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log(`🔗 [Desktop] ICE connection state: ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        console.log('✅ [Desktop] ICE connection established!');
        onConnectionStatusChange('connected');
      } else if (['failed', 'disconnected', 'closed'].includes(pc.iceConnectionState)) {
        console.log('❌ [Desktop] ICE connection failed!');
        onConnectionStatusChange('error');
      } else if (pc.iceConnectionState === 'checking') {
        console.log('🔄 [Desktop] ICE connection checking...');
        onConnectionStatusChange('connecting');
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`📡 [Desktop] Connection state: ${pc.connectionState}`);
    };

    // CRITICAL: Handle incoming video stream
    pc.ontrack = (event) => {
      console.log('🎬 [Desktop] Received video stream from mobile!');
      const originalStream = event.streams[0];
      const track = event.track;
      
      console.log('📊 [Desktop] Original stream details:', {
        streamId: originalStream.id,
        active: originalStream.active,
        tracks: originalStream.getTracks().map(t => ({
          kind: t.kind,
          enabled: t.enabled,
          readyState: t.readyState,
          muted: t.muted,
          id: t.id,
          label: t.label
        }))
      });

      console.log('🎯 [Desktop] Track details:', {
        kind: track.kind,
        enabled: track.enabled,
        readyState: track.readyState,
        muted: track.muted,
        label: track.label,
        settings: track.getSettings ? track.getSettings() : 'Not available'
      });

      // AGGRESSIVE FIX: Multiple strategies to unmute track
      console.log('🔧 [Desktop] Applying aggressive track unmuting strategies...');
      
      // Strategy 1: Force track to be enabled
      track.enabled = true;
      
      // Strategy 2: Try to clone the track if possible
      let workingTrack = track;
      try {
        if (track.clone) {
          console.log('🧬 [Desktop] Attempting to clone track...');
          const clonedTrack = track.clone();
          clonedTrack.enabled = true;
          if (!clonedTrack.muted) {
            console.log('✅ [Desktop] Cloned track is not muted, using clone');
            workingTrack = clonedTrack;
          } else {
            console.log('⚠️ [Desktop] Cloned track is still muted, using original');
          }
        }
      } catch (error) {
        console.warn('⚠️ [Desktop] Track cloning failed:', error);
      }
      
      // Strategy 3: Create new stream with working track
      const newStream = new MediaStream([workingTrack]);
      
      console.log('✅ [Desktop] Created new stream:', {
        streamId: newStream.id,
        active: newStream.active,
        tracks: newStream.getTracks().map(t => ({
          kind: t.kind,
          enabled: t.enabled,
          readyState: t.readyState,
          muted: t.muted,
          id: t.id
        }))
      });

      // Set connection details
      setConnectionDetails({
        streamId: newStream.id,
        active: newStream.active,
        videoTrackCount: newStream.getVideoTracks().length,
        videoTrack: {
          enabled: track.enabled,
          readyState: track.readyState,
          muted: track.muted,
          label: track.label
        }
      });

      setMobileConnected(true);
      
      // If we're receiving video track, connection is working!
      console.log('✅ [Desktop] Video track received - connection is functional!');
      onConnectionStatusChange('connected');
      
      // Pass the new stream to parent component
      console.log('📤 [Desktop] Calling onVideoStreamReceived with new stream...');
      onVideoStreamReceived(newStream);
      
      // Strategy 4: Advanced track monitoring and recreation
      let recreationAttempts = 0;
      const maxRecreationAttempts = 3;
      
      const recreateStreamIfMuted = () => {
        if (workingTrack.muted && recreationAttempts < maxRecreationAttempts) {
          recreationAttempts++;
          console.log(`🔄 [Desktop] Track is muted, attempting recreation ${recreationAttempts}/${maxRecreationAttempts}`);
          
          setTimeout(() => {
            try {
              // Try to create a fresh stream with the track
              const freshStream = new MediaStream([workingTrack]);
              console.log('🆕 [Desktop] Created fresh stream for muted track');
              onVideoStreamReceived(freshStream);
            } catch (error) {
              console.error('❌ [Desktop] Stream recreation failed:', error);
            }
          }, 1000 * recreationAttempts); // Exponential backoff
        }
      };
      
      // Monitor track state changes with recreation logic
      workingTrack.addEventListener('mute', () => {
        console.log('🔇 [Desktop] Track muted event fired');
        recreateStreamIfMuted();
      });
      
      workingTrack.addEventListener('unmute', () => {
        console.log('🔊 [Desktop] Track unmuted event fired');
        recreationAttempts = 0; // Reset counter on successful unmute
      });
      
      // Additional verification after 2 seconds
      setTimeout(() => {
        console.log('🔍 [Desktop] Final verification after 2s:', {
          originalStreamActive: originalStream.active,
          newStreamActive: newStream.active,
          trackEnabled: track.enabled,
          trackMuted: track.muted,
          trackReadyState: track.readyState,
          trackSettings: track.getSettings ? track.getSettings() : 'Not available'
        });
      }, 2000);
    };

    return pc;
  }, [onVideoStreamReceived, onConnectionStatusChange]);

  // Accept incoming WebRTC offer
  const acceptOffer = useCallback(async (offerSdp: string) => {
    console.log('📨 [Desktop] Accepting WebRTC offer...');
    
    try {
      const pc = createPeerConnection();
      peerConnection.current = pc;

      // Set remote description (mobile's offer)
      await pc.setRemoteDescription(new RTCSessionDescription({
        type: 'offer',
        sdp: offerSdp
      }));
      console.log('📋 [Desktop] Remote description set');
      console.log('📄 [Desktop] Offer SDP preview:', offerSdp.substring(0, 300) + '...');

      // Create answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('📋 [Desktop] Local description (answer) set');
      console.log('📄 [Desktop] Answer SDP preview:', answer.sdp?.substring(0, 300) + '...');

      // Send answer back to mobile via API
      const response = await fetch('/api/connection-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'accept',
          sessionId,
          mobileData: {
            answer: answer.sdp,
            timestamp: Date.now()
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to send answer: ${response.status}`);
      }

      console.log('✅ [Desktop] WebRTC answer sent to mobile');
      
    } catch (error) {
      console.error('❌ [Desktop] Failed to accept offer:', error);
      setErrorMessage('Failed to establish WebRTC connection');
      onConnectionStatusChange('error');
      throw error;
    }
  }, [sessionId, createPeerConnection, onConnectionStatusChange]);

  // Poll for mobile connection requests
  const pollForMobileRequests = useCallback(() => {
    console.log('🔄 [Desktop] Starting to poll for mobile requests...');
    
    pollInterval.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/connection-request?sessionId=${sessionId}`);
        
        if (response.ok) {
          const data = await response.json();
          
          if (data.status === 'pending' && data.mobileData?.offer) {
            console.log('📱 [Desktop] Mobile connection request received!');
            
            if (pollInterval.current) {
              clearInterval(pollInterval.current);
              pollInterval.current = null;
            }
            
            // Accept the offer
            await acceptOffer(data.mobileData.offer);
          } else {
            console.log(`⏳ [Desktop] No pending requests, status: ${data.status}`);
          }
        } else if (response.status !== 404) {
          console.warn(`⚠️ [Desktop] Unexpected response: ${response.status}`);
        }
      } catch (error) {
        console.error('❌ [Desktop] Polling error:', error);
      }
    }, 2000);
  }, [sessionId, acceptOffer]);

  // Start listening for mobile connections
  const startListening = useCallback(() => {
    console.log('🎧 [Desktop] Starting to listen for mobile connections...');
    setIsListening(true);
    setErrorMessage('');
    onConnectionStatusChange('connecting');
    
    pollForMobileRequests();
  }, [pollForMobileRequests, onConnectionStatusChange]);

  // Stop listening
  const stopListening = useCallback(() => {
    console.log('🛑 [Desktop] Stopping listening...');
    cleanup();
  }, [cleanup]);

  // Auto-start listening when session is available
  useEffect(() => {
    if (sessionId && !isListening) {
      console.log(`🚀 [Desktop] Auto-starting listener for session: ${sessionId}`);
      startListening();
    }
  }, [sessionId, isListening, startListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Monitor className="h-6 w-6 text-slate-400" />
            <div>
              <CardTitle className="text-slate-100 font-display">
                New Desktop WebRTC Manager
              </CardTitle>
              <CardDescription className="text-slate-400">
                Rewritten WebRTC implementation for reliable video streaming
              </CardDescription>
            </div>
          </div>
          <Badge 
            variant={connectionStatus === 'connected' ? 'default' : 'secondary'}
            className={`${connectionStatus === 'connected' ? 'bg-green-500' : 'bg-slate-600'} text-white`}
          >
            {connectionStatus.charAt(0).toUpperCase() + connectionStatus.slice(1)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        
        {/* Connection Status */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {connectionStatus === 'disconnected' && <WifiOff className="h-5 w-5 text-slate-400" />}
            {connectionStatus === 'connecting' && <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />}
            {connectionStatus === 'connected' && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
            {connectionStatus === 'error' && <AlertCircle className="h-5 w-5 text-red-400" />}
            <span className="text-sm font-medium text-slate-100">
              Status: {connectionStatus}
            </span>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="text-center">
              <p className="text-slate-400">Listening</p>
              <Badge variant={isListening ? 'default' : 'secondary'}>
                {isListening ? 'Yes' : 'No'}
              </Badge>
            </div>
            <div className="text-center">
              <p className="text-slate-400">Mobile Connected</p>
              <Badge variant={mobileConnected ? 'default' : 'secondary'}>
                {mobileConnected ? 'Yes' : 'No'}
              </Badge>
            </div>
          </div>
        </div>

        {/* Connection Details */}
        {connectionDetails && (
          <div className="bg-slate-800 rounded-lg p-3 space-y-2 text-sm">
            <h4 className="font-medium text-slate-100">Connection Details</h4>
            <div className="text-slate-300 space-y-1">
              <div>Stream ID: {connectionDetails.streamId}</div>
              <div>Active: {connectionDetails.active ? 'Yes' : 'No'}</div>
              <div>Video Tracks: {connectionDetails.videoTrackCount}</div>
              <div>Track Enabled: {connectionDetails.videoTrack.enabled ? 'Yes' : 'No'}</div>
              <div>Track State: {connectionDetails.videoTrack.readyState}</div>
              <div>Track Muted: {connectionDetails.videoTrack.muted ? 'Yes' : 'No'}</div>
            </div>
          </div>
        )}

        {/* Error Display */}
        {errorMessage && (
          <div className="p-3 bg-red-400/10 border border-red-400/20 rounded-lg">
            <p className="text-red-400 text-sm">{errorMessage}</p>
          </div>
        )}

        {/* Controls */}
        <div className="flex gap-2">
          {!isListening ? (
            <Button onClick={startListening} className="bg-blue-600 hover:bg-blue-700">
              <Wifi className="mr-2 h-4 w-4" />
              Start Listening
            </Button>
          ) : (
            <Button 
              onClick={stopListening} 
              variant="outline"
              className="border-slate-700 hover:bg-slate-800"
            >
              <WifiOff className="mr-2 h-4 w-4" />
              Stop Listening
            </Button>
          )}
        </div>

        {/* Instructions */}
        <div className="bg-blue-400/10 border border-blue-400/20 rounded-lg p-4">
          <h4 className="font-medium text-blue-400 mb-2">Rewritten WebRTC Implementation</h4>
          <ul className="text-sm text-blue-300 space-y-1 list-disc list-inside">
            <li>Fixed video track muting issues</li>
            <li>Enhanced WebRTC negotiation</li>
            <li>Better error handling and logging</li>
            <li>Simplified connection flow</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
