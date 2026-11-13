import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface SkyWaterShaderProps {
  progress: number; // 0.0 to 1.0 master scroll progress
}

export const SkyWaterShader: React.FC<SkyWaterShaderProps> = ({ progress }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [useFallback, setUseFallback] = useState(false);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    // Check for reduced motion or low tier
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isLowTier =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) ||
      ((navigator as any).deviceMemory && (navigator as any).deviceMemory < 4);

    if (prefersReducedMotion || isLowTier) {
      setUseFallback(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.OrthographicCamera | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let animId: number = 0;
    let lastTime = performance.now();
    let lowFpsFrames = 0;
    let isTabVisible = !document.hidden;

    try {
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      renderer = new THREE.WebGLRenderer({ alpha: false, antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      container.appendChild(renderer.domElement);

      const vertexShader = `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `;

      const fragmentShader = `
        uniform float u_time;
        uniform float u_progress;
        uniform vec2 u_resolution;
        varying vec2 vUv;

        // Simplex 2D noise helper
        vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
        float snoise(vec2 v){
          const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                   -0.577350269189626, 0.024390243902439);
          vec2 i  = floor(v + dot(v, C.yy) );
          vec2 x0 = v -   i + dot(i, C.xx);
          vec2 i1;
          i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
          vec4 x12 = x0.xyxy + C.xxzz;
          x12.xy -= i1;
          i = mod(i, 289.0);
          vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
          + i.x + vec3(0.0, i1.x, 1.0 ));
          vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
            dot(x12.zw,x12.zw)), 0.0);
          m = m*m ;
          m = m*m ;
          vec3 x = 2.0 * fract(p * C.www) - 1.0;
          vec3 h = abs(x) - 0.5;
          vec3 ox = floor(x + 0.5);
          vec3 a0 = x - ox;
          m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
          vec3 g;
          g.x  = a0.x  * x0.x  + h.x  * x0.y;
          g.yz = a0.yz * x12.xz + h.yz * x12.yw;
          return 130.0 * dot(m, g);
        }

        void main() {
          vec2 st = gl_FragCoord.xy / u_resolution.xy;
          float p = clamp(u_progress, 0.0, 1.0);
          float t = u_time * 0.15;

          // Multi-octave wave & sky noise
          float n1 = snoise(st * 2.2 + vec2(t * 0.4, t * 0.2));
          float n2 = snoise(st * 4.5 - vec2(t * 0.3, t * 0.5));
          float noise = (n1 * 0.65 + n2 * 0.35) * 0.12;

          // Color Palettes
          // Dawn (0.0): Deep obsidian to navy with warm horizon gold
          vec3 dawnBot = vec3(0.027, 0.031, 0.043);
          vec3 dawnTop = vec3(0.086, 0.102, 0.161);
          vec3 dawnAura = vec3(1.0, 0.69, 0.125) * max(0.0, 1.0 - length(st - vec2(0.5, 0.15)) * 1.8);
          vec3 colDawn = mix(dawnBot, dawnTop, st.y + noise) + dawnAura * 0.35;

          // Noon (0.25): High bright cyan atmosphere
          vec3 noonBot = vec3(0.035, 0.102, 0.165);
          vec3 noonTop = vec3(0.059, 0.184, 0.306);
          vec3 colNoon = mix(noonBot, noonTop, st.y + noise);

          // Dusk / Ocean Tide (0.50): Deep oceanic trench & fluid ripples
          vec3 oceanDeep = vec3(0.015, 0.051, 0.078);
          vec3 oceanTide = vec3(0.055, 0.455, 0.565);
          float waterSurface = smoothstep(0.48, 0.52, st.y + noise * 1.5);
          vec3 colOcean = mix(oceanTide, oceanDeep, waterSurface);

          // Exam Ember (0.75): Charcoal and smoldering ember coral
          vec3 emberCharcoal = vec3(0.078, 0.027, 0.020);
          vec3 emberCoral = vec3(1.0, 0.302, 0.212);
          vec3 colEmber = mix(emberCharcoal, vec3(0.165, 0.055, 0.031), st.y) + emberCoral * max(0.0, n1) * 0.18;

          // Night Constellations (1.0): Infinite cosmic black & nebula
          vec3 nightVoid = vec3(0.012, 0.019, 0.031);
          vec3 nightNebula = vec3(0.039, 0.059, 0.118);
          vec3 colNight = mix(nightVoid, nightNebula, st.y + noise * 0.5);

          // Smooth blending across chapters
          vec3 finalColor = colDawn;
          if (p < 0.25) {
            float f = p / 0.25;
            finalColor = mix(colDawn, colNoon, f);
          } else if (p < 0.5) {
            float f = (p - 0.25) / 0.25;
            finalColor = mix(colNoon, colOcean, f);
          } else if (p < 0.75) {
            float f = (p - 0.5) / 0.25;
            finalColor = mix(colOcean, colEmber, f);
          } else {
            float f = (p - 0.75) / 0.25;
            finalColor = mix(colEmber, colNight, f);
          }

          // Subtle vignette
          float vignette = 1.0 - smoothstep(0.5, 1.4, length((st - 0.5) * 1.2));
          finalColor *= vignette;

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `;

      material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          u_time: { value: 0 },
          u_progress: { value: progressRef.current },
          u_resolution: { value: new THREE.Vector2(container.clientWidth, container.clientHeight) },
        },
        depthWrite: false,
      });

      const geometry = new THREE.PlaneGeometry(2, 2);
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      const handleResize = () => {
        if (!container || !renderer || !material) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        renderer.setSize(w, h);
        material.uniforms.u_resolution.value.set(w, h);
      };
      window.addEventListener('resize', handleResize);

      const handleVisibilityChange = () => {
        isTabVisible = !document.hidden;
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      // Render loop
      const render = (now: number) => {
        if (!isTabVisible) {
          animId = requestAnimationFrame(render);
          return;
        }

        const delta = now - lastTime;
        lastTime = now;

        // Auto-downgrade if FPS < 45 for 2 seconds (120 consecutive frames)
        if (delta > 22.2) {
          lowFpsFrames++;
          if (lowFpsFrames > 90) {
            setUseFallback(true);
            return;
          }
        } else {
          lowFpsFrames = Math.max(0, lowFpsFrames - 1);
        }

        if (material && renderer && scene && camera) {
          material.uniforms.u_time.value = now * 0.001;
          material.uniforms.u_progress.value = progressRef.current;
          renderer.render(scene, camera);
        }

        animId = requestAnimationFrame(render);
      };

      animId = requestAnimationFrame(render);

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (renderer && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
          renderer.dispose();
        }
        geometry.dispose();
        material?.dispose();
      };
    } catch {
      setUseFallback(true);
    }
  }, []);

  // Update uniform directly when progress prop changes
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Fallback 2D Canvas Gradient
  if (useFallback) {
    const p = Math.max(0, Math.min(1, progress));
    // Calculate color stops based on scroll progress
    const bgStyle =
      p < 0.25
        ? 'radial-gradient(circle at 50% 90%, #1D263B 0%, #07080B 100%)'
        : p < 0.5
        ? 'radial-gradient(circle at 50% 20%, #0B2545 0%, #091A2A 100%)'
        : p < 0.75
        ? 'radial-gradient(circle at 50% 60%, #0C2B3E 0%, #040D14 100%)'
        : p < 0.88
        ? 'radial-gradient(circle at 50% 80%, #35150E 0%, #140705 100%)'
        : 'radial-gradient(circle at 50% 50%, #0B0F19 0%, #030508 100%)';

    return (
      <div
        className="fixed inset-0 pointer-events-none z-0 transition-all duration-700 ease-out"
        style={{ background: bgStyle }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    />
  );
};
