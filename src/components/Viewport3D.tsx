import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  RotateCcw,
  Maximize2,
  Expand,
  Grid3x3,
  Axis3d,
  RefreshCw,
  Eye,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import {
  AccessoriesConfig,
  Display3DMode,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  ValidationIssue,
  Viewport3DOptions,
} from '../types/engineering';
import { buildProduct3DGroup, disposeObject3DResources } from '../engine/geometry3d';
import { exportGroupToASCIISTL } from '../engine/stlExport';
import { buildViewGeometry2D } from '../engine/geometry2d';
import { ViewCube3D, ViewCubePreset } from './ViewCube3D';

export interface Viewport3DHandle {
  exportSTL: () => string | null;
}

interface Viewport3DProps {
  productId: ProductId;
  params: ProductParams;
  materialGrade: MaterialGradeId;
  surfaceFinish: SurfaceFinishId;
  accessories: AccessoriesConfig;
  onChangeAccessories: (next: Partial<AccessoriesConfig>) => void;
  options: Viewport3DOptions;
  onChangeOptions: (next: Partial<Viewport3DOptions>) => void;
  validationIssues: ValidationIssue[];
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isPreviewOnly?: boolean;
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(
  (
    {
      productId,
      params,
      materialGrade,
      surfaceFinish,
      accessories,
      onChangeAccessories,
      options,
      onChangeOptions,
      validationIssues,
      isFullscreen,
      onToggleFullscreen,
      isPreviewOnly = false,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const perspCamRef = useRef<THREE.PerspectiveCamera | null>(null);
    const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
    const activeCamRef = useRef<THREE.Camera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const productRootRef = useRef<THREE.Group | null>(null);
    const gridRef = useRef<THREE.GridHelper | null>(null);
    const axesRef = useRef<THREE.AxesHelper | null>(null);
    const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
    const animFrameRef = useRef<number | null>(null);
    const camAnimRef = useRef<{
      active: boolean;
      startTime: number;
      duration: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromTarget: THREE.Vector3;
      toTarget: THREE.Vector3;
    } | null>(null);
    const explodedTargetRef = useRef<boolean>(accessories.explodedView);
    explodedTargetRef.current = accessories.explodedView;

    const [webglSupported, setWebglSupported] = useState(true);
    const [cubeDirLabel, setCubeDirLabel] = useState('ISO');
    const [cubeMatrix3d, setCubeMatrix3d] = useState(
      'matrix3d(1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1)'
    );
    const lastMatrixRef = useRef<string>('');

    const hasErrors = validationIssues.some((i) => i.severity === 'error');
    const lastValidParamsRef = useRef<{ productId: ProductId; params: ProductParams }>({
      productId,
      params,
    });
    if (!hasErrors) {
      lastValidParamsRef.current = { productId, params };
    }

    useImperativeHandle(ref, () => ({
      exportSTL: () => {
        if (!productRootRef.current || hasErrors) return null;
        return exportGroupToASCIISTL(productRootRef.current, `Deepika_${productId}`);
      },
    }));

    const fitCameraToProduct = (preset: ViewCubePreset = 'isometric', immediate = false) => {
      const root = productRootRef.current;
      const persp = perspCamRef.current;
      const ortho = orthoCamRef.current;
      const controls = controlsRef.current;
      const container = containerRef.current;
      const activeCam = activeCamRef.current;
      if (!root || !persp || !ortho || !controls || !container || !activeCam) return;

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3(100, 100, 100);
      const center = new THREE.Vector3(0, 50, 0);
      if (!box.isEmpty()) {
        box.getSize(size);
        box.getCenter(center);
      }

      const maxDim = Math.max(size.x, size.y, size.z, 30);
      const dist = maxDim * 1.9;

      // Keep shadow frustum tightly fitted to current model bounds
      if (keyLightRef.current) {
        const sCam = keyLightRef.current.shadow.camera;
        const pad = maxDim * 1.2;
        sCam.left = -pad;
        sCam.right = pad;
        sCam.top = pad;
        sCam.bottom = -pad;
        sCam.near = 10;
        sCam.far = dist * 6;
        sCam.updateProjectionMatrix();
        keyLightRef.current.position.set(center.x + dist * 0.9, center.y + dist * 1.4, center.z + dist * 0.95);
        keyLightRef.current.target.position.copy(center);
        keyLightRef.current.target.updateMatrixWorld();
      }

      const dirVec = new THREE.Vector3(1, 0.72, 1.1).normalize();
      if (preset === 'front') dirVec.set(0, 0, 1);
      else if (preset === 'back') dirVec.set(0, 0, -1);
      else if (preset === 'top') dirVec.set(0, 1, 0.001);
      else if (preset === 'bottom') dirVec.set(0, -1, 0.001);
      else if (preset === 'right') dirVec.set(1, 0, 0);
      else if (preset === 'left') dirVec.set(-1, 0, 0);

      const camPos = center.clone().addScaledVector(dirVec, dist);
      persp.near = Math.max(0.5, dist * 0.005);
      persp.far = dist * 20;
      persp.updateProjectionMatrix();

      const aspect = container.clientWidth / Math.max(1, container.clientHeight);
      const halfH = maxDim * 0.85;
      ortho.left = -halfH * aspect;
      ortho.right = halfH * aspect;
      ortho.top = halfH;
      ortho.bottom = -halfH;
      ortho.zoom = 1;
      ortho.near = -dist * 5;
      ortho.far = dist * 10;
      ortho.updateProjectionMatrix();

      if (immediate) {
        persp.position.copy(camPos);
        ortho.position.copy(camPos);
        controls.target.copy(center);
        controls.update();
        camAnimRef.current = null;
      } else {
        camAnimRef.current = {
          active: true,
          startTime: performance.now(),
          duration: 260,
          fromPos: activeCam.position.clone(),
          toPos: camPos,
          fromTarget: controls.target.clone(),
          toTarget: center,
        };
      }

      const labels: Record<ViewCubePreset, string> = {
        isometric: 'ISO',
        front: 'FRONT',
        back: 'BACK',
        top: 'TOP',
        bottom: 'BTM',
        right: 'RIGHT',
        left: 'LEFT',
      };
      setCubeDirLabel(labels[preset]);
    };

    // Initialize WebGL Scene once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      } catch {
        setWebglSupported(false);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#101722');
      sceneRef.current = scene;

      // Studio PBR Environment Map for realistic steel/stainless/zinc reflections
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      const envTarget = pmrem.fromScene(envScene, 0.04);
      scene.environment = envTarget.texture;
      envScene.dispose();

      const aspect = container.clientWidth / Math.max(1, container.clientHeight);
      const persp = new THREE.PerspectiveCamera(42, aspect, 1, 10000);
      persp.position.set(220, 180, 260);
      perspCamRef.current = persp;

      const ortho = new THREE.OrthographicCamera(-150 * aspect, 150 * aspect, 150, -150, -5000, 5000);
      ortho.position.set(220, 180, 260);
      orthoCamRef.current = ortho;

      activeCamRef.current = options.cameraType === 'orthographic' ? ortho : persp;

      const controls = new OrbitControls(activeCamRef.current, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.autoRotate = options.autoRotate;
      controls.autoRotateSpeed = 1.4;
      controlsRef.current = controls;

      // Studio CAD Lighting + Soft Contact Shadow Ground
      const ambient = new THREE.AmbientLight('#dbeafe', 0.45);
      scene.add(ambient);

      const hemi = new THREE.HemisphereLight('#f8fafc', '#1e293b', 0.6);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#ffffff', 1.45);
      keyLight.position.set(260, 420, 280);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      scene.add(keyLight);
      scene.add(keyLight.target);
      keyLightRef.current = keyLight;

      const rimLight = new THREE.DirectionalLight('#93c5fd', 0.65);
      rimLight.position.set(-280, 160, -240);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#e2e8f0', 0.35);
      fillLight.position.set(0, -180, 180);
      scene.add(fillLight);

      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1200, 1200),
        new THREE.ShadowMaterial({ opacity: 0.28 })
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.15;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);

      // Grid & Axes
      const grid = new THREE.GridHelper(600, 30, '#334155', '#1e293b');
      grid.visible = options.showGrid;
      scene.add(grid);
      gridRef.current = grid;

      const axes = new THREE.AxesHelper(80);
      axes.visible = options.showAxes;
      scene.add(axes);
      axesRef.current = axes;

      const productRoot = new THREE.Group();
      scene.add(productRoot);
      productRootRef.current = productRoot;

      const animate = () => {
        animFrameRef.current = requestAnimationFrame(animate);

        // Smooth camera preset transition
        const anim = camAnimRef.current;
        if (anim && anim.active && activeCamRef.current) {
          const t = Math.min(1, (performance.now() - anim.startTime) / anim.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const pos = new THREE.Vector3().lerpVectors(anim.fromPos, anim.toPos, ease);
          const tgt = new THREE.Vector3().lerpVectors(anim.fromTarget, anim.toTarget, ease);
          persp.position.copy(pos);
          ortho.position.copy(pos);
          controls.target.copy(tgt);
          if (t >= 1) {
            anim.active = false;
          }
        }

        // Smooth exploded assembly interpolation
        const wantExploded = explodedTargetRef.current;
        productRoot.traverse((obj) => {
          if (obj.userData?.isAccessory && obj.userData.assembledPos && obj.userData.explodedPos) {
            const targetPos: THREE.Vector3 = wantExploded
              ? obj.userData.explodedPos
              : obj.userData.assembledPos;
            obj.position.lerp(targetPos, 0.22);
          }
        });

        controls.update();
        if (activeCamRef.current) {
          activeCamRef.current.updateMatrixWorld();
          const e = activeCamRef.current.matrixWorldInverse.elements;
          const mStr = `matrix3d(${e[0].toFixed(4)},${(-e[1]).toFixed(4)},${e[2].toFixed(4)},0,${(-e[4]).toFixed(4)},${e[5].toFixed(4)},${(-e[6]).toFixed(4)},0,${e[8].toFixed(4)},${(-e[9]).toFixed(4)},${e[10].toFixed(4)},0,0,0,0,1)`;
          if (mStr !== lastMatrixRef.current) {
            lastMatrixRef.current = mStr;
            setCubeMatrix3d(mStr);
          }
          renderer.render(scene, activeCamRef.current);
        }
      };
      animate();

      const ro = new ResizeObserver(() => {
        if (!container || !rendererRef.current || !perspCamRef.current || !orthoCamRef.current) return;
        const w = container.clientWidth;
        const h = Math.max(1, container.clientHeight);
        rendererRef.current.setSize(w, h);
        const asp = w / h;
        perspCamRef.current.aspect = asp;
        perspCamRef.current.updateProjectionMatrix();
        const halfH = (orthoCamRef.current.top - orthoCamRef.current.bottom) / 2;
        orthoCamRef.current.left = -halfH * asp;
        orthoCamRef.current.right = halfH * asp;
        orthoCamRef.current.updateProjectionMatrix();
      });
      ro.observe(container);

      return () => {
        ro.disconnect();
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        controls.dispose();
        envTarget.dispose();
        pmrem.dispose();
        shadowPlane.geometry.dispose();
        (shadowPlane.material as THREE.Material).dispose();
        if (productRootRef.current) disposeObject3DResources(productRootRef.current);
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Sync camera type, grid, axes, autoRotate
    useEffect(() => {
      if (gridRef.current) gridRef.current.visible = options.showGrid;
      if (axesRef.current) axesRef.current.visible = options.showAxes;
      if (controlsRef.current) {
        controlsRef.current.autoRotate = options.autoRotate;
        const targetCam =
          options.cameraType === 'orthographic' ? orthoCamRef.current : perspCamRef.current;
        if (targetCam && activeCamRef.current !== targetCam) {
          if (activeCamRef.current) {
            targetCam.position.copy(activeCamRef.current.position);
            targetCam.quaternion.copy(activeCamRef.current.quaternion);
          }
          activeCamRef.current = targetCam;
          controlsRef.current.object = targetCam;
          controlsRef.current.update();
        }
      }
    }, [options.cameraType, options.showGrid, options.showAxes, options.autoRotate]);

    // Regenerate 3D parametric geometry when product, parameters, material, finish, or display changes
    const prevProductIdRef = useRef<ProductId | null>(null);
    useEffect(() => {
      const root = productRootRef.current;
      if (!root || !webglSupported) return;

      // Clear and dispose old GPU buffers
      while (root.children.length > 0) {
        const child = root.children[0];
        root.remove(child);
        disposeObject3DResources(child);
      }

      const activeSet = lastValidParamsRef.current;
      const generated = buildProduct3DGroup({
        productId: activeSet.productId,
        params: activeSet.params,
        materialGrade,
        surfaceFinish,
        accessories,
        displayMode: options.displayMode,
        detailedThreads: options.detailedThreads,
        showReferencePipe: options.showReferencePipe,
      });
      root.add(generated);

      if (prevProductIdRef.current !== activeSet.productId) {
        prevProductIdRef.current = activeSet.productId;
        fitCameraToProduct('isometric', true);
      }
    }, [
      productId,
      params,
      materialGrade,
      surfaceFinish,
      accessories,
      options.displayMode,
      options.detailedThreads,
      options.showReferencePipe,
      hasErrors,
      webglSupported,
    ]);

    // Fallback if WebGL is unavailable
    if (!webglSupported) {
      const isoGeom = buildViewGeometry2D(productId, params, 'isometric');
      const { minX, minY, maxX, maxY } = isoGeom.bounds;
      const w = Math.max(40, maxX - minX);
      const h = Math.max(40, maxY - minY);
      return (
        <div className="flex flex-col w-full h-full bg-[#101722] text-slate-200 rounded-lg border border-[#263344] p-4 items-center justify-center">
          <div className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-medium mb-3">
            WebGL Unavailable — Isometric Preview Fallback (Static Vector, Not Interactive 3D)
          </div>
          <svg
            viewBox={`${minX - 20} ${-maxY - 20} ${w + 40} ${h + 40}`}
            className="w-full max-w-md h-64"
          >
            {isoGeom.outlines.map((l, i) => (
              <line
                key={i}
                x1={l.x1}
                y1={-l.y1}
                x2={l.x2}
                y2={-l.y2}
                stroke="#60a5fa"
                strokeWidth={Math.max(w, h) * 0.01}
              />
            ))}
          </svg>
        </div>
      );
    }

    return (
      <div className="relative flex flex-col w-full h-full overflow-hidden rounded-lg border border-[#263344] bg-[#101722] text-slate-200">
        {/* 3D Viewport Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-[#263344] bg-[#131c28] text-xs">
          {/* Camera Presets & Projection */}
          <div className="flex items-center gap-1 flex-wrap">
            {(['isometric', 'front', 'top', 'right'] as ViewCubePreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => fitCameraToProduct(preset)}
                className="px-2 py-1 rounded capitalize hover:bg-slate-800 text-slate-300 font-medium cursor-pointer"
              >
                {preset === 'isometric' ? 'Iso' : preset}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={() =>
                onChangeOptions({
                  cameraType:
                    options.cameraType === 'perspective' ? 'orthographic' : 'perspective',
                })
              }
              className="px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-sky-300 font-mono text-[11px] cursor-pointer"
              title="Toggle Perspective / Orthographic Camera"
            >
              {options.cameraType === 'perspective' ? 'PERSP' : 'ORTHO'}
            </button>
          </div>

          {/* Display Modes, Assembly & Viewport Helpers */}
          <div className="flex items-center gap-1 flex-wrap">
            <select
              aria-label="3D Display Mode"
              value={options.displayMode}
              onChange={(e) => onChangeOptions({ displayMode: e.target.value as Display3DMode })}
              className="bg-[#0f1722] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 cursor-pointer"
            >
              <option value="shaded">Shaded</option>
              <option value="shaded-edges">Shaded + Edges</option>
              <option value="wireframe">Wireframe</option>
              <option value="transparent">Transparent</option>
              <option value="xray">X-Ray CAD</option>
            </select>

            <button
              type="button"
              onClick={() => onChangeOptions({ detailedThreads: !options.detailedThreads })}
              title="Toggle Simplified / Detailed Decorative Thread Coils"
              className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                options.detailedThreads
                  ? 'bg-teal-600/20 border-teal-500/40 text-teal-300'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {options.detailedThreads ? 'Detailed Thread' : 'Simple Thread'}
            </button>

            {(productId === 'round-u-bolt' || productId === 'pipe-clamp') && (
              <button
                type="button"
                onClick={() => onChangeOptions({ showReferencePipe: !options.showReferencePipe })}
                title="Toggle Reference Pipe Fitment Silhouette"
                className={`px-2 py-1 rounded text-[11px] cursor-pointer border ${
                  options.showReferencePipe
                    ? 'bg-sky-600/20 border-sky-500/40 text-sky-300'
                    : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Ref Pipe
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeAccessories({ showAssembly: !accessories.showAssembly })}
              title="Show / Hide Nut & Washer Assembly"
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer border ${
                accessories.showAssembly
                  ? 'bg-sky-600/20 border-sky-500/40 text-sky-300'
                  : 'border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span className="hidden sm:inline">Assembly</span>
            </button>

            {accessories.showAssembly && (
              <button
                type="button"
                onClick={() => onChangeAccessories({ explodedView: !accessories.explodedView })}
                title="Toggle Exploded / Assembled Accessories"
                className={`px-2 py-1 rounded text-[11px] cursor-pointer border ${
                  accessories.explodedView
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {accessories.explodedView ? 'Exploded' : 'Assembled'}
              </button>
            )}

            <button
              type="button"
              title="Fit Model"
              onClick={() => fitCameraToProduct('isometric')}
              className="p-1.5 rounded hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Auto Rotate"
              onClick={() => onChangeOptions({ autoRotate: !options.autoRotate })}
              className={`p-1.5 rounded cursor-pointer ${
                options.autoRotate ? 'bg-teal-600/20 text-teal-300' : 'hover:bg-slate-800 text-slate-400'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Toggle Ground Grid"
              onClick={() => onChangeOptions({ showGrid: !options.showGrid })}
              className={`p-1.5 rounded cursor-pointer ${
                options.showGrid ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Toggle XYZ Axes"
              onClick={() => onChangeOptions({ showAxes: !options.showAxes })}
              className={`p-1.5 rounded cursor-pointer ${
                options.showAxes ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Axis3d className="w-3.5 h-3.5" />
            </button>
            {onToggleFullscreen && (
              <button
                type="button"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                onClick={onToggleFullscreen}
                className="p-1.5 rounded hover:bg-slate-800 cursor-pointer"
              >
                {isFullscreen ? (
                  <Maximize2 className="w-3.5 h-3.5" />
                ) : (
                  <Expand className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* WebGL Canvas Container */}
        <div ref={containerRef} className="relative flex-1 w-full h-full min-h-[240px]">
          {/* Functional 3D Orientation ViewCube */}
          <div className="absolute top-3 right-3 z-10">
            <ViewCube3D
              matrix3d={cubeMatrix3d}
              activeLabel={cubeDirLabel}
              onSelectPreset={(preset) => fitCameraToProduct(preset)}
            />
          </div>

          {/* Disclaimers */}
          <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700 text-[10px] text-slate-300 flex items-center gap-1">
              <Eye className="w-3 h-3 text-sky-400" />
              Orbit: Drag | Pan: Right-Drag | Zoom: Scroll
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-600/40 text-[10px] text-amber-200">
              Visual Thread & Material Appearance — Not for Machining CAD
            </span>
            {isPreviewOnly && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] text-amber-200 font-semibold">
                PREVIEW-ONLY TEMPLATE
              </span>
            )}
          </div>

          {hasErrors && (
            <div className="absolute inset-x-4 top-3 z-20 rounded-md border border-red-500/50 bg-red-950/90 text-red-100 px-3 py-2 text-xs shadow-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                Invalid dimensions entered — displaying last valid 3D geometry until errors are resolved.
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
);
