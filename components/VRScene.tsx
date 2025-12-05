import React, { useRef, useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { PlayerSettings, ProjectionType, StereoMode } from '../types';
import { SPHERE_RADIUS, SPHERE_WIDTH_SEGMENTS, SPHERE_HEIGHT_SEGMENTS, MIN_FOV, MAX_FOV, ZOOM_SENSITIVITY } from '../constants';

// Augment JSX namespace to include Three.js elements for React Three Fiber
declare global {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      meshBasicMaterial: any;
    }
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      meshBasicMaterial: any;
    }
  }
}

interface VRSceneProps {
  videoElement: HTMLVideoElement | null;
  settings: PlayerSettings;
  onUpdateFov: (newFov: number) => void;
  onTogglePlay: () => void;
  onResetView: () => void;
  resetTrigger: number;
}

const VideoMesh: React.FC<{ 
  videoElement: HTMLVideoElement; 
  settings: PlayerSettings;
}> = ({ videoElement, settings }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const textureRef = useRef<THREE.VideoTexture | null>(null);

  // Initialize or update texture when video element changes
  useEffect(() => {
    if (!videoElement) return;

    const texture = new THREE.VideoTexture(videoElement);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.format = THREE.RGBAFormat;
    // Fix color space for video textures in recent Three.js versions
    texture.colorSpace = THREE.SRGBColorSpace; 
    
    textureRef.current = texture;

    if (meshRef.current) {
      (meshRef.current.material as THREE.MeshBasicMaterial).map = texture;
      (meshRef.current.material as THREE.MeshBasicMaterial).needsUpdate = true;
    }

    return () => {
      texture.dispose();
    };
  }, [videoElement]);

  // Handle Stereo/Mono texture mapping
  useEffect(() => {
    if (!textureRef.current) return;
    
    const texture = textureRef.current;
    
    // Reset transforms
    texture.repeat.set(1, 1);
    texture.offset.set(0, 0);

    if (settings.stereoMode === StereoMode.SBS) {
      // Side-by-Side: Show left eye (left half of video)
      texture.repeat.set(0.5, 1);
      texture.offset.set(0, 0); 
    } else if (settings.stereoMode === StereoMode.OU) {
      // Over-Under: Show top eye (top half of video)
      texture.repeat.set(1, 0.5);
      texture.offset.set(0, 0.5);
    }
  }, [settings.stereoMode]);

  // Geometry construction based on Projection Type (180 vs 360)
  const geometry = useMemo(() => {
    let phiLength = Math.PI * 2;
    let phiStart = 0;
    let thetaLength = Math.PI;
    let thetaStart = 0;

    if (settings.projection === ProjectionType.VR180) {
      // VR180 typically maps to a half sphere.
      phiLength = Math.PI;
      phiStart = 0; // We will rotate the mesh to align it.
    }

    return new THREE.SphereGeometry(
      SPHERE_RADIUS, 
      SPHERE_WIDTH_SEGMENTS, 
      SPHERE_HEIGHT_SEGMENTS,
      phiStart,
      phiLength,
      thetaStart,
      thetaLength
    );
  }, [settings.projection]);

  return (
    <mesh 
      ref={meshRef} 
      geometry={geometry} 
      scale={[-1, 1, 1]} // Invert X to view from inside
      rotation={[0, settings.projection === ProjectionType.VR180 ? -Math.PI : 0, 0]} // Center 180 video
    >
      <meshBasicMaterial side={THREE.BackSide} color="white" />
    </mesh>
  );
};

const CameraController: React.FC<{ 
  fov: number; 
  onUpdateFov: (n: number) => void;
  resetTrigger: number;
}> = ({ fov, onUpdateFov, resetTrigger }) => {
  const { camera, gl } = useThree();
  const controlsRef = useRef<any>(null);

  // Handle Camera Reset
  useEffect(() => {
    if (controlsRef.current && resetTrigger > 0) {
      controlsRef.current.reset();
    }
  }, [resetTrigger]);

  // Update actual camera FOV when prop changes
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, [fov, camera]);

  // Handle Wheel Zoom
  useEffect(() => {
    const canvasEl = gl.domElement;
    
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY * ZOOM_SENSITIVITY;
      let newFov = fov + delta;
      
      if (newFov < MIN_FOV) newFov = MIN_FOV;
      if (newFov > MAX_FOV) newFov = MAX_FOV;

      onUpdateFov(newFov);
    };

    canvasEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      canvasEl.removeEventListener('wheel', handleWheel);
    };
  }, [gl, fov, onUpdateFov]);

  return (
    <OrbitControls 
      ref={controlsRef}
      enableZoom={false} // Disable dolly zoom (moving camera position)
      enablePan={false}
      rotateSpeed={-0.3} // Inverted drag feel is often preferred for "looking around" in VR
      target={[0, 0, -0.1]} // Look slightly forward
    />
  );
};

const VRScene: React.FC<VRSceneProps> = ({ 
  videoElement, 
  settings, 
  onUpdateFov, 
  onTogglePlay, 
  onResetView, 
  resetTrigger 
}) => {
  
  // Logic to distinguish Click (Play/Pause) vs Drag (Look) vs DoubleClick (Reset)
  const clickTimeoutRef = useRef<number | null>(null);
  const lastPointerDownRef = useRef<{x: number, y: number, time: number} | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    lastPointerDownRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!lastPointerDownRef.current) return;
    
    const { x, y, time } = lastPointerDownRef.current;
    const dist = Math.sqrt(Math.pow(e.clientX - x, 2) + Math.pow(e.clientY - y, 2));
    const duration = Date.now() - time;

    // Determine if it was a click (short duration, little movement) or a drag
    if (dist < 5 && duration < 300) {
      handlePotentialClick();
    }
    
    lastPointerDownRef.current = null;
  };

  const handlePotentialClick = () => {
    if (clickTimeoutRef.current) {
      // Double Click Detected
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      onResetView();
    } else {
      // Potential Single Click
      clickTimeoutRef.current = window.setTimeout(() => {
        onTogglePlay();
        clickTimeoutRef.current = null;
      }, 250); // 250ms delay to wait for potential double click
    }
  };

  return (
    <div 
      className="w-full h-full bg-black relative"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <Canvas>
        <CameraController 
          fov={settings.fov} 
          onUpdateFov={onUpdateFov} 
          resetTrigger={resetTrigger} 
        />
        {videoElement && (
          <VideoMesh videoElement={videoElement} settings={settings} />
        )}
      </Canvas>
    </div>
  );
};

export default VRScene;