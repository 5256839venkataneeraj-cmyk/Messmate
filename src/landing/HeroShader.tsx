import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroShaderProps {
  progress?: number;
}

export const HeroShader: React.FC<HeroShaderProps> = ({ progress = 0 }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const uniformRef = useRef<{ uTime: { value: number }; uProgress: { value: number } }>({
    uTime: { value: 0 },
    uProgress: { value: progress },
  });

  useEffect(() => {
    uniformRef.current.uProgress.value = progress;
  }, [progress]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Low-end / mobile fallback: use 2D canvas if WebGL isn't supported or reduced motion
    const hasWebGL = (() => {
      try {
        const c = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
      } catch {
        return false;
      }
    })();

    if (prefersReducedMotion || !hasWebGL) {
      // 2D Canvas Fallback
      const canvas = document.createElement('canvas');
      canvas.className = 'w-full h-full block';
      container.appendChild(canvas);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const render2D = () => {
          canvas.width = container.clientWidth;
          canvas.height = container.clientHeight;
          const p = uniformRef.current.uProgress.value;
          const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
          if (p < 0.25) {
            grad.addColorStop(0, '#0A0D14');
            grad.addColorStop(0.6, '#181216');
            grad.addColorStop(1, '#FF8E72');
          } else if (p < 0.5) {
            grad.addColorStop(0, '#0D111A');
            grad.addColorStop(0.7, '#111E2E');
            grad.addColorStop(1, '#569AFF');
          } else if (p < 0.75) {
            grad.addColorStop(0, '#070C18');
            grad.addColorStop(0.6, '#0B1C28');
            grad.addColorStop(1, '#1AD1B5');
          } else {
            grad.addColorStop(0, '#05070B');
            grad.addColorStop(0.7, '#120D1A');
            grad.addColorStop(1, '#9D65FF');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        };
        render2D();
        const handleResize2D = () => render2D();
        window.addEventListener('resize', handleResize2D);
        return () => {
          window.removeEventListener('resize', handleResize2D);
          if (container && canvas.parentNode === container) {
            container.removeChild(canvas);
          }
        };
      }
      return;
    }

    // High Tier WebGL Fragment Shader Background
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);
    } catch {
      return;
    }

    // Vertex Shader
    const vertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `;

    // Fragment Shader: procedural sky, sun glow & fluid tide surface
    const fragmentShader = `
      uniform float uTime;
      uniform float uProgress;
      uniform vec2 uResolution;
      varying vec2 vUv;

      // Simplex-style pseudo noise
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime * 0.4;
        float prog = clamp(uProgress, 0.0, 1.0);

        // Wave deformation for tide
        float wave = sin(uv.x * 6.0 + t + prog * 3.14) * 0.04 +
                     cos(uv.x * 12.0 - t * 0.8) * 0.02;
        float waterHeight = mix(0.15, 0.85, prog) + wave;

        // Color palettes
        // Dawn: Deep slate to rose & saffron
        vec3 dawnSky = mix(vec3(0.04, 0.05, 0.08), vec3(0.12, 0.08, 0.12), uv.y);
        vec3 dawnHorizon = vec3(1.0, 0.55, 0.45);
        vec3 dawn = mix(dawnSky, dawnHorizon, pow(1.0 - uv.y, 2.5));

        // Noon: Deep navy to vivid solar azure
        vec3 noonSky = mix(vec3(0.05, 0.07, 0.11), vec3(0.1, 0.22, 0.38), uv.y);
        vec3 noon = mix(noonSky, vec3(1.0, 0.7, 0.1), pow(1.0 - uv.y, 4.0) * 0.7);

        // Dusk / Ocean: Bioluminescent teal water
        vec3 duskWater = mix(vec3(0.02, 0.04, 0.09), vec3(0.1, 0.82, 0.71), (uv.y - (1.0 - waterHeight)) * 2.0);
        
        // Night: Starlight ink and deep purple
        float n = noise(uv * 40.0 + t * 0.05);
        float star = step(0.985, n) * (0.5 + 0.5 * sin(uTime * 3.0 + uv.x * 20.0));
        vec3 night = mix(vec3(0.02, 0.03, 0.05), vec3(0.09, 0.05, 0.16), uv.y) + vec3(star * 0.7, star * 0.8, star * 1.0);

        // Blend based on master scroll progress
        vec3 color;
        if (prog < 0.33) {
          color = mix(dawn, noon, prog / 0.33);
        } else if (prog < 0.66) {
          color = mix(noon, duskWater, (prog - 0.33) / 0.33);
        } else {
          color = mix(duskWater, night, (prog - 0.66) / 0.34);
        }

        // Add soft film grain
        float grain = (hash(uv * 1000.0 + fract(uTime)) - 0.5) * 0.04;
        color += vec3(grain);

        // Soft vignette
        float vig = uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
        vig = clamp(pow(16.0 * vig, 0.25), 0.0, 1.0);
        color *= vig;

        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: uniformRef.current.uTime,
        uProgress: uniformRef.current.uProgress,
        uResolution: { value: new THREE.Vector2(container.clientWidth, container.clientHeight) },
      },
      depthWrite: false,
      depthTest: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(quad);

    let animationFrameId: number;
    let isVisible = true;

    // IntersectionObserver to pause rendering when not in view
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    observer.observe(container);

    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      const elapsed = clock.getElapsedTime();
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uProgress.value = uniformRef.current.uProgress.value;
      if (renderer) {
        renderer.render(scene, camera);
      }
    };
    animate();

    const handleResize = () => {
      if (!container || !renderer) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      material.uniforms.uResolution.value.set(width, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      if (renderer && container && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
        renderer.dispose();
      }
      material.dispose();
      quad.geometry.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    />
  );
};
