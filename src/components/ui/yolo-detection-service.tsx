"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  Brain, 
  Server, 
  Zap, 
  Loader2, 
  Play, 
  Pause, 
  Settings,
  Activity,
  Clock,
  Target
} from 'lucide-react'
import type { Detection } from '@/lib/types'
import { YoloWasm } from '@/lib/yolo-wasm'

interface YoloDetectionServiceProps {
  mode: 'wasm' | 'server'
  videoStream?: MediaStream
  onDetectionsUpdate: (detections: Detection[]) => void
  config: {
    confidenceThreshold: number
    nmsThreshold: number
    resolution: string
    frameRate: number
    frameThinning: boolean
    queueSize: number
  }
  server?: {
    url: string // e.g., http://127.0.0.1:8001
  }
}

interface DetectionStats {
  totalDetections: number
  averageConfidence: number
  processingTime: number
  fps: number
  queueLength: number
}

export default function YoloDetectionService({
  mode,
  videoStream,
  onDetectionsUpdate,
  config,
  server
}: YoloDetectionServiceProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [detectionStats, setDetectionStats] = useState<DetectionStats>({
    totalDetections: 0,
    averageConfidence: 0,
    processingTime: 0,
    fps: 0,
    queueLength: 0
  })
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const modelRef = useRef<YoloWasm | null>(null)
  const videoElRef = useRef<HTMLVideoElement | null>(null)
  const [lastDetectionTime, setLastDetectionTime] = useState<number>(0)
  
  const processingRef = useRef<boolean>(false)
  const frameCountRef = useRef<number>(0)
  const lastFrameTimeRef = useRef<number>(0)
  const detectionQueueRef = useRef<Detection[]>([])
  const animationFrameRef = useRef<number | null>(null)

  // Load YOLO model (WASM) or noop for server mode
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (mode !== 'wasm') { setModelStatus('ready'); return }
      setModelStatus('loading')
      try {
        // Pick input size from config.resolution like '1280x720' -> use square 640 if large
        const [rw, rh] = config.resolution.split('x').map(Number)
        const target = Math.min(Math.max(rw, rh) || 640, 640) // default 640
        const m = new YoloWasm({
          modelUrl: '/models/yolo11n.onnx',
          inputSize: { width: target, height: target },
          confidenceThreshold: config.confidenceThreshold,
          nmsThreshold: config.nmsThreshold,
        })
        await m.load()
        if (!cancelled) {
          modelRef.current = m
          setModelStatus('ready')
          console.log('YOLO WASM model loaded')
        }
      } catch (err) {
        console.error('Failed to load YOLO model:', err)
        if (!cancelled) setModelStatus('error')
      }
    }
    load()
    return () => { cancelled = true }
  }, [mode, config.confidenceThreshold, config.nmsThreshold, config.resolution])

  // Process video frames for detection
  const processFrame = useCallback(async (videoElement: HTMLVideoElement) => {
    if (!processingRef.current || !videoElement) return
    const now = performance.now()
    const begin = performance.now()
    try {
      let dets: Detection[] = []
      if (mode === 'wasm' && modelRef.current) {
        const wasmDets = await modelRef.current.infer(videoElement)
        dets = wasmDets.map((d, i) => ({
          id: `det-${Date.now()}-${i}`,
          class_name: d.className,
          confidence: d.confidence,
          bbox: d.bbox,
          capture_ts: Date.now(),
          frame_id: frameCountRef.current,
        }))
      } else if (mode === 'server' && server?.url) {
        // Capture current frame as JPEG and send to Python server
        const w = videoElement.videoWidth
        const h = videoElement.videoHeight
        if (w > 0 && h > 0) {
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(videoElement, 0, 0, w, h)
          const blob: Blob = await new Promise(resolve => canvas.toBlob(b => resolve(b as Blob), 'image/jpeg', 0.7)!)
          const form = new FormData()
          form.append('image', blob, 'frame.jpg')
          form.append('width', String(w))
          form.append('height', String(h))
          form.append('conf_th', String(config.confidenceThreshold))
          form.append('nms_th', String(config.nmsThreshold))
          const resp = await fetch(`${server.url}/infer`, { method: 'POST', body: form })
          if (resp.ok) {
            const data = await resp.json()
            const srvDets = (data?.detections || []) as Array<{class_name:string;confidence:number;bbox:[number,number,number,number]}> 
            dets = srvDets.map((d, i) => ({
              id: `det-${Date.now()}-${i}`,
              class_name: d.class_name,
              confidence: Math.max(0, Math.min(1, d.confidence)),
              bbox: d.bbox,
              capture_ts: Date.now(),
              frame_id: frameCountRef.current,
            }))
          } else {
            dets = []
          }
        }
      } else {
        dets = []
      }

      // Queue and stats
      detectionQueueRef.current = [...detectionQueueRef.current, ...dets]
      if (detectionQueueRef.current.length > config.queueSize) {
        detectionQueueRef.current = detectionQueueRef.current.slice(-config.queueSize)
      }
      const processingTime = performance.now() - begin
      const totalDetections = detectionStats.totalDetections + dets.length
      const averageConfidence = dets.length > 0
        ? dets.reduce((s, d) => s + d.confidence, 0) / dets.length
        : 0
      setDetectionStats(prev => ({
        ...prev,
        totalDetections,
        averageConfidence,
        processingTime,
        queueLength: detectionQueueRef.current.length,
      }))
      onDetectionsUpdate(dets)
      setLastDetectionTime(now)
    } catch (err) {
      console.error('Detection processing error:', err)
    }

    // Target FPS control
    const targetMs = 1000 / Math.max(1, config.frameRate)
    const delay = Math.max(0, targetMs - (performance.now() - now))
    if (processingRef.current) {
      if (delay > 4) {
        setTimeout(() => processFrame(videoElement), delay)
      } else {
        animationFrameRef.current = requestAnimationFrame(() => processFrame(videoElement))
      }
    }
  }, [mode, config.frameRate, config.queueSize, onDetectionsUpdate, detectionStats.totalDetections])

  // Start/stop processing
  const toggleProcessing = useCallback(() => {
  if (!videoStream || modelStatus !== 'ready') return

    if (processingRef.current) {
      // Stop processing
      processingRef.current = false
      setIsProcessing(false)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    } else {
      // Start processing
      processingRef.current = true
      setIsProcessing(true)
      
      // Create or reuse processing video element
      if (!videoElRef.current) {
        videoElRef.current = document.createElement('video')
        videoElRef.current.muted = true
        videoElRef.current.autoplay = true
        videoElRef.current.playsInline = true
      }
      videoElRef.current.srcObject = videoStream
  videoElRef.current.play().catch(()=>{})
      processFrame(videoElRef.current)
    }
  }, [videoStream, modelStatus, processFrame])

  // Update FPS calculation
  useEffect(() => {
    if (isProcessing) {
      const interval = setInterval(() => {
        const now = performance.now()
        const timeDiff = now - lastFrameTimeRef.current
        const fps = timeDiff > 0 ? 1000 / timeDiff : 0
        
        setDetectionStats(prev => ({ ...prev, fps }))
        lastFrameTimeRef.current = now
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [isProcessing])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      processingRef.current = false
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  const getModeIcon = () => {
    return mode === 'wasm' ? <Zap className="h-5 w-5" /> : <Server className="h-5 w-5" />
  }

  const getModeColor = () => {
    return mode === 'wasm' ? 'text-blue-400' : 'text-green-400'
  }

  const getStatusColor = () => {
    switch (modelStatus) {
      case 'ready': return 'text-emerald-400'
      case 'loading': return 'text-yellow-400'
      case 'error': return 'text-red-400'
      default: return 'text-slate-400'
    }
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Brain className="h-6 w-6 text-slate-400" />
            <div>
              <CardTitle className="text-slate-100 font-display">
                YOLO Detection Service
              </CardTitle>
              <CardDescription className="text-slate-400">
                Real-time object detection using {mode.toUpperCase()} mode
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={getModeColor()}>
              {getModeIcon()}
              {mode.toUpperCase()}
            </Badge>
            <Badge 
              variant={modelStatus === 'ready' ? 'default' : 'secondary'}
              className={getStatusColor()}
            >
              {modelStatus}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Model Status */}
        {modelStatus === 'loading' && (
          <div className="flex items-center gap-3 p-3 bg-slate-800 rounded-lg">
            <Loader2 className="h-5 w-5 text-yellow-400 animate-spin" />
            <span className="text-sm text-slate-300">
              Loading YOLO model... This may take a few seconds.
            </span>
          </div>
        )}

        {modelStatus === 'error' && (
          <div className="flex items-center gap-3 p-3 bg-red-400/10 border border-red-400/20 rounded-lg">
            <Target className="h-5 w-5 text-red-400" />
            <span className="text-sm text-red-400">
              Failed to load YOLO model. Please check configuration.
            </span>
          </div>
        )}

        {/* Processing Controls */}
        {modelStatus === 'ready' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Button
                onClick={toggleProcessing}
                disabled={!videoStream}
                className={`${
                  isProcessing 
                    ? 'bg-red-600 hover:bg-red-700' 
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Pause className="mr-2 h-4 w-4" />
                    Stop Detection
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Start Detection
                  </>
                )}
              </Button>
              
              {!videoStream && (
                <span className="text-sm text-slate-400">
                  Connect a video stream to start detection
                </span>
              )}
            </div>

            {/* Processing Status */}
            {isProcessing && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <Activity className="h-4 w-4 text-green-400" />
                  <span className="text-slate-300">Processing Active</span>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="text-center">
                    <p className="text-slate-400">FPS</p>
                    <p className="text-slate-100 font-medium">
                      {detectionStats.fps.toFixed(1)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-400">Queue</p>
                    <p className="text-slate-100 font-medium">
                      {detectionStats.queueLength}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Detection Statistics */}
        <div className="space-y-4">
          <h4 className="font-medium text-slate-100 flex items-center gap-2">
            <Target className="h-4 w-4" />
            Detection Statistics
          </h4>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="text-center">
              <p className="text-slate-400">Total Detections</p>
              <p className="text-slate-100 font-medium">
                {detectionStats.totalDetections}
              </p>
            </div>
            <div className="text-center">
              <p className="text-slate-400">Avg Confidence</p>
              <p className="text-slate-100 font-medium">
                {(detectionStats.averageConfidence * 100).toFixed(1)}%
              </p>
            </div>
            <div className="text-center">
              <p className="text-slate-400">Processing Time</p>
              <p className="text-slate-100 font-medium">
                {detectionStats.processingTime.toFixed(0)}ms
              </p>
            </div>
            <div className="text-center">
              <p className="text-slate-400">Last Detection</p>
              <p className="text-slate-100 font-medium">
                {lastDetectionTime > 0 ? 'Active' : 'None'}
              </p>
            </div>
          </div>
        </div>

        {/* Configuration Info */}
        <div className="space-y-3">
          <h4 className="font-medium text-slate-100 flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Current Configuration
          </h4>
          
          <div className="bg-slate-800 rounded-lg p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Confidence Threshold:</span>
              <span className="text-slate-100">{(config.confidenceThreshold * 100).toFixed(0)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Resolution:</span>
              <span className="text-slate-100">{config.resolution}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Frame Rate:</span>
              <span className="text-slate-100">{config.frameRate} FPS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Frame Thinning:</span>
              <span className="text-slate-100">{config.frameThinning ? 'Enabled' : 'Disabled'}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
