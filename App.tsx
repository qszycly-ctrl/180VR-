import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Upload, FileVideo, Eye } from 'lucide-react';
import VRScene from './components/VRScene';
import Controls from './components/Controls';
import { PlayerSettings, ProjectionType, StereoMode, VideoState } from './types';
import { DEFAULT_FOV } from './constants';

function App() {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const [videoState, setVideoState] = useState<VideoState>({
    url: null,
    name: null,
    isPlaying: false,
    duration: 0,
    currentTime: 0,
    volume: 1,
    isMuted: false,
    isBuffering: false,
  });

  const [settings, setSettings] = useState<PlayerSettings>({
    projection: ProjectionType.VR180,
    stereoMode: StereoMode.MONO,
    fov: DEFAULT_FOV,
  });

  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  
  // A simple counter to trigger camera resets in VRScene
  const [resetTrigger, setResetTrigger] = useState(0);

  // Initialize video element but don't attach to DOM visually
  useEffect(() => {
    const vid = document.createElement('video');
    vid.crossOrigin = "anonymous";
    vid.loop = true;
    vid.playsInline = true;
    vid.style.display = 'none';
    document.body.appendChild(vid);
    setVideoElement(vid);

    // Event listeners
    const onTimeUpdate = () => setVideoState(prev => ({ ...prev, currentTime: vid.currentTime }));
    const onDurationChange = () => setVideoState(prev => ({ ...prev, duration: vid.duration }));
    const onPlay = () => setVideoState(prev => ({ ...prev, isPlaying: true }));
    const onPause = () => setVideoState(prev => ({ ...prev, isPlaying: false }));
    const onWaiting = () => setVideoState(prev => ({ ...prev, isBuffering: true }));
    const onPlaying = () => setVideoState(prev => ({ ...prev, isBuffering: false }));
    
    vid.addEventListener('timeupdate', onTimeUpdate);
    vid.addEventListener('durationchange', onDurationChange);
    vid.addEventListener('play', onPlay);
    vid.addEventListener('pause', onPause);
    vid.addEventListener('waiting', onWaiting);
    vid.addEventListener('playing', onPlaying);

    return () => {
      vid.remove();
      if (videoState.url) {
        URL.revokeObjectURL(videoState.url);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePlay = useCallback(() => {
    if (!videoElement) return;
    if (videoElement.paused) {
      videoElement.play().catch(e => console.error("Play failed:", e));
    } else {
      videoElement.pause();
    }
  }, [videoElement]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only active if a video is loaded
      if (!videoElement || !videoState.url) return;
      
      // Ignore if user is typing in an input (if any existed, though current UI has none)
      if (e.target instanceof HTMLInputElement) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (videoElement.paused) {
            // Frame step forward (approx 1/30s)
            videoElement.currentTime = Math.min(videoElement.duration, videoElement.currentTime + (1/30));
          } else {
            // Fast forward 5s
            videoElement.currentTime = Math.min(videoElement.duration, videoElement.currentTime + 5);
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (videoElement.paused) {
            // Frame step backward
            videoElement.currentTime = Math.max(0, videoElement.currentTime - (1/30));
          } else {
            // Rewind 5s
            videoElement.currentTime = Math.max(0, videoElement.currentTime - 5);
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [videoElement, videoState.url, togglePlay, videoState.isPlaying]);


  const handleFileDrop = useCallback((file: File) => {
    if (!videoElement) return;

    const url = URL.createObjectURL(file);
    videoElement.src = url;
    videoElement.load();
    videoElement.play().catch(e => console.log("Autoplay prevented:", e));

    setVideoState(prev => ({
      ...prev,
      url,
      name: file.name,
      isPlaying: true
    }));
    
    // Auto-detect format hint from filename if possible (simple heuristic)
    const lowerName = file.name.toLowerCase();
    let newSettings = { ...settings };
    
    if (lowerName.includes('360')) {
      newSettings.projection = ProjectionType.VR360;
    } else if (lowerName.includes('180')) {
      newSettings.projection = ProjectionType.VR180;
    }
    
    if (lowerName.includes('sbs') || lowerName.includes('3d')) {
      newSettings.stereoMode = StereoMode.SBS;
    } else if (lowerName.includes('tb') || lowerName.includes('ou')) {
      newSettings.stereoMode = StereoMode.OU;
    }

    setSettings(newSettings);
  }, [videoElement, settings]);

  // Drag and Drop Handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('video/')) {
        handleFileDrop(file);
      } else {
        alert("请拖入有效的视频文件 (MP4, MKV, WEBM 等)。");
      }
    }
  };
  
  const updateFov = (newFov: number) => {
    setSettings(prev => ({ ...prev, fov: newFov }));
  };

  const resetView = useCallback(() => {
    // Reset FOV
    setSettings(prev => ({ ...prev, fov: DEFAULT_FOV }));
    // Trigger Camera Reset
    setResetTrigger(prev => prev + 1);
  }, []);

  const updateSettings = (newSettings: PlayerSettings) => {
    setSettings(newSettings);
  };

  return (
    <div 
      className="w-full h-screen bg-black text-white overflow-hidden relative"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* 3D Scene */}
      <VRScene 
        videoElement={videoElement} 
        settings={settings} 
        onUpdateFov={updateFov} 
        onTogglePlay={togglePlay}
        onResetView={resetView}
        resetTrigger={resetTrigger}
      />

      {/* Loading / Buffering Indicator */}
      {videoState.isBuffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      )}

      {/* Initial Call to Action / Empty State */}
      {!videoState.url && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 z-20">
          <div className={`p-8 border-2 border-dashed rounded-2xl flex flex-col items-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-gray-600 text-gray-400 hover:border-blue-500 hover:text-blue-400'}`}>
            <Upload size={64} className="mb-4" />
            <h1 className="text-2xl font-bold mb-2">拖入 VR 视频文件</h1>
            <p className="text-sm opacity-70">支持 180° 和 360° 格式 (MP4, WEBM, MKV)</p>
            <div className="mt-6 flex gap-4 text-xs font-mono bg-black/30 p-4 rounded-lg">
                <div className="flex items-center gap-2">
                    <Eye size={16}/>
                    <span>默认 180°</span>
                </div>
                <div className="flex items-center gap-2">
                    <FileVideo size={16}/>
                    <span>支持左右 3D</span>
                </div>
            </div>
            <div className="mt-4 text-[10px] opacity-50 space-y-1 text-center">
              <p>空格键播放/暂停 • 双击画面重置视角</p>
              <p>播放时左右键快进 • 暂停时左右键逐帧调整</p>
            </div>
          </div>
          <input 
            type="file" 
            accept="video/*" 
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileDrop(e.target.files[0]);
            }}
          />
        </div>
      )}

      {/* Controls Overlay */}
      {videoState.url && (
        <Controls 
          videoState={videoState} 
          settings={settings} 
          videoElement={videoElement}
          onUpdateSettings={updateSettings}
          onTogglePlay={togglePlay}
        />
      )}
    </div>
  );
}

export default App;