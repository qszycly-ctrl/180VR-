import React, { useRef, useState } from 'react';
import { 
  Play, Pause, Volume2, VolumeX, Settings, 
  Maximize, Monitor, Layers
} from 'lucide-react';
import { PlayerSettings, ProjectionType, StereoMode, VideoState } from '../types';
import { DEFAULT_FOV } from '../constants';

interface ControlsProps {
  videoState: VideoState;
  settings: PlayerSettings;
  videoElement: HTMLVideoElement | null;
  onUpdateSettings: (s: PlayerSettings) => void;
  onTogglePlay: () => void;
}

const formatTime = (seconds: number) => {
  if (!seconds || isNaN(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const Controls: React.FC<ControlsProps> = ({ 
  videoState, 
  settings, 
  videoElement, 
  onUpdateSettings,
  onTogglePlay
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !videoElement) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const newTime = percentage * videoState.duration;
    videoElement.currentTime = newTime;
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoElement) return;
    const vol = parseFloat(e.target.value);
    videoElement.volume = vol;
    videoElement.muted = vol === 0;
  };

  const toggleMute = () => {
    if (!videoElement) return;
    videoElement.muted = !videoElement.muted;
  };

  const resetView = () => {
    onUpdateSettings({ ...settings, fov: DEFAULT_FOV });
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 to-transparent transition-opacity duration-300 hover:opacity-100 opacity-0 hover:opacity-100 focus-within:opacity-100">
      
      {/* Progress Bar */}
      <div 
        className="group relative w-full h-2 bg-gray-600/50 rounded-full cursor-pointer mb-4"
        ref={progressBarRef}
        onClick={handleSeek}
      >
        <div 
          className="absolute top-0 left-0 h-full bg-blue-500 rounded-full transition-all duration-100"
          style={{ width: `${(videoState.currentTime / videoState.duration) * 100}%` }}
        />
        <div className="absolute top-0 left-0 h-full w-full hover:bg-white/10 rounded-full" />
      </div>

      <div className="flex items-center justify-between text-white">
        
        {/* Left Controls */}
        <div className="flex items-center space-x-4">
          <button 
            onClick={onTogglePlay} 
            className="p-2 hover:bg-white/20 rounded-full transition"
            title={videoState.isPlaying ? "暂停" : "播放"}
          >
            {videoState.isPlaying ? <Pause size={24} /> : <Play size={24} />}
          </button>

          <div className="flex items-center space-x-2 group">
            <button onClick={toggleMute} className="p-2 hover:bg-white/20 rounded-full" title="静音/取消静音">
              {videoState.isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.05" 
              value={videoState.isMuted ? 0 : videoState.volume}
              onChange={handleVolumeChange}
              className="w-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            />
          </div>

          <span className="text-sm font-mono text-gray-300 select-none">
            {formatTime(videoState.currentTime)} / {formatTime(videoState.duration)}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center space-x-2 relative">
           
           {/* FOV/Zoom Indicator */}
           <div 
            className="flex items-center space-x-1 px-3 py-1 bg-white/10 rounded-lg cursor-pointer hover:bg-white/20"
            onClick={resetView}
            title="重置缩放"
           >
              <Maximize size={14} />
              <span className="text-xs font-mono">{Math.round(settings.fov)}°</span>
           </div>

           {/* Settings Toggle */}
           <button 
             onClick={() => setShowSettings(!showSettings)} 
             className={`p-2 rounded-full transition ${showSettings ? 'bg-blue-600' : 'hover:bg-white/20'}`}
             title="设置"
           >
             <Settings size={20} />
           </button>
        </div>
      </div>

      {/* Settings Menu Popup */}
      {showSettings && (
        <div className="absolute bottom-20 right-4 bg-gray-900/95 backdrop-blur-md p-4 rounded-xl border border-gray-700 w-64 shadow-2xl animate-fade-in-up">
          <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3">投影模式 (Projection)</h3>
          
          <div className="flex bg-gray-800 rounded-lg p-1 mb-4">
            <button 
              onClick={() => onUpdateSettings({ ...settings, projection: ProjectionType.VR180 })}
              className={`flex-1 py-1.5 px-3 rounded-md text-sm font-medium transition ${
                settings.projection === ProjectionType.VR180 ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              180°
            </button>
            <button 
              onClick={() => onUpdateSettings({ ...settings, projection: ProjectionType.VR360 })}
              className={`flex-1 py-1.5 px-3 rounded-md text-sm font-medium transition ${
                settings.projection === ProjectionType.VR360 ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              360°
            </button>
          </div>

          <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3">立体模式 (Stereo Mode)</h3>
          
          <div className="grid grid-cols-3 gap-2">
            <button 
              onClick={() => onUpdateSettings({ ...settings, stereoMode: StereoMode.MONO })}
              className={`flex flex-col items-center justify-center p-2 rounded-lg border transition ${
                settings.stereoMode === StereoMode.MONO 
                ? 'border-blue-500 bg-blue-500/20 text-white' 
                : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-500'
              }`}
              title="平面 2D"
            >
              <Monitor size={18} className="mb-1" />
              <span className="text-[10px]">平面</span>
            </button>
            <button 
              onClick={() => onUpdateSettings({ ...settings, stereoMode: StereoMode.SBS })}
              className={`flex flex-col items-center justify-center p-2 rounded-lg border transition ${
                settings.stereoMode === StereoMode.SBS
                ? 'border-blue-500 bg-blue-500/20 text-white' 
                : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-500'
              }`}
              title="左右分屏 3D"
            >
              <Layers size={18} className="mb-1 rotate-90" />
              <span className="text-[10px]">左右</span>
            </button>
             <button 
              onClick={() => onUpdateSettings({ ...settings, stereoMode: StereoMode.OU })}
              className={`flex flex-col items-center justify-center p-2 rounded-lg border transition ${
                settings.stereoMode === StereoMode.OU
                ? 'border-blue-500 bg-blue-500/20 text-white' 
                : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-500'
              }`}
              title="上下分屏 3D"
            >
              <Layers size={18} className="mb-1" />
              <span className="text-[10px]">上下</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Controls;