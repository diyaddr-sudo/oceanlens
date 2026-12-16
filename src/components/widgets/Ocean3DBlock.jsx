import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function Ocean3DBlock() {
  const containerRef = useRef(null);
  const [activeTab, setActiveTab] = useState('3d'); // '3d', 'cross', 'anim'
  const isRotatingRef = useRef(false);
  const animFrameIdRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth || 460;
    const height = 360;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc); // Matches clean light background

    // Perspective Camera angled to match isometric 3D block in screenshot
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
    camera.position.set(5.5, 5.0, 7.0);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight.position.set(10, 15, 10);
    scene.add(directionalLight);

    const blueBacklight = new THREE.DirectionalLight(0x0284c7, 0.5);
    blueBacklight.position.set(-10, -5, -10);
    scene.add(blueBacklight);

    // Create Ocean Volume Hierarchy
    const oceanGroup = new THREE.Group();
    scene.add(oceanGroup);

    // Create custom multi-layered canvas texture for the vertical cutaways
    const createCutawayTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      // Thermal gradient from top (warm red/orange) down to bottom (deep navy blue)
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0.0, '#dc2626'); // 30°C Red
      grad.addColorStop(0.12, '#ea580c'); // 28°C Orange
      grad.addColorStop(0.25, '#f59e0b'); // 24°C Yellow
      grad.addColorStop(0.40, '#10b981'); // 20°C Green
      grad.addColorStop(0.55, '#06b6d4'); // 16°C Cyan
      grad.addColorStop(0.72, '#0284c7'); // 12°C Blue
      grad.addColorStop(1.0, '#1e3a8a'); // 5°C Deep Navy

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle horizontal isopycnal stratification lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      for (let y = 64; y < 512; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        // Slightly wavy line to simulate thermocline wave
        for (let x = 0; x < 512; x += 30) {
          ctx.lineTo(x, y + Math.sin(x * 0.05) * 3);
        }
        ctx.stroke();
      }

      const texture = new THREE.CanvasTexture(canvas);
      return texture;
    };

    // Create Top Ocean Surface Texture (showing warm surface pool with ripples)
    const createSurfaceTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 320);
      grad.addColorStop(0.0, '#ef4444');
      grad.addColorStop(0.4, '#ea580c');
      grad.addColorStop(0.8, '#f59e0b');
      grad.addColorStop(1.0, '#10b981');

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Add gentle wave contours
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.5;
      for (let r = 50; r < 360; r += 40) {
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      return new THREE.CanvasTexture(canvas);
    };

    const sideTexture = createCutawayTexture();
    const surfaceTexture = createSurfaceTexture();

    // Box Geometry: width 3.6, height 3.2 (representing 1000m depth), depth 3.6
    const boxGeo = new THREE.BoxGeometry(3.6, 3.2, 3.6, 16, 16, 16);

    // Multi-materials for box sides matching the 3D block
    const materials = [
      new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.3, metalness: 0.1 }), // +X
      new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.3, metalness: 0.1 }), // -X
      new THREE.MeshStandardMaterial({ map: surfaceTexture, roughness: 0.2, metalness: 0.1 }), // +Y (surface)
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }), // -Y (seafloor base)
      new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.3, metalness: 0.1 }), // +Z
      new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.3, metalness: 0.1 }), // -Z
    ];

    const oceanMesh = new THREE.Mesh(boxGeo, materials);
    oceanGroup.add(oceanMesh);

    // Base seafloor bathymetry plate (underneath the 1000m layer)
    const baseGeo = new THREE.PlaneGeometry(5.2, 5.2, 20, 20);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.9,
      wireframe: false,
      side: THREE.DoubleSide,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.rotation.x = -Math.PI / 2;
    baseMesh.position.y = -1.65;
    oceanGroup.add(baseMesh);

    // Subtle bathymetric grid lines on base
    const gridHelper = new THREE.GridHelper(5.2, 10, 0x0284c7, 0xcbd5e1);
    gridHelper.position.y = -1.64;
    oceanGroup.add(gridHelper);

    // Rotate oceanGroup slightly for exact isometric perspective
    oceanGroup.rotation.y = 0.55;

    // Mouse drag interaction
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };

    const onMouseDown = (e) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;

      oceanGroup.rotation.y += deltaX * 0.008;
      oceanGroup.rotation.x = Math.max(Math.min(oceanGroup.rotation.x + deltaY * 0.005, 0.4), -0.3);

      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // Animation Loop
    let clock = new THREE.Clock();

    const animate = () => {
      animFrameIdRef.current = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Continuous gentle orbit if animation tab is active
      if (activeTab === 'anim') {
        oceanGroup.rotation.y += 0.008;
      }

      // Cross-section slice mode effect
      if (activeTab === 'cross') {
        oceanMesh.scale.x = 0.5 + Math.sin(elapsedTime * 1.5) * 0.3;
      } else {
        oceanMesh.scale.x = 1.0;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.dispose();
    };
  }, [activeTab]);

  return (
    <div className="relative flex flex-col bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm">
      {/* Title */}
      <div className="mb-2">
        <h3 className="text-base font-bold text-slate-900 tracking-tight">
          3D Temperature Visualization
        </h3>
        <p className="text-xs text-slate-500">
          Estimated subsurface temperature (0 – 1000 m)
        </p>
      </div>

      {/* 3D Canvas with Depth and Temp Annotations */}
      <div className="relative flex items-center justify-center my-2">
        {/* Depth Indicators on Left matching screenshot */}
        <div className="absolute left-2 top-8 bottom-12 flex flex-col justify-between items-end text-[11px] font-mono font-medium text-slate-500 select-none z-10">
          <div className="flex items-center gap-1.5">
            <span>0</span>
            <span className="w-1.5 h-px bg-slate-400"></span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>250</span>
            <span className="w-1.5 h-px bg-slate-400"></span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>500</span>
            <span className="w-1.5 h-px bg-slate-400"></span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>750</span>
            <span className="w-1.5 h-px bg-slate-400"></span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>1000</span>
            <span className="w-1.5 h-px bg-slate-400"></span>
          </div>
          <div className="text-[10px] text-slate-400 font-sans tracking-wide -mr-1">
            Depth (m)
          </div>
        </div>

        {/* Three.js Container */}
        <div 
          ref={containerRef} 
          className="w-full h-[340px] cursor-grab active:cursor-grabbing flex items-center justify-center"
        />

        {/* Temperature Colorbar Scale on Right matching screenshot */}
        <div className="absolute right-4 top-8 bottom-14 flex items-center gap-2 select-none z-10">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-medium text-slate-500 mb-1">Temperature (°C)</span>
            <div className="flex items-center gap-2">
              <div 
                className="w-3.5 h-44 rounded-sm shadow-xs border border-slate-300"
                style={{
                  background: 'linear-gradient(to top, #1e3a8a 0%, #0284c7 20%, #06b6d4 35%, #10b981 50%, #f59e0b 65%, #ea580c 80%, #dc2626 100%)'
                }}
              />
              <div className="flex flex-col justify-between h-44 text-[10px] font-mono text-slate-500 py-0.5">
                <span>30</span>
                <span>25</span>
                <span>20</span>
                <span>15</span>
                <span>10</span>
                <span>5</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom View Switchers: [3D View] [Cross-section] [Animation] */}
      <div className="flex items-center justify-center gap-2 mt-2 select-none">
        <span className="text-xs text-slate-500 font-medium mr-1">View:</span>
        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab('3d')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === '3d'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3D View
          </button>
          <button
            onClick={() => setActiveTab('cross')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'cross'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cross-section
          </button>
          <button
            onClick={() => setActiveTab('anim')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'anim'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Animation
          </button>
        </div>
      </div>
    </div>
  );
}
