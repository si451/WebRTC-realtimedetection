"use client"

import React, { useState, useCallback, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Progress } from '@/components/ui/progress'
import {
  Play,
  Pause,
  Square,
  Timer,
  Settings,
  Video,
  Cpu,
  HardDrive,
  Download,
  Activity,
  Zap,
  Globe,
  Server,
  Info,
  MemoryStick
} from 'lucide-react'

interface ControlPanelProps {
  mode: 'wasm' | 'server'
  onModeChange: (mode: 'wasm' | 'server') => void
  isRecording: boolean
  onStartRecording: () => void
  onStopRecording: () => void
  onRunBenchmark: (duration: number) => void
  onExportMetrics: () => void
  onExportRecordings: () => void
  config: {
    confidenceThreshold: number
    nmsThreshold: number
    resolution: string
    frameRate: number
    frameThinning: boolean
    queueSize: number
  }
  onConfigChange: (config: any) => void
  systemMetrics: {
    cpuUsage: number
    memoryUsage: number
    gpuUsage?: number
    temperature?: number
  }
}

export default function ControlPanel({
  mode,
  onModeChange,
  isRecording,
  onStartRecording,
  onStopRecording,
  onRunBenchmark,
  onExportMetrics,
  onExportRecordings,
  config,
  onConfigChange,
  systemMetrics
}: ControlPanelProps) {
  const [benchmarkDuration, setBenchmarkDuration] = useState(30)
  const [isRunningBenchmark, setIsRunningBenchmark] = useState(false)
  const [benchmarkProgress, setBenchmarkProgress] = useState(0)
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)

  const handleBenchmarkRun = useCallback(async () => {
    if (isRunningBenchmark) return
    setIsRunningBenchmark(true)
    setBenchmarkProgress(0)
    // Drive progress locally to match selected duration
    const start = Date.now()
    const end = start + benchmarkDuration * 1000
    progressTimerRef.current && clearInterval(progressTimerRef.current)
    progressTimerRef.current = setInterval(() => {
      const now = Date.now()
      const pct = Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100))
      setBenchmarkProgress(pct)
      if (now >= end) {
        progressTimerRef.current && clearInterval(progressTimerRef.current)
        progressTimerRef.current = null
      }
    }, 200)

    await onRunBenchmark(benchmarkDuration)
    // Ensure we show 100% before finishing
    setBenchmarkProgress(100)
    progressTimerRef.current && clearInterval(progressTimerRef.current)
    progressTimerRef.current = null
    setIsRunningBenchmark(false)
  }, [benchmarkDuration, onRunBenchmark, isRunningBenchmark])

  const updateConfig = useCallback((key: string, value: any) => {
    onConfigChange({ ...config, [key]: value })
  }, [config, onConfigChange])

  return (
    <TooltipProvider>
      <div className="space-y-6 bg-slate-950 text-slate-100">
        {/* Processing Mode */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Zap className="w-5 h-5 text-blue-600" />
              Processing Mode
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-slate-400" />
                <span className="text-sm text-slate-400">WASM</span>
              </div>
              <Switch
                checked={mode === 'server'}
                onCheckedChange={(checked) => onModeChange(checked ? 'server' : 'wasm')}
                className="data-[state=checked]:bg-blue-600"
              />
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-slate-400" />
                <span className="text-sm text-slate-400">Server</span>
              </div>
              <Badge variant={mode === 'server' ? 'default' : 'secondary'} className="ml-auto">
                {mode.toUpperCase()}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Recording Controls */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Video className="w-5 h-5 text-emerald-400" />
              Recording Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Button
                onClick={isRecording ? onStopRecording : onStartRecording}
                size="sm"
                className={isRecording 
                  ? "bg-red-600 hover:bg-red-700 text-white" 
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }
              >
                {isRecording ? (
                  <>
                    <Square className="w-4 h-4 mr-2" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Start Recording
                  </>
                )}
              </Button>
              {isRecording && (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" />
                  <span className="text-sm text-slate-400">Recording...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Benchmark Runner */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Timer className="w-5 h-5 text-blue-600" />
              Benchmark Runner
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Select
                value={benchmarkDuration.toString()}
                onValueChange={(value) => setBenchmarkDuration(Number(value))}
              >
                <SelectTrigger className="w-24 bg-slate-800 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="15">15s</SelectItem>
                  <SelectItem value="30">30s</SelectItem>
                  <SelectItem value="60">60s</SelectItem>
                  <SelectItem value="120">2m</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={handleBenchmarkRun}
                disabled={isRunningBenchmark}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isRunningBenchmark ? (
                  <>
                    <Pause className="w-4 h-4 mr-2" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Run Benchmark
                  </>
                )}
              </Button>
            </div>
            {isRunningBenchmark && (
              <Progress 
                value={benchmarkProgress} 
                className="w-full h-2"
              />
            )}
          </CardContent>
        </Card>

        {/* Model Configuration */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Settings className="w-5 h-5 text-slate-400" />
              Model Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label className="text-sm font-medium flex items-center gap-2 cursor-help">
                      Confidence Threshold
                      <Info className="w-4 h-4 text-slate-500" />
                    </label>
                  </TooltipTrigger>
                  <TooltipContent className="bg-slate-800 border-slate-700">
                    <p className="text-sm">Minimum confidence score for detections (0.0-1.0)</p>
                  </TooltipContent>
                </Tooltip>
                <span className="text-sm text-slate-400 font-mono">
                  {config.confidenceThreshold.toFixed(2)}
                </span>
              </div>
              <Slider
                value={[config.confidenceThreshold]}
                onValueChange={([value]) => updateConfig('confidenceThreshold', value)}
                max={1}
                min={0}
                step={0.01}
                className="w-full"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label className="text-sm font-medium flex items-center gap-2 cursor-help">
                      NMS Threshold
                      <Info className="w-4 h-4 text-slate-500" />
                    </label>
                  </TooltipTrigger>
                  <TooltipContent className="bg-slate-800 border-slate-700">
                    <p className="text-sm">Non-Maximum Suppression threshold for overlapping boxes</p>
                  </TooltipContent>
                </Tooltip>
                <span className="text-sm text-slate-400 font-mono">
                  {config.nmsThreshold.toFixed(2)}
                </span>
              </div>
              <Slider
                value={[config.nmsThreshold]}
                onValueChange={([value]) => updateConfig('nmsThreshold', value)}
                max={1}
                min={0}
                step={0.01}
                className="w-full"
              />
            </div>
          </CardContent>
        </Card>

        {/* Video Quality Settings */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Video className="w-5 h-5 text-slate-400" />
              Video Quality
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Resolution</label>
              <Select
                value={config.resolution}
                onValueChange={(value) => updateConfig('resolution', value)}
              >
                <SelectTrigger className="bg-slate-800 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="640x480">640×480</SelectItem>
                  <SelectItem value="1280x720">1280×720 (HD)</SelectItem>
                  <SelectItem value="1920x1080">1920×1080 (FHD)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Frame Rate</label>
                <span className="text-sm text-slate-400 font-mono">
                  {config.frameRate} FPS
                </span>
              </div>
              <Slider
                value={[config.frameRate]}
                onValueChange={([value]) => updateConfig('frameRate', value)}
                max={60}
                min={5}
                step={5}
                className="w-full"
              />
            </div>
          </CardContent>
        </Card>

        {/* Performance Optimization */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Activity className="w-5 h-5 text-slate-400" />
              Performance Optimization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Tooltip>
                <TooltipTrigger asChild>
                  <label className="text-sm font-medium flex items-center gap-2 cursor-help">
                    Frame Thinning
                    <Info className="w-4 h-4 text-slate-500" />
                  </label>
                </TooltipTrigger>
                <TooltipContent className="bg-slate-800 border-slate-700">
                  <p className="text-sm">Skip frames to reduce processing load</p>
                </TooltipContent>
              </Tooltip>
              <Switch
                checked={config.frameThinning}
                onCheckedChange={(checked) => updateConfig('frameThinning', checked)}
                className="data-[state=checked]:bg-blue-600"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label className="text-sm font-medium flex items-center gap-2 cursor-help">
                      Queue Size
                      <Info className="w-4 h-4 text-slate-500" />
                    </label>
                  </TooltipTrigger>
                  <TooltipContent className="bg-slate-800 border-slate-700">
                    <p className="text-sm">Maximum number of frames in processing queue</p>
                  </TooltipContent>
                </Tooltip>
                <span className="text-sm text-slate-400 font-mono">
                  {config.queueSize}
                </span>
              </div>
              <Slider
                value={[config.queueSize]}
                onValueChange={([value]) => updateConfig('queueSize', value)}
                max={20}
                min={1}
                step={1}
                className="w-full"
              />
            </div>
          </CardContent>
        </Card>

        {/* Export Controls */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Download className="w-5 h-5 text-slate-400" />
              Export Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              onClick={onExportMetrics}
              variant="outline"
              size="sm"
              className="w-full bg-slate-800 border-slate-700 hover:bg-slate-700"
            >
              <Download className="w-4 h-4 mr-2" />
              Export Metrics
            </Button>
            <Button
              onClick={onExportRecordings}
              variant="outline"
              size="sm"
              className="w-full bg-slate-800 border-slate-700 hover:bg-slate-700"
            >
              <Video className="w-4 h-4 mr-2" />
              Export Recordings
            </Button>
          </CardContent>
        </Card>

        {/* System Resource Monitoring */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg font-display">
              <Cpu className="w-5 h-5 text-slate-400" />
              System Resources
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium">CPU Usage</span>
                </div>
                <span className="text-sm text-slate-400 font-mono">
                  {systemMetrics.cpuUsage.toFixed(1)}%
                </span>
              </div>
              <Progress 
                value={systemMetrics.cpuUsage} 
                className="w-full h-2"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MemoryStick className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium">Memory Usage</span>
                </div>
                <span className="text-sm text-slate-400 font-mono">
                  {systemMetrics.memoryUsage.toFixed(1)}%
                </span>
              </div>
              <Progress 
                value={systemMetrics.memoryUsage} 
                className="w-full h-2"
              />
            </div>

            {systemMetrics.gpuUsage !== undefined && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-medium">GPU Usage</span>
                  </div>
                  <span className="text-sm text-slate-400 font-mono">
                    {systemMetrics.gpuUsage.toFixed(1)}%
                  </span>
                </div>
                <Progress 
                  value={systemMetrics.gpuUsage} 
                  className="w-full h-2"
                />
              </div>
            )}

            <Separator className="bg-slate-800" />

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Processing Capability</span>
              <Badge 
                variant={systemMetrics.cpuUsage > 80 ? 'destructive' : 'default'}
                className={systemMetrics.cpuUsage > 80 ? 'bg-red-600' : 'bg-emerald-600'}
              >
                {systemMetrics.cpuUsage > 80 ? 'High Load' : 'Optimal'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  )
}