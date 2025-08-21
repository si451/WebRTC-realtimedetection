"use client"

import React, { useRef, useEffect, useCallback, useState } from 'react'
import { Button } from './button'
import { Badge } from './badge'
import type { ConnectionStatus } from '@/lib/types'
import { createWebRTCConnection } from '@/lib/webrtc-logic'

type ProperWebRTCManagerProps = {
  onVideoStreamReceived: (stream: MediaStream) => void
  sessionId: string
  onConnectionStatusChange: (status: ConnectionStatus) => void
  onPeerConnection?: (pc: RTCPeerConnection) => void
  autoStart?: boolean
  persistent?: boolean
}

export function ProperWebRTCManager({
  onVideoStreamReceived,
  sessionId,
  onConnectionStatusChange,
  onPeerConnection,
  autoStart = false,
  persistent = false,
}: ProperWebRTCManagerProps) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected')
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const pollRef = useRef<NodeJS.Timeout | null>(null)

  const setConnStatus = useCallback((s: ConnectionStatus) => {
    setStatus(s)
    onConnectionStatusChange(s)
  }, [onConnectionStatusChange])

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  const handleOffer = useCallback(async (offer: RTCSessionDescriptionInit) => {
    if (!pcRef.current) return
    try {
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(offer))
      const answer = await pcRef.current.createAnswer()
      await pcRef.current.setLocalDescription(answer)
      await fetch('/api/connection-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          type: 'answer',
          payload: answer,
        }),
      })
      console.log('✅ DESKTOP: Answer sent')
    } catch (e) {
  console.error('DESKTOP: handleOffer error', e)
  setConnStatus('error')
    }
  }, [sessionId, setConnStatus])

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/connection-request?sessionId=${sessionId}&role=desktop`)
      if (!res.ok) return
      const data = await res.json()
      if (data.offer) {
        await handleOffer(data.offer)
      }
      if (data.candidates && pcRef.current) {
        for (const c of data.candidates) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(c))
        }
      }
    } catch (e) {
      console.error('DESKTOP: poll error', e)
    }
  }, [sessionId, handleOffer])

  const startConnection = useCallback(() => {
    if (pollRef.current) return
    setConnStatus('connecting')
  const pc = createWebRTCConnection(
      (candidate) => {
        fetch('/api/connection-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            type: 'ice-candidate',
            sender: 'desktop',
            payload: candidate.toJSON(),
          }),
        })
      },
      (event) => {
        if (event.streams && event.streams[0]) {
          onVideoStreamReceived(event.streams[0])
          setConnStatus('connected')
          stopPolling()
        }
      }
    )
    pcRef.current = pc
    if (onPeerConnection) onPeerConnection(pc)
    pollRef.current = setInterval(poll, 2000)
  }, [sessionId, onVideoStreamReceived, poll, setConnStatus, stopPolling, onPeerConnection])

  useEffect(() => {
    return () => {
      stopPolling()
      if (!persistent) {
        pcRef.current?.close()
      }
    }
  }, [stopPolling, persistent])

  useEffect(() => {
    if (autoStart && status === 'disconnected') {
      startConnection()
    }
  }, [autoStart, status, startConnection])

  const badge = () => {
    switch (status) {
      case 'connected': return <Badge variant="secondary">Connected</Badge>
      case 'connecting': return <Badge variant="outline">Connecting…</Badge>
      case 'error': return <Badge variant="destructive">Error</Badge>
      default: return <Badge variant="outline">Disconnected</Badge>
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-white">WebRTC Connection</h3>
        {badge()}
      </div>
      <p className="text-sm text-slate-400 mt-2 mb-4">
        Click to start listening for the mobile offer and exchange ICE candidates.
      </p>
      <Button className="w-full" onClick={startConnection} disabled={status !== 'disconnected'}>
        {status === 'disconnected' ? 'Start Connection' : 'Listening…'}
      </Button>
    </div>
  )
}
