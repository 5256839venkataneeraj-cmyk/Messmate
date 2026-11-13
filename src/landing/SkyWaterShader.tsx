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
    // Check for reduced motion, low tier, or headless environment
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isLowTier =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) ||
      ((navigator as any).deviceMemory && (navigator as any).deviceMemory < 4) ||
      /HeadlessChrome|Automated/i.test(navigator.userAgent);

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
    let isTabVisible = !document.hidden;

    try {
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      renderer = new THREE.WebGLRenderer({ alpha: false, antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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

        void main() {
          vec2 st = gl_FragCoord.xy / u_resolution.xy;
          float p = clamp(u_progress, 0.0, 1.0);
          float t = u_time * 0.12;

          // Simple sinusoidal wave noise
          float wave = sin(st.x * 6.0 + t) * cos(st.y * 6.0 - t * 0.5) * 0.08;

          // Dawn (0.0)
          vec3 dawnBot = vec3(0.027, 0.031, 0.043);
          vec3 dawnTop = vec3(0.086, 0.102, 0.161);
          vec3 colDawn = mix(dawnBot, dawnTop, st.y + wave);

          // Noon (0.25)
          vec3 noonBot = vec3(0.035, 0.102, 0.165);
          vec3 noonTop = vec3(0.059, 0.184, 0.306);
          vec3 colNoon = mix(noonBot, noonTop, st.y + wave);

          // Dusk / Ocean Tide (0.50)
          vec3 oceanDeep = vec3(0.015, 0.051, 0.078);
          vec3 oceanTide = vec3(0.055, 0.455, 0.565);
          vec3 colOcean = mix(oceanTide, oceanDeep, smoothstep(0.4, 0.6, st.y + wave));

          // Exam Ember (0.75)
          vec3 emberCharcoal = vec3(0.078, 0.027, 0.020);
          vec3 emberCoral = vec3(0.18, 0.05, 0.03);
          vec3 colEmber = mix(emberCharcoal, emberCoral, st.y);

          // Night (1.0)
          vec3 nightVoid = vec3(0.012, 0.019, 0.031);
          vec3 nightNebula = vec3(0.039, 0.059, 0.118);
          vec3 colNight = mix(nightVoid, nightNebula, st.y);

          vec3 finalColor = colDawn;
          if (p < 0.25) {
            finalColor = mix(colDawn, colNoon, p / 0.25);
          } else if (p < 0.5) {
            finalColor = mix(colNoon, colOcean, (p - 0.25) / 0.25);
          } else if (p < 0.75) {
            finalColor = mix(colOcean, colEmber, (p - 0.5) / 0.25);
          } else {
            finalColor = mix(colEmber, colNight, (p - 0.75) / 0.25);
          }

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
        renderer.setSize(container.clientWidth, container.clientHeight);
        material.uniforms.u_resolution.value.set(container.clientWidth, container.clientHeight);
      };
      window.addEventListener('resize', handleResize);

      const handleVisibilityChange = () => {
        isTabVisible = !document.hidden;
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      const render = (now: number) => {
        if (isTabVisible && material && renderer && scene && camera) {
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

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Fallback 2D Gradient
  if (useFallback) {
    const p = Math.max(0, Math.min(1, progress));
    const bgStyle =
      p < 0.25
        ? 'radial-gradient(circle at 50% 90%, #161A29 0%, #07080B 100%)'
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
