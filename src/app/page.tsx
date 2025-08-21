"use client"

import { useState, useEffect, useCallback } from 'react'
import { AnimatedIndicatorNavbar } from '@/components/navbars/animated-indicator-navbar'
import MetricsDashboard from '@/components/ui/metrics-dashboard'
import ControlPanel from '@/components/ui/control-panel'
import { ProperWebRTCVideo } from '@/components/ui/proper-webrtc-video'
import YoloDetectionService from '@/components/ui/yolo-detection-service'
import { useWebRTCStats } from '@/lib/hooks/use-webrtc-stats'
import type { Detection } from '@/lib/types'
import { useWebRTC } from '@/lib/webrtc-context'
import { QRCodeSVG } from 'qrcode.react'

export default function Home() {
  const [isClient, setIsClient] = useState(false)
  const [activeView, setActiveView] = useState('Dashboard')
  const { sessionId, ngrokUrl, videoStream, peer, connectionStatus, appendConfidences, confHistory } = useWebRTC()
  const [detections, setDetections] = useState<Detection[]>([])
  const stats = useWebRTCStats(peer)
  
  // Debug video stream changes
  useEffect(() => {
    // Only run on client side to prevent hydration issues
    if (typeof window === 'undefined') return;
    
    console.log('Main page: videoStream state changed:', videoStream)
    if (videoStream) {
      console.log('Main page: Stream details:', {
        id: videoStream.id,
        active: videoStream.active,
        tracks: videoStream.getTracks().map(t => ({ kind: t.kind, enabled: t.enabled, readyState: t.readyState }))
      })
      
      // Test if we can access the stream
      try {
        const videoTrack = videoStream.getVideoTracks()[0]
        if (videoTrack) {
          console.log('Main page: Video track found:', {
            enabled: videoTrack.enabled,
            readyState: videoTrack.readyState,
            muted: videoTrack.muted
          })
          
          // Validate stream is working
          if (videoTrack.readyState === 'live' && !videoTrack.muted) {
            console.log('✅ Video track is live and not muted - ready for display')
          } else {
            console.warn('⚠️ Video track issues:', {
              readyState: videoTrack.readyState,
              muted: videoTrack.muted,
              enabled: videoTrack.enabled
            })
          }
        } else {
          console.warn('❌ No video track found in stream')
        }
      } catch (error) {
        console.error('Main page: Error accessing stream tracks:', error)
      }
    } else {
      console.log('Main page: No video stream available')
    }
  }, [videoStream])

  // Additional effect to monitor video element dimensions
  useEffect(() => {
    if (videoStream) {
      // Wait a bit for the video element to be rendered
      const timer = setTimeout(() => {
        const videoElement = document.querySelector('video') as HTMLVideoElement
        if (videoElement) {
          console.log('🎥 Video element found:', {
            offsetWidth: videoElement.offsetWidth,
            offsetHeight: videoElement.offsetHeight,
            clientWidth: videoElement.clientWidth,
            clientHeight: videoElement.clientHeight,
            scrollWidth: videoElement.scrollWidth,
            scrollHeight: videoElement.scrollHeight,
            videoWidth: videoElement.videoWidth,
            videoHeight: videoElement.videoHeight,
            readyState: videoElement.readyState,
            paused: videoElement.paused,
            currentTime: videoElement.currentTime,
            duration: videoElement.duration
          })
        } else {
          console.log('❌ Video element not found in DOM')
        }
      }, 2000)
      
      return () => clearTimeout(timer)
    }
  }, [videoStream])

  const [isRecording, setIsRecording] = useState(false)
  const [processingMode, setProcessingMode] = useState<'wasm' | 'server'>('wasm')
  const [config, setConfig] = useState({
    confidenceThreshold: 0.5,
    nmsThreshold: 0.45,
    resolution: '1280x720',
    frameRate: 30,
    frameThinning: false,
    queueSize: 5
  })
  const [systemMetrics, setSystemMetrics] = useState({
    cpuUsage: 35,
    memoryUsage: 42,
    gpuUsage: 28,
    temperature: 65
  })

  useEffect(() => {
    setIsClient(true)
  }, [])

  // Update system metrics
  useEffect(() => {
    const interval = setInterval(() => {
      setSystemMetrics(prev => ({
        cpuUsage: Math.max(10, Math.min(90, prev.cpuUsage + (Math.random() - 0.5) * 10)),
        memoryUsage: Math.max(20, Math.min(80, prev.memoryUsage + (Math.random() - 0.5) * 5)),
        gpuUsage: Math.max(5, Math.min(95, prev.gpuUsage! + (Math.random() - 0.5) * 15)),
        temperature: Math.max(45, Math.min(85, prev.temperature! + (Math.random() - 0.5) * 3))
      }))
    }, 2000)

    return () => clearInterval(interval)
  }, [])

  const handleStartRecording = useCallback(() => {
    setIsRecording(true)
    console.log('Recording started')
  }, [])

  const handleStopRecording = useCallback(() => {
    setIsRecording(false)
    console.log('Recording stopped')
  }, [])

  const handleRunBenchmark = useCallback(async (duration: number) => {
    const end = Date.now() + duration * 1000
    const samples: { rtt: number; fps: number; up: number; down: number }[] = []
    while (Date.now() < end) {
      const cur = stats.current
      if (cur) {
        samples.push({ rtt: cur.rttMs, fps: cur.fps, up: cur.uplinkMbps, down: cur.downlinkMbps })
      }
      // eslint-disable-next-line no-await-in-loop
      await new Promise(r => setTimeout(r, 250))
    }
    const avg = (arr: number[]) => arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0
    const result = {
      samples: samples.length,
      avgRttMs: avg(samples.map(s => s.rtt)),
      avgFps: avg(samples.map(s => s.fps)),
      avgUplinkMbps: avg(samples.map(s => s.up)),
      avgDownlinkMbps: avg(samples.map(s => s.down)),
    }
    console.log('Benchmark result', result)
  }, [stats.current])

  const handleExportMetrics = useCallback(() => {
    console.log('Exporting metrics')
  }, [])

  const handleExportRecordings = useCallback(() => {
    console.log('Exporting recordings')
  }, [])

  const renderActiveView = () => {
    switch (activeView) {
      case 'Dashboard':
        return (
          <div className="flex flex-col gap-8">
            {/* Video Stream Section */}
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white mb-4">Live Feed</h2>
              <ProperWebRTCVideo
                videoStream={videoStream}
                detections={detections}
                className="w-full aspect-video rounded-lg bg-black"
              />
              <div className="mt-4">
                <YoloDetectionService
                  mode={processingMode}
                  videoStream={videoStream}
                  onDetectionsUpdate={(dets) => {
                    setDetections(dets)
                    if (dets && dets.length) appendConfidences(dets.map(d => d.confidence))
                  }}
                  config={config}
                  server={{ url: process.env.NEXT_PUBLIC_PY_SERVER_URL || 'http://127.0.0.1:8001' }}
                />
              </div>
            </div>

            {/* Control Panels Section */}
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white mb-4">System Control</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Column 1: Connection & Session */}
                <div className="space-y-6">
                  {isClient && sessionId && (
                    <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                      <h3 className="font-medium text-white mb-2">Session Information</h3>
                      <div className="space-y-2 text-sm text-slate-300">
                        <div className="flex justify-between">
                          <span>Session ID:</span>
                          <span className="font-mono">{sessionId}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="flex-shrink-0 mr-2">Mobile URL:</span>
                          <span className="font-mono break-all text-right">{ngrokUrl}/mobile/{sessionId}</span>
                        </div>
                        {ngrokUrl && (
                          <div className="flex flex-col items-center pt-2">
            <QRCodeSVG value={`${ngrokUrl}/mobile/${sessionId}`} size={128} bgColor="#0f172a" fgColor="#e2e8f0" />
                            <span className="text-xs text-slate-500 mt-2">Scan to connect</span>
                          </div>
                        )}
                        <div className="text-xs text-slate-400 pt-2">
                          Share this URL with your mobile device to initiate the connection.
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {/* WebRTC Manager is mounted globally by the WebRTCProvider */}
                </div>

                {/* Column 2: Main Controls */}
                <div className="lg:col-span-2">
                   <ControlPanel
                      mode={processingMode}
                      onModeChange={setProcessingMode}
                      isRecording={isRecording}
                      onStartRecording={handleStartRecording}
                      onStopRecording={handleStopRecording}
                      onRunBenchmark={handleRunBenchmark}
                      onExportMetrics={handleExportMetrics}
                      onExportRecordings={handleExportRecordings}
                      config={config}
                      onConfigChange={setConfig}
                      systemMetrics={systemMetrics}
                    />
                </div>
              </div>
            </div>
          </div>
        )
      case 'Metrics':
        return (
          <MetricsDashboard
            onExportMetrics={(data) => console.log('Exported metrics:', data)}
            pc={peer}
            confHistory={confHistory}
            sessionId={sessionId}
          />
        )
      case 'Settings':
        return (
          <div className="max-w-2xl">
            <ControlPanel
              mode={processingMode}
              onModeChange={setProcessingMode}
              isRecording={isRecording}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onRunBenchmark={handleRunBenchmark}
              onExportMetrics={handleExportMetrics}
              onExportRecordings={handleExportRecordings}
              config={config}
              onConfigChange={setConfig}
              systemMetrics={systemMetrics}
            />
          </div>
        )
      case 'Help':
        return (
          <div className="max-w-4xl bg-slate-900 rounded-lg p-8 border border-slate-800">
            <h2 className="text-2xl font-display font-semibold text-slate-100 mb-6">
              Help & Documentation
            </h2>
            <div className="space-y-6 text-slate-300">
              <div>
                <h3 className="text-lg font-semibold text-slate-100 mb-3">Getting Started</h3>
                <ol className="list-decimal list-inside space-y-2">
                  <li>Connect your mobile device by scanning the QR code or entering the connection URL</li>
                  <li>Allow camera permissions when prompted on your mobile device</li>
                  <li>Select your preferred processing mode (WASM for client-side or Server for cloud processing)</li>
                  <li>Configure detection thresholds and video quality settings</li>
                  <li>Start recording or run benchmarks to test performance</li>
                </ol>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-100 mb-3">Features</h3>
                <ul className="list-disc list-inside space-y-2">
                  <li><strong>Real-time Object Detection:</strong> Live computer vision processing on mobile camera feed</li>
                  <li><strong>Performance Metrics:</strong> Monitor latency, FPS, bandwidth, and system resources</li>
                  <li><strong>Dual Processing Modes:</strong> Choose between local WASM processing or server-side inference</li>
                  <li><strong>Recording & Export:</strong> Capture sessions and export metrics for analysis</li>
                  <li><strong>Adaptive Quality:</strong> Automatic quality adjustment based on network conditions</li>
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-100 mb-3">Troubleshooting</h3>
                <ul className="list-disc list-inside space-y-2">
                  <li>Ensure both devices are on the same network for local connections</li>
                  <li>Check firewall settings if connection fails</li>
                  <li>For public access, configure ngrok URL in connection settings</li>
                  <li>High CPU usage may indicate need for frame thinning or lower resolution</li>
                </ul>
              </div>
            </div>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <AnimatedIndicatorNavbar
        isConnected={connectionStatus === 'connected'}
        onNavItemClick={setActiveView}
      />
      <main className="container mx-auto px-4 py-8">
        {renderActiveView()}
      </main>
    </div>
  )
}