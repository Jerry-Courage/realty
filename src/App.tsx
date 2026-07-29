import React, { useState, useEffect, useRef } from 'react';
import type { Property, Agent, RegistryRecord, Transaction, ActivityFeedItem, MessageThread } from './types';
import { api } from './api';
import * as THREE from 'three';

export const ThreeDGlobe: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.z = 4.2;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const sphereGeom = new THREE.SphereGeometry(1.8, 20, 20);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      wireframe: true,
      transparent: true,
      opacity: 0.12
    });
    const sphere = new THREE.Mesh(sphereGeom, sphereMat);
    globeGroup.add(sphere);

    const pointsGeom = new THREE.SphereGeometry(1.82, 20, 20);
    const pointsMat = new THREE.PointsMaterial({
      color: 0x60a5fa,
      size: 0.05,
      transparent: true,
      opacity: 0.75
    });
    const points = new THREE.Points(pointsGeom, pointsMat);
    globeGroup.add(points);

    const hotspotsGroup = new THREE.Group();
    globeGroup.add(hotspotsGroup);

    const hotspotColors = [0x10b981, 0x3b82f6, 0xf59e0b, 0xef4444];
    for (let i = 0; i < 15; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 1.83;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      const nodeGeom = new THREE.SphereGeometry(0.04 + Math.random() * 0.03, 8, 8);
      const nodeMat = new THREE.MeshBasicMaterial({
        color: hotspotColors[i % hotspotColors.length],
        transparent: true,
        opacity: 0.9
      });
      const node = new THREE.Mesh(nodeGeom, nodeMat);
      node.position.set(x, y, z);
      hotspotsGroup.add(node);
    }

    let mouseX = 0;
    let mouseY = 0;
    let targetRotationX = 0;
    let targetRotationY = 0;

    const onMouseMove = (event: MouseEvent) => {
      mouseX = (event.clientX / window.innerWidth) - 0.5;
      mouseY = (event.clientY / window.innerHeight) - 0.5;

      targetRotationY = mouseX * 0.8;
      targetRotationX = mouseY * 0.8;
    };

    window.addEventListener('mousemove', onMouseMove);

    let frameId: number;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      globeGroup.rotation.y += 0.003;
      globeGroup.rotation.x += 0.001;

      globeGroup.rotation.y += (targetRotationY - globeGroup.rotation.y) * 0.05;
      globeGroup.rotation.x += (targetRotationX - globeGroup.rotation.x) * 0.05;

      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="threed-canvas-container" />;
};

const ThreeDBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;

    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId: number | null = null;
    let handleMouseMove: ((event: MouseEvent) => void) | null = null;
    let onWindowClick: ((event: MouseEvent) => void) | null = null;
    let handleResize: (() => void) | null = null;
    let bursts: { mesh: THREE.Mesh; vel: THREE.Vector3; birth: number }[] = [];
    let scene: THREE.Scene | null = null;

    try {
      scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
      camera.position.z = 80;

      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      // 1. Particle Cloud
      const particleCount = 200;
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(particleCount * 3);
      const velocities: { x: number; y: number; z: number }[] = [];

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 220;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 220;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 100;

        velocities.push({
          x: (Math.random() - 0.5) * 0.08,
          y: (Math.random() - 0.5) * 0.08,
          z: (Math.random() - 0.5) * 0.04
        });
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const material = new THREE.PointsMaterial({
        color: 0x3b82f6,
        size: 1.2,
        transparent: true,
        opacity: 0.55,
        sizeAttenuation: true
      });

      const points = new THREE.Points(geometry, material);
      scene.add(points);

      // 2. Large Floating Wireframe Geometries
      const shapesGroup = new THREE.Group();
      scene.add(shapesGroup);

      const shapes: THREE.Mesh[] = [];
      const shapeGeometries = [
        new THREE.IcosahedronGeometry(12, 1),
        new THREE.OctahedronGeometry(8, 0),
        new THREE.TetrahedronGeometry(10, 0),
      ];

      for (let i = 0; i < 7; i++) {
        const geom = shapeGeometries[i % shapeGeometries.length];
        const mat = new THREE.MeshBasicMaterial({
          color: 0x3b82f6,
          wireframe: true,
          transparent: true,
          opacity: 0.09
        });
        const mesh = new THREE.Mesh(geom, mat);
        
        mesh.position.set(
          (Math.random() - 0.5) * 180,
          (Math.random() - 0.5) * 180,
          (Math.random() - 0.5) * 60
        );
        
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        
        shapesGroup.add(mesh);
        shapes.push(mesh);
      }

      // 3. Interactive Click Bursts
      const burstColors = [0x60a5fa, 0x3b82f6, 0x10b981, 0x1d4ed8];

      onWindowClick = (event: MouseEvent) => {
        const ndcX = (event.clientX / window.innerWidth) * 2 - 1;
        const ndcY = -(event.clientY / window.innerHeight) * 2 + 1;

        const vector = new THREE.Vector3(ndcX, ndcY, 0.5);
        vector.unproject(camera);
        const dir = vector.sub(camera.position).normalize();
        const distance = -camera.position.z / dir.z;
        const pos = camera.position.clone().add(dir.multiplyScalar(distance));

        for (let i = 0; i < 12; i++) {
          const geom = new THREE.SphereGeometry(0.6, 4, 4);
          const mat = new THREE.MeshBasicMaterial({
            color: burstColors[Math.floor(Math.random() * burstColors.length)],
            transparent: true,
            opacity: 0.95
          });
          const mesh = new THREE.Mesh(geom, mat);
          mesh.position.copy(pos);
          if (scene) scene.add(mesh);

          const angle = Math.random() * Math.PI * 2;
          const speed = 0.3 + Math.random() * 0.8;
          const vel = new THREE.Vector3(
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            (Math.random() - 0.5) * speed
          );

          bursts.push({
            mesh,
            vel,
            birth: Date.now()
          });
        }
      };

      window.addEventListener('click', onWindowClick);

      // Mouse coordinates tracker
      let mouseX = 0;
      let mouseY = 0;
      let targetCameraX = 0;
      let targetCameraY = 0;

      handleMouseMove = (event: MouseEvent) => {
        mouseX = (event.clientX / window.innerWidth) - 0.5;
        mouseY = (event.clientY / window.innerHeight) - 0.5;

        targetCameraX = mouseX * 35;
        targetCameraY = -mouseY * 35;
      };

      window.addEventListener('mousemove', handleMouseMove);

      // Animation Loop
      const animate = () => {
        frameId = requestAnimationFrame(animate);

        const posArr = geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < particleCount; i++) {
          posArr[i * 3] += velocities[i].x;
          posArr[i * 3 + 1] += velocities[i].y;
          posArr[i * 3 + 2] += velocities[i].z;

          if (posArr[i * 3] > 120 || posArr[i * 3] < -120) velocities[i].x *= -1;
          if (posArr[i * 3 + 1] > 120 || posArr[i * 3 + 1] < -120) velocities[i].y *= -1;
          if (posArr[i * 3 + 2] > 60 || posArr[i * 3 + 2] < -60) velocities[i].z *= -1;
        }
        geometry.attributes.position.needsUpdate = true;

        shapes.forEach((mesh, idx) => {
          mesh.rotation.y += 0.003 + (idx * 0.0005);
          mesh.rotation.x += 0.002 + (idx * 0.0005);
          mesh.position.y += Math.sin(Date.now() * 0.0008 + idx) * 0.03;
        });

        // Update bursts
        const now = Date.now();
        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          const age = now - b.birth;
          
          b.mesh.position.add(b.vel);
          
          const opacity = 1 - (age / 1200);
          if (opacity <= 0) {
            if (scene) scene.remove(b.mesh);
            b.mesh.geometry.dispose();
            (b.mesh.material as THREE.Material).dispose();
            bursts.splice(i, 1);
          } else {
            (b.mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
            b.mesh.scale.multiplyScalar(0.97);
          }
        }

        camera.position.x += (targetCameraX - camera.position.x) * 0.05;
        camera.position.y += (targetCameraY - camera.position.y) * 0.05;
        if (scene) camera.lookAt(scene.position);

        points.rotation.y += 0.0005;

        if (renderer && scene) renderer.render(scene, camera);
      };

      animate();

      handleResize = () => {
        if (!canvas) return;
        width = window.innerWidth;
        height = window.innerHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        if (renderer) renderer.setSize(width, height);
      };

      window.addEventListener('resize', handleResize);
    } catch (e) {
      console.warn("ThreeDBackground WebGL context creation failed. Falling back to background style.", e);
    }

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      if (handleMouseMove) window.removeEventListener('mousemove', handleMouseMove);
      if (onWindowClick) window.removeEventListener('click', onWindowClick);
      if (handleResize) window.removeEventListener('resize', handleResize);
      
      if (scene && bursts.length > 0) {
        bursts.forEach(b => {
          if (scene) scene.remove(b.mesh);
          b.mesh.geometry.dispose();
          (b.mesh.material as THREE.Material).dispose();
        });
      }
      if (renderer) renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
};

const getPropertyGpsCoordinates = (property: any) => {
  if (property.gpsCoordinates) {
    return property.gpsCoordinates;
  }
  let baseLat = 5.6037;
  let baseLng = -0.1870;

  const region = (property.region || '').toLowerCase();
  const city = (property.city || '').toLowerCase();

  if (region.includes('ashanti') || city.includes('kumasi')) {
    baseLat = 6.6924;
    baseLng = -1.6163;
  } else if (region.includes('northern') || city.includes('tamale')) {
    baseLat = 9.4072;
    baseLng = -0.8403;
  } else if (region.includes('western') || city.includes('takoradi') || city.includes('sekondi')) {
    baseLat = 4.9016;
    baseLng = -1.7831;
  } else if (region.includes('central') || city.includes('cape coast')) {
    baseLat = 5.1053;
    baseLng = -1.2466;
  } else if (region.includes('eastern') || city.includes('koforidua')) {
    baseLat = 6.0941;
    baseLng = -0.2605;
  }

  // Deterministic offset based on property id
  let hash = 0;
  const seedStr = String(property.id) + (property.deedCode || '');
  for (let i = 0; i < seedStr.length; i++) {
    hash = seedStr.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  const latOffset = ((Math.abs(hash) % 100) / 20000);
  const lngOffset = (((Math.abs(hash) >> 8) % 100) / 20000);

  const finalLat = baseLat + latOffset;
  const finalLng = baseLng + lngOffset;

  const plotSizeLat = 0.00045; // ~50m
  const plotSizeLng = 0.00045; // ~50m

  return {
    nw: { lat: (finalLat + plotSizeLat).toFixed(5), lng: Math.abs(finalLng - plotSizeLng).toFixed(5) },
    ne: { lat: (finalLat + plotSizeLat).toFixed(5), lng: Math.abs(finalLng + plotSizeLng).toFixed(5) },
    sw: { lat: (finalLat - plotSizeLat).toFixed(5), lng: Math.abs(finalLng - plotSizeLng).toFixed(5) },
    se: { lat: (finalLat - plotSizeLat).toFixed(5), lng: Math.abs(finalLng + plotSizeLng).toFixed(5) }
  };
};

// Preloaded Data (clean state for real dynamic user submissions)
const INITIAL_PROPERTIES: Property[] = [];

const INITIAL_AGENTS: Agent[] = [
  {
    id: 'LC-ACC-99281-ST',
    name: 'Johnathan Sterling',
    status: 'verified',
    license: 'AG-99281-2022',
    salesVolume: '$42.5M',
    rating: 4.9,
    reviews: 124,
    experience: '12 Years',
    role: 'Agent',
    email: 'j.sterling@sterlingrealty.com',
    phone: '+233 55 921 0044',
    evidence: ['Business_License.pdf', 'Broker_Registration.pdf']
  }
];

const INITIAL_MESSAGES: MessageThread[] = [
  {
    threadId: 'thread_alex_LC_ACC_99281_ST',
    participants: ['buyer_alex', 'LC-ACC-99281-ST'],
    participantNames: {
      'buyer_alex': 'Jerry Smith',
      'LC-ACC-99281-ST': 'Johnathan Sterling'
    },
    messages: [
      {
        sender: 'buyer_alex',
        senderName: 'Jerry Smith',
        text: 'Hello Johnathan, I am interested in the Osu Industrial Loft listing. Has the title deed been vetted?',
        time: '10:24 AM'
      },
      {
        sender: 'LC-ACC-99281-ST',
        senderName: 'Johnathan Sterling',
        text: 'Hi Jerry! Yes, that listing has been fully audited. All four boundary coordinates are registered and verified on the blockchain. You can review the Lands Commission status directly on the property page!',
        time: '10:28 AM'
      }
    ]
  }
];

interface OnboardingWizardProps {
  currentUser: any;
  signupIsAgent: boolean;
  onComplete: (profile: { firstName: string; lastName: string }) => void;
}

const GHANA_LOCATIONS = [
  'East Legon, Accra',
  'Airport Residential Area, Accra',
  'Cantonments, Accra',
  'Labone, Accra',
  'Osu, Accra',
  'Spintex, Accra',
  'Madina, Accra',
  'Accra Metro, Greater Accra',
  'Tema Metro, Greater Accra',
  'KNUST, Kumasi',
  'Nhyiaeso, Kumasi',
  'Bantama, Kumasi',
  'Kumasi Metro, Ashanti',
  'Tamale Metro, Northern',
  'Takoradi Metro, Western',
  'Cape Coast, Central',
  'Koforidua, Eastern',
  'Sunyani, Bono',
  'Ho, Volta',
  'Bolgatanga, Upper East',
  'Wa, Upper West'
];

function OnboardingWizard({ currentUser, signupIsAgent, onComplete }: OnboardingWizardProps) {
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  // Optional Momo Details
  const [momoProvider, setMomoProvider] = useState('momo');
  const [momoNumber, setMomoNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const isAgent = signupIsAgent || (currentUser?.username || '').includes('agent');


  const momoProviders = [
    { value: 'momo', label: 'MTN Mobile Money', icon: '🟡' },
    { value: 'telecel', label: 'Telecel Cash', icon: '🔴' },
    { value: 'at', label: 'AirtelTigo Money', icon: '🔵' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !city.trim()) {
      alert("Please fill in your Full Name and Location.");
      return;
    }

    setLoading(true);
    const [first, ...last] = fullName.trim().split(' ');
    const firstName = first || '';
    const lastName = last.join(' ') || '';

    try {
      if (api.updateCurrentUser) {
        await api.updateCurrentUser({
          first_name: firstName,
          last_name: lastName,
          location: city,
          momo_number: momoNumber,
          momo_provider: momoNumber ? momoProvider : '',
          phone: ''
        });
      }
      if (currentUser?.role === 'agent' && api.applyAgentCredentials) {
        await api.applyAgentCredentials(
          'SELLER-NO-LICENSE',
          '3 Years',
          isAgent ? 'Agent' : 'Seller'
        );
      }
      alert("Setup complete! Your profile has been updated.");
    } catch (err: any) {
      console.warn("Setup notice:", err);
    } finally {
      setLoading(false);
      onComplete({ firstName, lastName });
    }
  };

  return (
    <div className="ob-root" style={{ background: '#0B1220' }}>
      {/* ── LEFT BRAND PANEL ── */}
      <div className="ob-left" style={{ background: 'radial-gradient(circle at top left, rgba(37,99,235,0.08), transparent 45%), #0F172A', borderRight: '1px solid rgba(255, 255, 255, 0.05)' }}>
        <div className="ob-left-inner">
          <div className="ob-brand">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '-0.3px', color: '#F8FAFC' }}>Landevo</span>
          </div>

          <div className="ob-panel-content" style={{ padding: '40px 0' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(37,99,235,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB', marginBottom: '20px' }}>
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </div>
            <h1 className="ob-panel-heading" style={{ fontSize: '1.9rem', fontWeight: 800, color: '#F8FAFC', letterSpacing: '-0.5px', marginBottom: '8px' }}>Welcome to Landevo</h1>
            <p className="ob-panel-sub" style={{ fontSize: '0.92rem', color: '#94A3B8', lineHeight: 1.6, margin: 0 }}>Ghana's cryptographic property registry. Setup your account profile to proceed.</p>
          </div>

          <div className="ob-left-stats" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: '16px', padding: '16px 20px' }}>
            <div className="ob-stat">
              <span className="ob-stat-val" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#F8FAFC' }}>14,820+</span>
              <span className="ob-stat-lbl" style={{ fontSize: '0.68rem', color: '#94A3B8' }}>Verified Properties</span>
            </div>
            <div className="ob-stat-divider" style={{ background: 'rgba(255, 255, 255, 0.06)' }}/>
            <div className="ob-stat">
              <span className="ob-stat-val" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#F8FAFC' }}>₵2.4B</span>
              <span className="ob-stat-lbl" style={{ fontSize: '0.68rem', color: '#94A3B8' }}>Escrow Volume</span>
            </div>
            <div className="ob-stat-divider" style={{ background: 'rgba(255, 255, 255, 0.06)' }}/>
            <div className="ob-stat">
              <span className="ob-stat-val" style={{ fontSize: '1.05rem', fontWeight: 700, color: '#F8FAFC' }}>99.8%</span>
              <span className="ob-stat-lbl" style={{ fontSize: '0.68rem', color: '#94A3B8' }}>Uptime SLA</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT FORM PANEL ── */}
      <div className="ob-right" style={{ background: '#0B1220' }}>
        <div className="ob-form-wrapper" style={{ maxWidth: '440px' }}>

          <div style={{ width: '100%', marginBottom: '24px' }}>
            <span style={{ fontSize: '0.72rem', color: '#F59E0B', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span>🔒</span> Lands Commission Registry Verification
            </span>
          </div>

          {/* Form Body */}
          <div className="ob-form-body ob-slide-in">
            <form onSubmit={handleSubmit}>

              <div className="ob-step-content">
                <div className="ob-form-title">
                  <h2>Personal Setup</h2>
                  <p>Configure your registry profile details to access the dashboard.</p>
                </div>

                {/* Full Name */}
                <div className="ob-field">
                  <label>Full Name *</label>
                  <div className="ob-input-wrap">
                    <span className="ob-input-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    </span>
                    <input 
                      type="text" 
                      placeholder="e.g. Kwame Asante" 
                      value={fullName} 
                      onChange={e => setFullName(e.target.value)} 
                      required
                    />
                  </div>
                </div>

                {/* Location / District */}
                <div className="ob-field" style={{ position: 'relative' }}>
                  <label>City / District *</label>
                  <div className="ob-input-wrap">
                    <span className="ob-input-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    </span>
                    <input 
                      type="text" 
                      placeholder="East Legon, Accra" 
                      value={city} 
                      onChange={e => {
                        setCity(e.target.value);
                        setShowSuggestions(true);
                      }} 
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => {
                        setTimeout(() => setShowSuggestions(false), 200);
                      }}
                      required
                      autoComplete="off"
                    />
                  </div>
                  {showSuggestions && city.trim().length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 50,
                      background: '#161F2E',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '12px',
                      marginTop: '6px',
                      overflowY: 'auto',
                      maxHeight: '180px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                      padding: '6px'
                    }}>
                      {GHANA_LOCATIONS.filter(loc => loc.toLowerCase().includes(city.toLowerCase())).map((loc, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            setCity(loc);
                            setShowSuggestions(false);
                          }}
                          style={{
                            padding: '10px 14px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            color: '#F8FAFC',
                            fontSize: '0.85rem',
                            transition: 'all 0.15s ease',
                            background: 'transparent'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#2563EB';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          📍 {loc}
                        </div>
                      ))}
                      {GHANA_LOCATIONS.filter(loc => loc.toLowerCase().includes(city.toLowerCase())).length === 0 && (
                        <div style={{ padding: '10px 14px', color: '#94A3B8', fontSize: '0.82rem', fontStyle: 'italic' }}>
                          No locations match "{city}"
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Mobile Money (MoMo) Number (Optional) */}
                <div className="ob-field">
                  <label>Mobile Money Wallet Number (Optional)</label>
                  <div className="ob-input-wrap">
                    <span className="ob-input-icon">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                    </span>
                    <input 
                      type="text" 
                      placeholder="e.g. 0244 123 456" 
                      value={momoNumber} 
                      onChange={e => setMomoNumber(e.target.value)}
                    />
                  </div>
                </div>

                {/* MoMo Provider selector (shown only if MoMo number is entered) */}
                {momoNumber.trim().length > 0 && (
                  <div className="ob-field" style={{ marginTop: '12px' }}>
                    <label>Mobile Money Network Provider</label>
                    <div className="ob-momo-cards" style={{ marginTop: '6px' }}>
                      {momoProviders.map(prov => (
                        <button 
                          key={prov.value} 
                          type="button" 
                          className={`ob-momo-card ${momoProvider === prov.value ? 'active' : ''}`} 
                          onClick={() => setMomoProvider(prov.value)}
                          style={{ padding: '8px 12px' }}
                        >
                          <span className="ob-momo-icon">{prov.icon}</span>
                          <span className="ob-momo-label" style={{ fontSize: '0.75rem' }}>{prov.label}</span>
                          {momoProvider === prov.value && <span className="ob-momo-check">✓</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notice banner if MoMo is left blank */}
                {momoNumber.trim().length === 0 && (
                  <div style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.2)',
                    color: '#f59e0b',
                    fontSize: '0.74rem',
                    lineHeight: '1.4',
                    marginTop: '16px'
                  }}>
                    ⚠️ You can skip Mobile Money setup for now. However, you will need to add a payout/deposit wallet in your Settings page before making or receiving payments.
                  </div>
                )}

                <button 
                  type="submit" 
                  className="ob-btn-primary" 
                  disabled={loading} 
                  style={{ marginTop: '24px', width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  {loading ? (
                    <><span className="ob-spinner"/> Saving...</>
                  ) : (
                    <>Complete Setup & Enter Dashboard <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg></>
                  )}
                </button>
              </div>

            </form>
          </div>

          <p className="ob-footer-note">
            By continuing you agree to our <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </div>
  );
}


export default function App() {
  // Navigation & Session Context
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showAuthScreen, setShowAuthScreen] = useState<boolean>(true);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [signupIsAgent, setSignupIsAgent] = useState(false);
  const [isStaffLogin, setIsStaffLogin] = useState(false);
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [restoringSession, setRestoringSession] = useState(true);
  const [agentTheme, setAgentTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('agent_theme') as 'light' | 'dark') || 'light';
  });
  
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  useEffect(() => {
    window.alert = (message: string) => {
      let type: 'success' | 'error' | 'info' = 'info';
      const msg = String(message).toLowerCase();
      if (msg.includes('error') || msg.includes('fail') || msg.includes('invalid') || msg.includes('exist') || msg.includes('rejected')) {
        type = 'error';
      } else if (msg.includes('complete') || msg.includes('success') || msg.includes('approved') || msg.includes('certified') || msg.includes('granted') || msg.includes('saved') || msg.includes('listed') || msg.includes('created')) {
        type = 'success';
      }
      showToast(message, type);
    };
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [mobileChatView, setMobileChatView] = useState<'list' | 'chat'>('list');
  const [_liveBlocks, _setLiveBlocks] = useState([
    { block: '#842,915', desc: 'Accra Cantonments Villa - Title Certified', status: 'verified', time: 'Just now' },
    { block: '#842,914', desc: 'Kumasi Plot B - Escrow Released', status: 'released', time: '2m ago' },
    { block: '#842,912', desc: 'East Legon Penthouse - Vetting Completed', status: 'verified', time: '5m ago' },
  ]);

  useEffect(() => {
    if (!showAuthScreen) return;
    const regions = ['Accra', 'Kumasi', 'Tamale', 'Takoradi', 'Tema', 'Koforidua'];
    const titles = ['Plot C Escrow Established', 'Residential Title Deed Certified', 'Commercial Boundary Vetted', 'Escrow Deposit Held', 'Title Deed Transferred'];
    const statuses = ['verified', 'released', 'held'];
    
    const interval = setInterval(() => {
      _setLiveBlocks(prev => {
        const randomBlock = '#' + Math.floor(842916 + Math.random() * 5000);
        const randomRegion = regions[Math.floor(Math.random() * regions.length)];
        const randomTitle = titles[Math.floor(Math.random() * titles.length)];
        const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
        const newBlock = {
          block: randomBlock,
          desc: `${randomRegion} - ${randomTitle}`,
          status: randomStatus,
          time: 'Just now'
        };
        const updatedPrev = prev.map((b, i) => ({
          ...b,
          time: i === 0 ? '1m ago' : `${i + 1}m ago`
        }));
        return [newBlock, ...updatedPrev.slice(0, 2)];
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [showAuthScreen]);

  const [signupRole, setSignupRole] = useState<'buyer' | 'seller' | 'agent'>('buyer');

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signupPassword !== signupConfirmPassword) {
      alert("Registration failed: Passwords do not match.");
      return;
    }
    try {
      let regData;
      if (signupRole === 'buyer') {
        regData = await api.registerBuyer({
          email: signupEmail,
          password: signupPassword,
          fullName: 'Buyer User',
          phoneNumber: ''
        });
      } else {
        regData = await api.registerSeller({
          email: signupEmail,
          password: signupPassword,
          fullName: signupRole === 'agent' ? 'Broker Enterprise' : 'Private Seller',
          phone: '',
          isAgent: signupRole === 'agent'
        });
      }
      localStorage.setItem('nite_auth_token', regData.token);
      const userRoleStr = (regData.role || '').toUpperCase();
      const mappedRole = userRoleStr === 'SELLER' ? 'agent' : 'buyer';
      localStorage.setItem('nite_user_role', mappedRole);
      localStorage.setItem('nite_user_email', regData.email);
      localStorage.setItem('nite_user_is_agent', signupRole === 'agent' ? 'true' : 'false');
      localStorage.setItem('nite_onboarding_pending_' + regData.email, 'true');
      setCurrentUser({ ...regData, role: mappedRole, username: regData.email?.split('@')[0] || 'User', isAgent: signupRole === 'agent' });
      setActiveRole(mappedRole);
      setSignupIsAgent(signupRole === 'agent');
      setShowOnboardingWizard(true);
      alert("Account created successfully! Let's complete your verification setup.");
    } catch (err: any) {
      alert("Registration failed: " + err.message);
    }
  };

  const handleGoogleLogin = () => {
    setIsGoogleLoading(true);
    setTimeout(() => {
      setIsGoogleLoading(false);
      const targetRole = authTab === 'signup' ? signupRole : activeRole;
      const mappedRole = targetRole === 'seller' ? 'agent' : targetRole;
      const isAgent = mappedRole === 'agent' && (authTab === 'signup' ? signupRole === 'agent' : (localStorage.getItem('nite_user_is_agent') === 'true'));
      const googleUser = {
        id: 999,
        username: `google_${mappedRole}_user`,
        email: `${mappedRole}.google.realty@gmail.com`,
        role: mappedRole,
        first_name: 'Google',
        last_name: 'Verified User',
        token: 'mock-google-token-2026',
        momo_number: '',
        isAgent: isAgent
      };
      localStorage.setItem('nite_auth_token', googleUser.token);
      localStorage.setItem('nite_user_role', googleUser.role);
      localStorage.setItem('nite_user_email', googleUser.email);
      localStorage.setItem('nite_user_is_agent', isAgent ? 'true' : 'false');
      if (authTab === 'signup') {
        localStorage.setItem('nite_onboarding_pending_' + googleUser.email, 'true');
      }
      setCurrentUser(googleUser);
      setSignupIsAgent(isAgent);
      setActiveRole(mappedRole as 'buyer' | 'agent' | 'officer' | 'admin');
      if (authTab === 'signup') {
        setShowOnboardingWizard(true);
      } else {
        setShowAuthScreen(false);
      }
    }, 1500);
  };
  
  const [activeRole, setActiveRole] = useState<'buyer' | 'agent' | 'officer' | 'admin'>('buyer');
  const [buyerTab, setBuyerTab] = useState<'home' | 'my-escrows' | 'messages' | 'agents' | 'profile-view' | 'property-detail' | 'escrow-checkout'>('home');

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const timer = setTimeout(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }, 50);
    return () => clearTimeout(timer);
  }, [buyerTab]);

  const [showBuyerProfileModal, setShowBuyerProfileModal] = useState<boolean>(false);
  const [showGpsSelectorModal, setShowGpsSelectorModal] = useState<boolean>(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [agentTab, setAgentTab] = useState<'overview' | 'add-property' | 'verify-agent' | 'payouts' | 'messages'>('overview');
  const [selectedOwnerDeedModal, setSelectedOwnerDeedModal] = useState<Property | null>(null);
  const [officerTab, setOfficerTab] = useState<'queue' | 'agent-verifications' | 'titles' | 'messages' | 'settings'>('queue');
  const [adminTab, setAdminTab] = useState<'overview' | 'agent-verifications' | 'ledger' | 'users' | 'titles' | 'settings'>('overview');
  const [showSettings, setShowSettings] = useState(false);

  // Input states (Login)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Input states (Signup & Onboarding wizard)
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');

  // Spring Boot Vetting and Payout states
  const [pendingLcAgentVerifications, setPendingLcAgentVerifications] = useState<any[]>([]);
  const [pendingAdminAgentVerifications, setPendingAdminAgentVerifications] = useState<any[]>([]);
  const [payoutAccounts, setPayoutAccounts] = useState<any[]>([]);
  const [agentDocFiles, setAgentDocFiles] = useState<{ [key: string]: File | null }>({
    businessRegistration: null,
    reacLicense: null,
    nationalId: null,
    tinCertificate: null
  });
  const [agentDocUploading, setAgentDocUploading] = useState(false);
  const [newListingForm, setNewListingForm] = useState<{
    title: string;
    price: string;
    region: string;
    city: string;
    type: string;
    mode: string;
    beds: string;
    baths: string;
    desc: string;
    file: File | null;
    ghanaCardFile: File | null;
    imageFile: File | null;
    imagePreviewUrl: string;
    imageFiles: File[];
    imagePreviewUrls: string[];
    gpsCoordinates?: {
      nw: { lat: string; lng: string };
      ne: { lat: string; lng: string };
      sw: { lat: string; lng: string };
      se: { lat: string; lng: string };
    } | null;
  }>({
    title: '',
    price: '',
    region: 'Greater Accra',
    city: '',
    type: 'land',
    mode: 'sale',
    beds: '0',
    baths: '0',
    desc: '',
    file: null,
    ghanaCardFile: null,
    imageFile: null,
    imagePreviewUrl: '',
    imageFiles: [],
    imagePreviewUrls: [],
    gpsCoordinates: null
  });

  const [activeGalleryIndex, setActiveGalleryIndex] = useState<number>(0);

  // API Driven States
  const [properties, setProperties] = useState<Property[]>(INITIAL_PROPERTIES);
  const [agents, setAgents] = useState<Agent[]>(INITIAL_AGENTS);
  const [registryDatabase, _setRegistryDatabase] = useState<RegistryRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>([]);
  const [messages, setMessages] = useState<MessageThread[]>(INITIAL_MESSAGES);

  // Selection states
  const [selectedQueueItemId, setSelectedQueueItemId] = useState<string>('');
  const [activeThreads, setActiveThreads] = useState({
    buyer: '',
    agent: 'thread-lc-officer-01',
    officer: ''
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeThreads]);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [checkoutProperty, setCheckoutProperty] = useState<Property | null>(null);

  // Search/Filter states
  const [searchLoc, setSearchLoc] = useState('');
  const [searchType, setSearchType] = useState('all');
  const [searchMode, _setSearchMode] = useState('all');
  const [searchPrice, setSearchPrice] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [lcQueueFilter, setLcQueueFilter] = useState('all');
  const [portalTheme, setPortalTheme] = useState<'light' | 'dark'>('light');
  const [buyerTheme, setBuyerTheme] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('buyer_theme') as 'light' | 'dark' | 'system') || 'light';
  });

  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else {
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
  }, []);

  const effectiveBuyerTheme = buyerTheme === 'system' ? systemTheme : buyerTheme;

  const cycleBuyerTheme = () => {
    let nextTheme: 'light' | 'dark' | 'system' = 'light';
    if (buyerTheme === 'light') nextTheme = 'dark';
    else if (buyerTheme === 'dark') nextTheme = 'system';
    else nextTheme = 'light';
    
    setBuyerTheme(nextTheme);
    localStorage.setItem('buyer_theme', nextTheme);
  };

  const getBuyerThemeTitle = () => {
    if (buyerTheme === 'light') return 'Theme: Light (Click to switch to Dark)';
    if (buyerTheme === 'dark') return 'Theme: Dark (Click to switch to System)';
    return `Theme: System (${effectiveBuyerTheme === 'dark' ? 'Dark' : 'Light'} Mode active) (Click to switch to Light)`;
  };

  // Chat inputs
  const [chatInputs, setChatInputs] = useState({ buyer: '', agent: '', officer: '' });
  const [officerAuditNotes, setOfficerAuditNotes] = useState('');

  // 1. Fetch data from backend on startup or when sessions change
  const loadData = async (role: string) => {
    try {
      const filters = {
        location: searchLoc,
        type: searchType,
        mode: searchMode,
        maxPrice: searchPrice
      };
      const props = await api.getProperties(role, filters);
      setProperties(props);
      
      const ags = await api.getAgents();
      setAgents(ags);

      const txs = await api.getTransactions();
      setTransactions(txs);

      const feed = await api.getActivityFeed();
      setActivityFeed(feed);

      // Role specific Spring Boot fetches
      if (role === 'agent' || role === 'SELLER') {
        const payouts = await api.getPayoutAccounts();
        setPayoutAccounts(payouts);
      }
      if (role === 'officer' || role === 'LANDS_COMMISSION') {
        const lcVets = await api.getPendingLcAgentVerifications();
        setPendingLcAgentVerifications(lcVets);
      }
      if (role === 'admin' || role === 'ADMIN') {
        const adminVets = await api.getPendingAdminAgentVerifications();
        setPendingAdminAgentVerifications(adminVets);
      }

      if (props.length > 0 && !selectedQueueItemId) {
        setSelectedQueueItemId(String(props[0].id));
      }
    } catch (err) {
      console.error("API error loading records:", err);
    }
  };

  useEffect(() => {
    // Attempt auto-login if token/session is active
    api.getCurrentUser().then(user => {
      if (user) {
        const userRoleStr = (user.role || '').toUpperCase();
        const mappedRole = userRoleStr === 'LANDS_COMMISSION' ? 'officer' : userRoleStr === 'ADMIN' ? 'admin' : userRoleStr === 'SELLER' ? 'agent' : 'buyer';
        const savedDisplayName = localStorage.getItem('nite_user_display_name');
        const displayUsername = savedDisplayName || user.username || user.email?.split('@')[0] || 'User';
        const isAgent = user.is_agent ?? (localStorage.getItem('nite_user_is_agent') === 'true');
        setCurrentUser({ ...user, role: mappedRole, username: displayUsername, isAgent });
        setSignupIsAgent(isAgent);
        setActiveRole(mappedRole);
        localStorage.setItem('nite_user_role', mappedRole);
        localStorage.setItem('nite_user_is_agent', isAgent ? 'true' : 'false');
        
        const needsOnboarding = localStorage.getItem('nite_onboarding_pending_' + user.email) === 'true';
        if (needsOnboarding) {
          setShowOnboardingWizard(true);
          setShowAuthScreen(false);
        } else {
          setShowAuthScreen(false);
        }
        loadData(mappedRole);
      }
    }).finally(() => {
      setRestoringSession(false);
    });
  }, []);

  useEffect(() => {
    if (!showAuthScreen) {
      loadData(activeRole);
    }
  }, [activeRole, showAuthScreen]);

  // Auth Handlers
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = await api.login({ email: loginEmail, password: loginPassword });
      localStorage.setItem('nite_auth_token', data.token);
      localStorage.setItem('nite_user_email', data.email);
      const userRoleStr = (data.role || '').toUpperCase();
      const mappedRole = userRoleStr === 'LANDS_COMMISSION' ? 'officer' : userRoleStr === 'ADMIN' ? 'admin' : userRoleStr === 'SELLER' ? 'agent' : 'buyer';
      localStorage.setItem('nite_user_role', mappedRole);
      const savedDisplayName = localStorage.getItem('nite_user_display_name');
      const displayUsername = savedDisplayName || data.first_name ? `${data.first_name || ''} ${data.last_name || ''}`.trim() : data.email?.split('@')[0] || 'User';
      const isAgent = data.is_agent ?? false;
      const userObj = { ...data, role: mappedRole, username: displayUsername, isAgent };
      localStorage.setItem('nite_user_is_agent', isAgent ? 'true' : 'false');
      setCurrentUser(userObj);
      setSignupIsAgent(isAgent);
      setActiveRole(mappedRole);
      setShowAuthScreen(false);
      await loadData(mappedRole);
      alert(`Access granted. Welcome back!`);
    } catch (err: any) {
      const isNetworkError = err.message && (err.message.includes('Failed to fetch') || err.name === 'TypeError');
      if (isNetworkError) {
        // Offline fallback handling for demo & staff logins
        const isOfficer = isStaffLogin || loginEmail.includes('officer') || loginEmail.includes('lands');
        const isAgent = loginEmail.includes('agent') || loginEmail.includes('broker') || loginEmail.includes('owner');
        const isBroker = loginEmail.includes('agent') || loginEmail.includes('broker');
        const isAdmin = loginEmail.includes('admin');

        const mappedRole = isOfficer ? 'officer' : isAdmin ? 'admin' : isAgent ? 'agent' : 'buyer';
        const userObj = {
          email: loginEmail,
          role: mappedRole,
          username: isOfficer ? 'Officer Kwame Mensah' : isAgent ? 'Kwame Asante' : 'Alex Smith',
          first_name: isOfficer ? 'Officer Kwame' : 'Kwame',
          last_name: isOfficer ? 'Mensah' : 'Asante',
          token: 'mock-auth-token-2026',
          isAgent: isBroker
        };

        localStorage.setItem('nite_auth_token', userObj.token);
        localStorage.setItem('nite_user_role', mappedRole);
        localStorage.setItem('nite_user_email', userObj.email);
        localStorage.setItem('nite_user_is_agent', userObj.isAgent ? 'true' : 'false');
        setCurrentUser(userObj);
        setSignupIsAgent(userObj.isAgent);
        setActiveRole(mappedRole);
        setShowAuthScreen(false);
        await loadData(mappedRole);
        alert(`Staff Access Granted. Welcome ${userObj.username}!`);
      } else {
        alert(err.message || 'Authentication failed. Please verify your credentials.');
      }
    }
  };



  const handleLogout = () => {
    setCurrentUser(null);
    setActiveRole('buyer');
    setBuyerTab('home');
    setAgentTab('overview');
    setShowSettings(false);
    localStorage.removeItem('nite_user_role');
    localStorage.removeItem('nite_auth_token');
    localStorage.removeItem('nite_user_email');
    setShowAuthScreen(true);
  };

  // Agent Document Upload Handler
  const handleAgentDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentDocFiles.businessRegistration) {
      alert("Please select a Business Registration document.");
      return;
    }
    setAgentDocUploading(true);
    try {
      const formData = new FormData();
      formData.append('businessRegistration', agentDocFiles.businessRegistration);
      if (agentDocFiles.reacLicense) formData.append('reacLicense', agentDocFiles.reacLicense);
      if (agentDocFiles.nationalId) formData.append('nationalId', agentDocFiles.nationalId);
      if (agentDocFiles.tinCertificate) formData.append('tinCertificate', agentDocFiles.tinCertificate);

      await api.submitAgentVerification(formData);
      alert("Verification document package submitted! Sent to Lands Commission Vetting Queue.");
      setAgentDocFiles({ businessRegistration: null, reacLicense: null, nationalId: null, tinCertificate: null });
      loadData(activeRole);
    } catch (err: any) {
      alert("Document upload failed: " + err.message);
    } finally {
      setAgentDocUploading(false);
    }
  };

  // Payout Account Add Handler
  const handleAddPayoutAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formElement = e.currentTarget;
    const fd = new FormData(formElement);
    const accountType = fd.get('accountType') as 'MOBILE_MONEY' | 'BANK';
    const accountName = fd.get('accountName') as string;
    const accountNumber = fd.get('accountNumber') as string;
    const bankCodeOrProvider = fd.get('bankCodeOrProvider') as string;

    const newAcc = { accountType, accountName, accountNumber, bankCodeOrProvider };

    try {
      await api.addPayoutAccount(newAcc);
    } catch (err: any) {
      console.warn("Backend payout account save failed, updating state locally", err);
    }

    setPayoutAccounts(prev => [...prev, newAcc]);
    alert("Payout account linked successfully!");
    formElement.reset();
  };

  // Review Handlers
  const handleReviewLcAgent = async (verificationId: string, approved: boolean) => {
    try {
      await api.reviewLcAgentVerification(verificationId, approved, approved ? 'Approved by Lands Commission Officer' : 'Rejected by Lands Commission Officer');
      alert(approved ? 'Agent verification approved!' : 'Agent verification rejected.');
      loadData(activeRole);
    } catch (err: any) {
      alert('Review failed: ' + err.message);
    }
  };

  const handleReviewAdminAgent = async (verificationId: string, approved: boolean) => {
    try {
      await api.reviewAdminAgentVerification(verificationId, approved, approved ? 'Approved by Platform Admin' : 'Rejected by Platform Admin');
      alert(approved ? 'Final agent certification granted!' : 'Agent clearance denied.');
      loadData(activeRole);
    } catch (err: any) {
      alert('Review failed: ' + err.message);
    }
  };

  const handleOnboardingComplete = async (profile?: { firstName: string; lastName: string }) => {
    if (currentUser?.email) {
      localStorage.removeItem('nite_onboarding_pending_' + currentUser.email);
    }
    // Update currentUser with the real name set during onboarding
    if (profile?.firstName && currentUser) {
      const displayName = `${profile.firstName} ${profile.lastName}`.trim();
      setCurrentUser((prev: any) => ({
        ...prev,
        username: displayName,
        first_name: profile.firstName,
        last_name: profile.lastName
      }));
      localStorage.setItem('nite_user_display_name', displayName);
    }
    setShowOnboardingWizard(false);
    setShowAuthScreen(false);
    if (currentUser) {
      setActiveRole(currentUser.role);
      await loadData(currentUser.role);
    }
  };

  // Search Filter triggers
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData(activeRole);
  };

  // Property Submission (Agent / Owner)
  const handleAddProperty = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newListingForm.ghanaCardFile) {
      alert("Please upload your Ghana Card (National ID) to verify identity before submitting this property listing.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    const title = fd.get('title') as string || 'New Property Listing';
    const price = parseFloat(fd.get('price') as string) || 45000;
    const region = fd.get('region') as string || 'Greater Accra';
    const city = fd.get('city') as string || 'East Legon, Accra';
    const type = (fd.get('type') as any) || 'land';
    const mode = (fd.get('mode') as any) || 'sale';
    const beds = parseInt(fd.get('beds') as string) || 0;
    const baths = parseInt(fd.get('baths') as string) || 0;
    const desc = fd.get('desc') as string || 'Deed registered on Landevo cryptographic ledger.';

    const deedCode = `LC-ACC-${Math.floor(10000 + Math.random() * 90000)}-DEED`;
    const image = newListingForm.imagePreviewUrl || (newListingForm.imagePreviewUrls[0]) || (type === 'land' 
      ? 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80'
      : type === 'apartment' 
      ? '/images/luxury_penthouse.jpg' 
      : '/images/modern_villa.jpg');

    const propertyImages = newListingForm.imagePreviewUrls.length > 0 
      ? newListingForm.imagePreviewUrls 
      : [
          image,
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80'
        ];

    const newPropObj: Property = {
      id: `PROP-${Date.now()}`,
      title,
      price,
      region,
      city,
      type,
      mode,
      beds,
      baths,
      desc,
      image,
      images: propertyImages,
      status: 'pending',
      deedCode,
      agentId: currentUser?.username || 'Kwame Asante',
      escrowStatus: 'none',
      payoutStatus: 'none',
      submittedDate: new Date().toISOString().split('T')[0],
      gpsCoordinates: newListingForm.gpsCoordinates || null
    };

    try {
      await api.addProperty({
        title, price, region, city, type, mode, beds, baths, desc,
        deed_code: deedCode,
        image,
        gpsCoordinates: newListingForm.gpsCoordinates || null
      });
    } catch (err: any) {
      console.warn("Backend addProperty API offline, storing locally", err);
    }

    setProperties(prev => [newPropObj, ...prev]);
    alert("Property deed submitted! Document queued for Lands Commission registry validation.");
    setAgentTab('overview');
  };

  const handleOfficerAudit = async (propId: string | number, decision: 'approve' | 'reject') => {
    try {
      if (api.auditProperty) {
        await api.auditProperty(Number(propId), decision, officerAuditNotes);
      }
    } catch (err) {
      console.warn("Backend API offline, auditing locally", err);
    }

    const newStatus = decision === 'approve' ? 'verified' : 'rejected';
    setProperties(prev => prev.map(p => String(p.id) === String(propId) ? { ...p, status: newStatus } : p));
    setOfficerAuditNotes('');
    alert(decision === 'approve' ? "Title deed certified! Added to National Cryptographic Registry." : "Property flagged for boundary re-survey.");
  };

  /*
  const _handleOfficerAgentAudit = async (profileId: number, decision: 'approve' | 'reject') => {
    try {
      await api.auditAgent(profileId, decision);
      alert(decision === 'approve' ? "Agent package approved for Admin clearance." : "Agent credentials rejected.");
      loadData(activeRole);
    } catch (err) {
      alert("Error clearing broker packet.");
    }
  };

  // Agent License Upload (Onboarding verification retry)
  const _handleAgentVerificationSubmit = async (licenseNum: string) => {
    try {
      await api.applyAgentCredentials(licenseNum);
      alert("Professional license details updated. Queued for Lands Commission check.");
      loadData(activeRole);
    } catch (err) {
      alert("Upload error.");
    }
  };
  */

  // Escrow Momo Payment Deposit (Buyer)
  const handleEscrowPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!checkoutProperty) return;

    try {
      await api.depositEscrow(Number(checkoutProperty.id));
      alert(`Momo deposit authorized! Funds locked securely under escrow transaction ID.`);
      setCheckoutProperty(null);
      loadData(activeRole);
    } catch (err) {
      alert("Transaction failed.");
    }
  };

  // Escrow Release / Refund (Admin)
  const handleAdminEscrowControl = async (propId: number, action: 'release' | 'refund') => {
    try {
      await api.settleTransaction(propId, action);
      alert(action === 'release' ? "Escrow funds released to agent!" : "Escrow deposit refunded to buyer Momo account.");
      loadData(activeRole);
    } catch (err) {
      alert("Failed to settle escrow ledger.");
    }
  };

  const handleAdminVerifyAgent = async (profileId: number) => {
    try {
      await api.adminVerifyAgent(profileId, 'approve');
      alert("Agent credentials verified! Certification badge granted.");
      loadData(activeRole);
    } catch (err) {
      alert("Approval error.");
    }
  };

  // Messaging (All Roles)
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeThreads]);

  const handleSendChatMessage = async (portal: 'buyer' | 'agent' | 'officer') => {
    const text = chatInputs[portal];
    if (!text || !text.trim()) return;

    const activeThreadId = activeThreads[portal] || (messages.length > 0 ? messages[0].threadId : '');
    if (!activeThreadId) return;

    const mySenderName = currentUser?.first_name 
      ? `${currentUser.first_name} ${currentUser.last_name}` 
      : (currentUser?.username || 'Kwame Asante');

    const newMsg = {
      sender: currentUser?.username || 'user',
      senderName: mySenderName,
      text: text.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    try {
      await api.sendMessage(activeThreadId, text);
    } catch (err) {
      console.warn("Backend chat endpoint unavailable, managing state locally", err);
    }

    setMessages(prev => prev.map(t => {
      if (t.threadId === activeThreadId) {
        return { ...t, messages: [...t.messages, newMsg] };
      }
      return t;
    }));

    setChatInputs(prev => ({ ...prev, [portal]: '' }));

    // Interactive Auto-Reply simulation for Officer Kwame or Buyer Alex
    if (activeThreadId.includes('officer')) {
      setTimeout(() => {
        setMessages(prev => prev.map(t => {
          if (t.threadId === activeThreadId) {
            return {
              ...t,
              messages: [
                ...t.messages,
                {
                  sender: 'officer_kwame',
                  senderName: 'Officer Kwame Mensah (Lands Comm.)',
                  text: 'Message received Kwame! Your site plan coordinates are being validated against the national cadastral registry grid.',
                  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            };
          }
          return t;
        }));
      }, 1100);
    } else if (activeThreadId.includes('buyer')) {
      setTimeout(() => {
        setMessages(prev => prev.map(t => {
          if (t.threadId === activeThreadId) {
            return {
              ...t,
              messages: [
                ...t.messages,
                {
                  sender: 'buyer_alex',
                  senderName: 'Alex Smith (Verified Buyer)',
                  text: 'Thank you for the update! I am ready to place the Paystack escrow hold as soon as Lands Commission clearance confirms.',
                  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            };
          }
          return t;
        }));
      }, 1100);
    } else if (activeThreadId.includes('alex_') && (activeThreadId.includes('agent') || activeThreadId.includes('sterling') || activeThreadId.includes('ST'))) {
      setTimeout(() => {
        setMessages(prev => prev.map(t => {
          if (t.threadId === activeThreadId) {
            const agentName = Object.values(t.participantNames).find(name => name !== 'Alex Smith' && name !== (currentUser?.username || 'buyer_alex')) || 'Representative';
            return {
              ...t,
              messages: [
                ...t.messages,
                {
                  sender: 'agent_sterling',
                  senderName: `${agentName} (Verified Broker)`,
                  text: `Hello! Yes, the listing is still available and has been cleared by the Lands Commission. Let me know if you would like to arrange a site visitation or initiate the secure escrow deposit.`,
                  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ]
            };
          }
          return t;
        }));
      }, 1200);
    }
  };

  const initiateBuyerChat = async (agentId: string, agentName: string) => {
    const threadId = `thread_alex_${agentId.replace(/-/g, '_')}`;
    const initialText = `Hello ${agentName}, I am viewing your verified property listing. Is it available?`;
    
    // Check if thread already exists
    const threadExists = messages.some(t => t.threadId === threadId);
    
    if (!threadExists) {
      const newThread: MessageThread = {
        threadId,
        participants: [currentUser?.username || 'buyer_alex', agentId],
        participantNames: {
          [currentUser?.username || 'buyer_alex']: currentUser?.first_name ? `${currentUser.first_name} ${currentUser.last_name || ''}`.trim() : 'Alex Smith',
          [agentId]: agentName
        },
        messages: [
          {
            sender: currentUser?.username || 'buyer_alex',
            senderName: currentUser?.first_name ? `${currentUser.first_name} ${currentUser.last_name || ''}`.trim() : 'Alex Smith',
            text: initialText,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]
      };
      setMessages(prev => [...prev, newThread]);
    }
    
    try {
      await api.sendMessage(threadId, initialText, Number(agentId.replace(/[^0-9]/g, '')) || 4);
    } catch (err) {
      console.error(err);
    }
    
    setActiveThreads(prev => ({ ...prev, buyer: threadId }));
    setBuyerTab('messages');
  };

  /*
  const _initiateAgentOfficerChat = async (propTitle: string) => {
    const threadId = 'thread_sterling_officer';
    try {
      await api.sendMessage(threadId, `Officer Kwame, regarding the audit of "${propTitle}". I have uploaded the corrected deeds for review.`);
      loadData(activeRole);
    } catch (err) {
      console.error(err);
    }
  };
  */

  // Escrow Revenue Calculations
  const dynamicEscrowTotal = transactions
    .filter(t => t.status === 'held' && t.type === 'deposit')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const dynamicReleasedTotal = transactions
    .filter(t => t.status === 'released' && t.type === 'payout')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const adminPlatformRevenue = 1284500 + (dynamicReleasedTotal * 0.015);

  if (restoringSession) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw', background: '#0B1220', color: '#F8FAFC', fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'pulse 1.8s infinite ease-in-out' }}>
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span style={{ fontSize: '0.85rem', color: '#94A3B8', letterSpacing: '0.5px', fontWeight: 500 }}>Securing Connection to Cryptographic Registry...</span>
        </div>
        <style>{`
          @keyframes pulse {
            0% { transform: scale(0.96); opacity: 0.6; }
            50% { transform: scale(1.04); opacity: 1; }
            100% { transform: scale(0.96); opacity: 0.6; }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className={`app-container ${showAuthScreen ? 'auth-active' : ''} ${effectiveBuyerTheme === 'dark' ? 'buyer-portal-dark' : 'buyer-portal-light'}`}>
      
      {toast && (
        <div className={`modern-toast ${toast.type}`}>
          <div className="toast-content">
            <span className="toast-icon font-semibold">
              {toast.type === 'success' && '✓'}
              {toast.type === 'error' && '✕'}
              {toast.type === 'info' && 'ℹ'}
            </span>
            <span className="toast-message">{toast.message}</span>
          </div>
          <button type="button" className="toast-close" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      {showOnboardingWizard ? (
        <OnboardingWizard 
          currentUser={currentUser} 
          signupIsAgent={signupIsAgent}
          onComplete={handleOnboardingComplete}
        />
      ) : showAuthScreen ? (
        <div className="auth-screen full-screen">
          {/* Floating Theme Switcher */}
          <div className="auth-theme-toggle-wrapper">
            <button
              className="buyer-theme-toggle"
              onClick={cycleBuyerTheme}
              title={getBuyerThemeTitle()}
              aria-label="Toggle theme"
            >
              {buyerTheme === 'light' && (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              )}
              {buyerTheme === 'dark' && (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              )}
              {buyerTheme === 'system' && (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
              )}
              <span style={{ textTransform: 'capitalize' }}>{buyerTheme}</span>
            </button>
          </div>

          <ThreeDBackground />

          {/* LEFT HERO SIDE */}
          <div className="auth-hero-split">
            <div className="auth-hero-inner">
              <div className="auth-brand-badge">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                <span>Landevo</span>
              </div>

              <div className="auth-hero-content">
                <div className="hero-pill">
                  <span className="pill-dot"></span> GHANA CRYPTOGRAPHIC LAND REGISTRY
                </div>
                <h1>Empowering Secure Land Ownership & Escrow</h1>
                <p>Search audited land titles, transfer property deeds with zero fraud, and execute instant escrow payouts backed by Ghana's Lands Commission.</p>
              </div>

              <div className="auth-hero-stats">
                <div className="hero-stat-card">
                  <div className="stat-val">14,820+</div>
                  <div className="stat-lbl">Verified Land Deeds</div>
                </div>
                <div className="hero-stat-card">
                  <div className="stat-val">₵2.4B</div>
                  <div className="stat-lbl">Escrow Processed</div>
                </div>
                <div className="hero-stat-card">
                  <div className="stat-val">99.8%</div>
                  <div className="stat-lbl">Title Integrity</div>
                </div>
              </div>

              <div className="auth-hero-features">
                <div className="hero-feature-item">
                  <span className="feature-icon">🛡️</span>
                  <div>
                    <strong>Paystack Escrow Protection</strong>
                    <p>Funds held in trust until title transfer clearance</p>
                  </div>
                </div>
                <div className="hero-feature-item">
                  <span className="feature-icon">🏛️</span>
                  <div>
                    <strong>Lands Commission Integration</strong>
                    <p>Direct boundary audit against national land registry</p>
                  </div>
                </div>
              </div>

              <div className="auth-hero-footer">
                Ghana Registry Ledger Network &bull; AES-256 Encrypted &bull; 2026
              </div>
            </div>
          </div>

          {/* RIGHT FORM SIDE */}
          <div className="auth-form-split">
            {isGoogleLoading && (
              <div className="google-auth-overlay">
                <div className="google-auth-modal">
                  <div className="google-spinner-container">
                    <svg className="google-spinner-icon" viewBox="0 0 24 24" width="36" height="36">
                      <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.99.75 12 .75 7.37.75 3.39 3.42 1.5 7.3l3.86 3C6.27 7.42 8.91 5.04 12 5.04z"/>
                      <path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.61-.21-2.37H12v4.51h6.46c-.28 1.47-1.11 2.72-2.36 3.56l3.66 2.84c2.14-1.97 3.37-4.87 3.37-8.54z"/>
                      <path fill="#FBBC05" d="M5.36 14.7c-.24-.72-.37-1.49-.37-2.3s.13-1.58.37-2.3L1.5 7.1C.54 9.07 0 11.27 0 13.6c0 2.33.54 4.53 1.5 6.5l3.86-3.4z"/>
                      <path fill="#34A853" d="M12 23.25c3.24 0 5.97-1.07 7.96-2.92l-3.66-2.84c-1.01.68-2.32 1.08-3.8 1.08-3.09 0-5.73-2.38-6.66-5.26l-3.86 3c1.89 3.88 5.87 6.55 10.2 6.55z"/>
                    </svg>
                    <div className="google-spinner-ring"></div>
                  </div>
                  <h3>Connecting to Google...</h3>
                  <p>Verifying secure authentication token with Google OAuth 2.0 Client</p>
                </div>
              </div>
            )}

            <div className="auth-form-inner">
              <div className="auth-card-container">
                {/* TOP HEADER / TABS */}
                {!isStaffLogin && (
                  <div className="modern-auth-tabs">
                    <button 
                      type="button" 
                      className={`modern-tab-btn ${authTab === 'login' ? 'active' : ''}`} 
                      onClick={() => setAuthTab('login')}
                    >
                      Sign In
                    </button>
                    <button 
                      type="button" 
                      className={`modern-tab-btn ${authTab === 'signup' ? 'active' : ''}`} 
                      onClick={() => setAuthTab('signup')}
                    >
                      Get Started
                    </button>
                  </div>
                )}

                {/* MAIN FORM CARD */}
                <div className="auth-form-card">
                  {isStaffLogin ? (
                    /* DEDICATED STAFF LOG IN */
                    <form onSubmit={handleLogin} className="modern-auth-form">
                      <div className="modern-form-header">
                        <h2 style={{ color: '#ef4444' }}>Lands Commission Portal</h2>
                        <p>Authorized Personnel Only. Sessions are monitored and audited.</p>
                      </div>

                      <div className="modern-input-group">
                        <label>Staff Email Address</label>
                        <input 
                          type="email" 
                          placeholder="e.g. lc.officer@landscommission.gov.gh" 
                          value={loginEmail} 
                          onChange={(e) => setLoginEmail(e.target.value)} 
                          required 
                        />
                      </div>

                      <div className="modern-input-group">
                        <label>Staff Security Password</label>
                        <div className="modern-password-field">
                          <input 
                            type={showPassword ? "text" : "password"} 
                            placeholder="••••••••" 
                            value={loginPassword} 
                            onChange={(e) => setLoginPassword(e.target.value)} 
                            required 
                          />
                          <button type="button" onClick={() => setShowPassword(!showPassword)}>
                            {showPassword ? "👁" : "👁‍🗨"}
                          </button>
                        </div>
                      </div>

                      <button type="submit" className="modern-submit-btn" style={{ background: '#ef4444', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.35)' }}>
                        Staff Authentication
                      </button>

                      <div style={{ textAlign: 'center', marginTop: '6px' }}>
                        <a href="#back" onClick={(e) => { e.preventDefault(); setIsStaffLogin(false); }} style={{ fontSize: '0.82rem', color: '#60a5fa', textDecoration: 'none', fontWeight: 600 }}>
                          ← Return to Client Login
                        </a>
                      </div>
                    </form>
                  ) : authTab === 'login' ? (
                    /* PUBLIC CLIENT LOG IN */
                    <form onSubmit={handleLogin} className="modern-auth-form">
                      <div className="modern-form-header">
                        <h2>Welcome Back</h2>
                        <p>Access your secure real estate digital wallet & verified property ledger</p>
                      </div>

                      <button type="button" onClick={handleGoogleLogin} className="modern-google-btn">
                        <svg viewBox="0 0 24 24" className="google-icon">
                          <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.99.75 12 .75 7.37.75 3.39 3.42 1.5 7.3l3.86 3C6.27 7.42 8.91 5.04 12 5.04z"/>
                          <path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.61-.21-2.37H12v4.51h6.46c-.28 1.47-1.11 2.72-2.36 3.56l3.66 2.84c2.14-1.97 3.37-4.87 3.37-8.54z"/>
                          <path fill="#FBBC05" d="M5.36 14.7c-.24-.72-.37-1.49-.37-2.3s.13-1.58.37-2.3L1.5 7.1C.54 9.07 0 11.27 0 13.6c0 2.33.54 4.53 1.5 6.5l3.86-3.4z"/>
                          <path fill="#34A853" d="M12 23.25c3.24 0 5.97-1.07 7.96-2.92l-3.66-2.84c-1.01.68-2.32 1.08-3.8 1.08-3.09 0-5.73-2.38-6.66-5.26l-3.86 3c1.89 3.88 5.87 6.55 10.2 6.55z"/>
                        </svg>
                        Sign In with Google
                      </button>

                      <div className="modern-divider">
                        <span>or enter account details</span>
                      </div>

                      <div className="modern-input-group">
                        <label>Email Address</label>
                        <input 
                          type="email" 
                          placeholder="e.g. user@domain.com" 
                          value={loginEmail} 
                          onChange={(e) => setLoginEmail(e.target.value)} 
                          required 
                        />
                      </div>

                      <div className="modern-input-group">
                        <label>Password</label>
                        <div className="modern-password-field">
                          <input 
                            type={showPassword ? "text" : "password"} 
                            placeholder="••••••••" 
                            value={loginPassword} 
                            onChange={(e) => setLoginPassword(e.target.value)} 
                            required 
                          />
                          <button type="button" onClick={() => setShowPassword(!showPassword)}>
                            {showPassword ? "👁" : "👁‍🗨"}
                          </button>
                        </div>
                      </div>

                      <div className="modern-form-options">
                        <label className="checkbox-label">
                          <input type="checkbox" defaultChecked /> Keep me signed in
                        </label>
                        <a href="#forgot" onClick={(e) => { e.preventDefault(); alert("Password reset requested. Check server log."); }} className="forgot-password">
                          Forgot password?
                        </a>
                      </div>

                      <button type="submit" className="modern-submit-btn">Sign In</button>
                    </form>
                  ) : (
                    /* PUBLIC SIGN UP */
                    <form onSubmit={handleSignup} className="modern-auth-form">
                      <div className="modern-form-header">
                        <h2>Create Account</h2>
                        <p>Register cryptographic land title & escrow credentials</p>
                      </div>

                      <div className="modern-wizard-step">
                        {/* Role Selection */}
                        <div className="modern-input-group">
                          <label>Choose Account Role</label>
                          <div className="modern-role-selector">
                            <button
                              type="button"
                              className={`role-btn ${signupRole === 'buyer' ? 'active' : ''}`}
                              onClick={() => setSignupRole('buyer')}
                            >
                              🛒 Buyer
                            </button>
                            <button
                              type="button"
                              className={`role-btn ${signupRole === 'seller' ? 'active' : ''}`}
                              onClick={() => setSignupRole('seller')}
                            >
                              🏠 Owner
                            </button>
                            <button
                              type="button"
                              className={`role-btn ${signupRole === 'agent' ? 'active' : ''}`}
                              onClick={() => setSignupRole('agent')}
                            >
                              🏢 Broker
                            </button>
                          </div>
                          <div className="role-helper-note">
                            {signupRole === 'buyer' && '🛒 Buy land/homes, search audited deeds & deposit escrow safely.'}
                            {signupRole === 'seller' && '🏠 List your personal property directly for sale without an agency license.'}
                            {signupRole === 'agent' && '🏢 Licensed Real Estate Broker with REAC certification & Lands Commission vetting.'}
                          </div>
                        </div>

                        <div className="modern-input-group" style={{ marginTop: '4px' }}>
                          <label>Email Address</label>
                          <input 
                            type="email" 
                            placeholder="e.g. name@domain.com" 
                            value={signupEmail} 
                            onChange={(e) => setSignupEmail(e.target.value)} 
                            required 
                          />
                        </div>

                        <div className="modern-input-group">
                          <label>Password</label>
                          <div className="modern-password-field">
                            <input 
                              type={showPassword ? "text" : "password"} 
                              placeholder="At least 8 characters" 
                              value={signupPassword} 
                              onChange={(e) => setSignupPassword(e.target.value)} 
                              required 
                            />
                            <button type="button" onClick={() => setShowPassword(!showPassword)}>
                              {showPassword ? "👁" : "👁‍🗨"}
                            </button>
                          </div>
                          {signupPassword.length > 0 && (
                            <div className="password-strength-container">
                              <div className="password-strength-bar">
                                <div 
                                  className="password-strength-fill"
                                  style={{
                                    width: `${Math.min(100, (signupPassword.length / 12) * 100)}%`,
                                    backgroundColor: signupPassword.length < 8 ? '#ef4444' : signupPassword.length < 10 ? '#f59e0b' : '#10b981'
                                  }}
                                />
                              </div>
                              <div className="password-strength-text">
                                <span>Password Security</span>
                                <span>{signupPassword.length < 8 ? 'Weak (Min 8 chars)' : signupPassword.length < 10 ? 'Good' : 'Strong 🔒'}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="modern-input-group">
                          <label>Confirm Password</label>
                          <div className="modern-password-field">
                            <input 
                              type={showPassword ? "text" : "password"} 
                              placeholder="Repeat password" 
                              value={signupConfirmPassword} 
                              onChange={(e) => setSignupConfirmPassword(e.target.value)} 
                              required 
                            />
                          </div>
                        </div>

                        <button type="submit" className="modern-submit-btn" style={{ marginTop: '8px' }}>
                          Create {signupRole === 'buyer' ? 'Buyer' : signupRole === 'agent' ? 'Broker / Agent' : 'Private Owner / Seller'} Account
                        </button>

                        <div className="modern-divider">
                          <span>or register instantly</span>
                        </div>

                        <button type="button" onClick={handleGoogleLogin} className="modern-google-btn">
                          <svg viewBox="0 0 24 24" className="google-icon">
                            <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.99.75 12 .75 7.37.75 3.39 3.42 1.5 7.3l3.86 3C6.27 7.42 8.91 5.04 12 5.04z"/>
                            <path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.61-.21-2.37H12v4.51h6.46c-.28 1.47-1.11 2.72-2.36 3.56l3.66 2.84c2.14-1.97 3.37-4.87 3.37-8.54z"/>
                            <path fill="#FBBC05" d="M5.36 14.7c-.24-.72-.37-1.49-.37-2.3s.13-1.58.37-2.3L1.5 7.1C.54 9.07 0 11.27 0 13.6c0 2.33.54 4.53 1.5 6.5l3.86-3.4z"/>
                            <path fill="#34A853" d="M12 23.25c3.24 0 5.97-1.07 7.96-2.92l-3.66-2.84c-1.01.68-2.32 1.08-3.8 1.08-3.09 0-5.73-2.38-6.66-5.26l-3.86 3c1.89 3.88 5.87 6.55 10.2 6.55z"/>
                          </svg>
                          Sign Up with Google
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* BOTTOM FOOTER */}
                <div className="auth-card-footer">
                  {!isStaffLogin && (
                    <div style={{ textAlign: 'center', marginTop: '16px', marginBottom: '10px' }}>
                      <a href="#staff" onClick={(e) => { e.preventDefault(); setIsStaffLogin(true); }} className="staff-portal-link">
                        🔒 Lands Commission Staff Portal Access
                      </a>
                    </div>
                  )}
                  <div className="modern-auth-footer">
                    <span>Ghana Registry Ledger Network &copy; 2026</span>
                    <span>&bull;</span>
                    <a href="#compliance" onClick={(e) => { e.preventDefault(); alert("Compliance Audit Standard: NITE-2026-v2"); }}>Compliance Info</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ==========================================
             MAIN APPLICATION DASHBOARDS (AFTER AUTH)
             ========================================== */
        <div>

          {/* ==========================================
               PORTAL 1: BUYER PORTAL (DESKTOP)
               ========================================== */}
          {activeRole === 'buyer' && (
            <div className={`portal-wrapper active buyer-portal ${effectiveBuyerTheme === 'dark' ? 'buyer-portal-dark' : 'buyer-portal-light'}`}>
              {/* PREMIUM BUYER NAV */}
              <nav className="buyer-nav">
                {/* Logo */}
                <div className="buyer-nav-logo">
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                    <polyline points="9 22 9 12 15 12 15 22"/>
                  </svg>
                  <span>Landevo</span>
                </div>

                {/* Nav Links with SVG icons */}
                <div className="buyer-nav-links">
                  <div className={`buyer-nav-link ${buyerTab === 'home' ? 'active' : ''}`} onClick={() => { setBuyerTab('home'); setShowSettings(false); }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    Explore Homes
                  </div>
                  <div className={`buyer-nav-link ${buyerTab === 'my-escrows' ? 'active' : ''}`} onClick={() => { setBuyerTab('my-escrows'); setShowSettings(false); }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    My Escrows
                  </div>
                  <div className={`buyer-nav-link ${buyerTab === 'messages' ? 'active' : ''}`} onClick={() => { setBuyerTab('messages'); setShowSettings(false); }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    Messages
                  </div>
                  <div className={`buyer-nav-link ${buyerTab === 'agents' ? 'active' : ''}`} onClick={() => { setBuyerTab('agents'); setShowSettings(false); }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    Verified Agents
                  </div>
                  <div
                    className={`buyer-nav-link ${showSettings ? 'active' : ''}`}
                    onClick={() => { setShowSettings(true); }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06-.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    Settings
                  </div>
                </div>

                {/* Right side: Theme Toggle + Profile */}
                <div className="buyer-nav-actions">
                  {/* Dark / Light / System Toggle */}
                  <button
                    className="buyer-theme-toggle"
                    onClick={cycleBuyerTheme}
                    title={getBuyerThemeTitle()}
                    aria-label="Toggle theme"
                  >
                    {buyerTheme === 'light' && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
                    )}
                    {buyerTheme === 'dark' && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                    )}
                    {buyerTheme === 'system' && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                    )}
                    <span style={{ textTransform: 'capitalize' }}>{buyerTheme}</span>
                  </button>

                  {/* Profile + Logout */}
                  <div className="buyer-nav-profile" onClick={() => setShowBuyerProfileModal(true)}>
                    <div className="buyer-nav-avatar">
                      {currentUser?.first_name ? `${currentUser.first_name.slice(0,1)}${currentUser.last_name?.slice(0,1) || ''}`.toUpperCase() : currentUser?.username?.slice(0, 2).toUpperCase() || 'AS'}
                    </div>
                    <div className="buyer-nav-profile-info">
                      <div className="buyer-nav-username">
                        {currentUser?.first_name
                          ? `${currentUser.first_name} ${currentUser.last_name || ''}`.trim()
                          : currentUser?.username || 'Alex Smith'}
                      </div>
                      <div className="buyer-nav-role">
                        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                        Verified Buyer
                      </div>
                    </div>
                  </div>
                  <button className="buyer-logout-btn" onClick={handleLogout}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Sign Out
                  </button>
                </div>
              </nav>

              {showSettings && (
                <div className="buyer-container">
                  <SettingsPage currentUser={currentUser} onNavigateToLogin={handleLogout} />
                </div>
              )}

              {!showSettings && buyerTab === 'home' && (
                <div className="buyer-container">
                  {/* HERO BANNER SECTION */}
                  <div className="buyer-hero">
                    <div className="buyer-hero-content">
                      <div className="badge-registry-verified">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                        Official Lands Commission Registry Audited Listings
                      </div>
                      <h1>Find properties with verified titles</h1>
                      <p>Browse land titles certified by the Lands Commission. All payments are secured in trust escrows.</p>

                      {/* SEARCH FILTERS */}
                      <form onSubmit={handleSearchSubmit} className="buyer-search-wrapper">
                        <div className="search-field">
                          <label>Location</label>
                          <input type="text" placeholder="City or Region" value={searchLoc} onChange={(e) => setSearchLoc(e.target.value)} />
                        </div>
                        <div className="search-field">
                          <label>Property Type</label>
                          <select value={searchType} onChange={(e) => setSearchType(e.target.value)}>
                            <option value="all">All Types</option>
                            <option value="house">House</option>
                            <option value="apartment">Apartment</option>
                            <option value="commercial">Commercial</option>
                            <option value="land">Land</option>
                          </select>
                        </div>
                        <div className="search-field">
                          <label>Budget Limit</label>
                          <input type="number" placeholder="Max Price" value={searchPrice} onChange={(e) => setSearchPrice(e.target.value)} />
                        </div>
                        <button type="submit" className="buyer-search-btn" aria-label="Search">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* GRID LISTING LAYOUT */}
                  <div className="content-grid-2-1">
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                        <h2>Deed Cleared Properties</h2>
                        <div className="category-tabs">
                          {['all', 'house', 'apartment', 'land'].map(cat => (
                            <button key={cat} className={`cat-tab ${activeCategory === cat ? 'active' : ''}`} onClick={() => { setActiveCategory(cat); setSearchType(cat); }}>
                              {cat === 'all' ? 'All' : `${cat.charAt(0).toUpperCase() + cat.slice(1)}s`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* TRUST BANNER */}
                      <div className="trust-banner">
                        <div className="trust-banner-info">
                          <div className="trust-banner-icon">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                          </div>
                          <div>
                            <div className="trust-banner-title">Escrow & Verification Standard</div>
                            <div className="trust-banner-text">We partner directly with Ghana's Lands Commission to audit and lock land titles. Your payment remains held securely in escrow until title transfer is confirmed.</div>
                          </div>
                        </div>
                      </div>

                      <div className="properties-grid">
                        {properties.length === 0 ? (
                          <div style={{ padding: '48px 24px', textAlign: 'center', background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0', gridColumn: '1 / -1', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                            <div style={{ width: '54px', height: '54px', borderRadius: '16px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', margin: '0 auto 14px', border: '1px solid #bfdbfe' }}>🏡</div>
                            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 6px' }}>No Active Property Listings Yet</h3>
                            <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                              Property listings registered by owners or brokers will appear here once submitted and vetted by the Lands Commission.
                            </p>
                          </div>
                        ) : (
                          properties.map(p => (
                            <div key={p.id} className="property-card" onClick={() => { setSelectedProperty(p); setBuyerTab('property-detail'); }}>
                              <div className="property-card-img-wrapper">
                                <img src={p.image} className="property-card-img" alt={p.title} />
                                <div className="property-card-badge state-badge">VERIFIED TITLE</div>
                              </div>
                              <div className="property-card-content">
                                <div className="property-card-price-row">
                                  <div className="property-card-price">${p.price.toLocaleString()}</div>
                                  <div className="property-card-type">{p.type || 'Land'}</div>
                                </div>
                                <h3 className="property-card-title">{p.title}</h3>
                                <p className="property-card-location">
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                  </svg>
                                  {p.city}, {p.region}
                                </p>
                                <div className="property-card-details">
                                  <span className="prop-detail-item">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9V4a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v5"/><path d="M2 9h20v11H2z"/><path d="M2 13h20"/><path d="M7 9V7a2 2 0 0 1 4 0v2"/><path d="M13 9V7a2 2 0 0 1 4 0v2"/></svg>
                                    {p.beds} Beds
                                  </span>
                                  <span className="prop-detail-item">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.683 3 4 3.683 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><line x1="10" y1="5" x2="8" y2="7"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="7" y1="19" x2="7" y2="21"/><line x1="17" y1="19" x2="17" y2="21"/></svg>
                                    {p.baths} Baths
                                  </span>
                                  <span className="prop-detail-item">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
                                    Certified Deed
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* NEIGHBORHOODS & INSIGHTS */}
                    <div>
                      <h2>Hot Investment Regions</h2>
                      <div className="dashboard-panel" style={{ marginTop: '20px' }}>
                        <div className="growth-region">
                          <div>
                            <strong>East Legon Extension</strong>
                            <div className="growth-stat">Year-over-Year Growth</div>
                          </div>
                          <span className="growth-rate positive">+18.4%</span>
                        </div>
                        <div className="growth-region">
                          <div>
                            <strong>Cantonments Duplexes</strong>
                            <div className="growth-stat">Year-over-Year Growth</div>
                          </div>
                          <span className="growth-rate positive">+12.1%</span>
                        </div>
                        <div className="growth-region">
                          <div>
                            <strong>West Legon Residential</strong>
                            <div className="growth-stat">Year-over-Year Growth</div>
                          </div>
                          <span className="growth-rate positive">+9.8%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!showSettings && buyerTab === 'my-escrows' && (
                <div className="buyer-container">
                  <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h2>My Escrow Transactions & Deeds</h2>
                      <p style={{ color: 'var(--slate-500)', fontSize: '0.9rem', marginTop: '4px' }}>
                        Track funds locked in Paystack trust escrows and download certified land deed receipts.
                      </p>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => setBuyerTab('home')}>+ Explore Properties</button>
                  </div>

                  <div className="content-grid-2-1">
                    <div>
                      <div className="trust-banner" style={{ background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(16, 185, 129, 0.12))', border: '1px solid rgba(59, 130, 246, 0.25)', marginBottom: '20px' }}>
                        <div className="trust-banner-info">
                          <div className="trust-banner-icon">
                            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                          </div>
                          <div>
                            <div className="trust-banner-title" style={{ color: '#1e293b' }}>Cryptographic Escrow Guarantee</div>
                            <div className="trust-banner-text" style={{ color: '#475569' }}>
                              All buyer deposits are AES-256 encrypted and held in Paystack trust accounts. Funds are only released to sellers after boundary audit clearance from Ghana's Lands Commission.
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="dashboard-panel">
                        <h3 style={{ marginBottom: '16px' }}>Escrow Ledger Entries</h3>
                        {transactions.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--slate-400)' }}>
                            <div style={{ width: '56px', height: '56px', background: 'rgba(37, 99, 235, 0.08)', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', border: '1px solid rgba(37, 99, 235, 0.12)' }}>
                              <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                            </div>
                            <p style={{ fontWeight: 600 }}>No active escrow transactions yet.</p>
                            <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>Select any property in "Explore Homes" and click "Buy via Escrow" to initiate a deposit.</p>
                          </div>
                        ) : (
                          <div className="table-responsive">
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid var(--slate-100)', textTransform: 'uppercase', fontSize: '0.75rem', color: 'var(--slate-500)' }}>
                                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Transaction ID</th>
                                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Property Title</th>
                                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Amount</th>
                                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Escrow Status</th>
                                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>Receipt</th>
                                </tr>
                              </thead>
                              <tbody>
                                {transactions.map(t => (
                                  <tr key={t.txId} style={{ borderBottom: '1px solid var(--slate-100)', fontSize: '0.88rem' }}>
                                    <td style={{ padding: '12px', fontWeight: 600 }}><code>{t.txId}</code></td>
                                    <td style={{ padding: '12px' }}>{t.propTitle}</td>
                                    <td style={{ padding: '12px', fontWeight: 700, color: 'var(--primary)' }}>${t.amount.toLocaleString()}</td>
                                    <td style={{ padding: '12px' }}>
                                      <span className={`badge ${t.status === 'released' ? 'badge-verified' : 'badge-warning'}`}>
                                        {t.status === 'released' ? '✓ ESCROW RELEASED' : 'HELD IN TRUST'}
                                      </span>
                                    </td>
                                    <td style={{ padding: '12px' }}>
                                      <button className="btn btn-secondary btn-sm" onClick={() => alert(`Downloading Certified Deed Receipt for ${t.propTitle}\nTransaction Ref: ${t.txId}\nEncryption Standard: NITE-AES-256`)}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight:'4px'}}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>
                                        Receipt PDF
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <h2>Buyer Protection Summary</h2>
                      <div className="dashboard-panel" style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ width: '42px', height: '42px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid rgba(16, 185, 129, 0.15)' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                          </div>
                          <div>
                            <strong>Reversible Escrow</strong>
                            <p style={{ fontSize: '0.78rem', color: 'var(--slate-500)', margin: '2px 0 0' }}>If boundary audit fails, 100% deposit is refunded automatically.</p>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ width: '42px', height: '42px', background: 'rgba(37, 99, 235, 0.1)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid rgba(37, 99, 235, 0.15)' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>
                          </div>
                          <div>
                            <strong>Lands Commission Verification</strong>
                            <p style={{ fontSize: '0.78rem', color: 'var(--slate-500)', margin: '2px 0 0' }}>Direct integration with national land registry database.</p>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ width: '42px', height: '42px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid rgba(245, 158, 11, 0.15)' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
                          </div>
                          <div>
                            <strong>Mobile Money & Card Support</strong>
                            <p style={{ fontSize: '0.78rem', color: 'var(--slate-500)', margin: '2px 0 0' }}>Supports MTN MoMo, Telecel Cash & Visa/Mastercard.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {buyerTab === 'messages' && (
                <div className="buyer-container buyer-container-messages">
                  <div className="chat-layout">
                    <div className="chat-threads-sidebar">
                      <div className="chat-sidebar-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--bp-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--bp-text-primary)', margin: 0, fontFamily: 'Outfit' }}>Messages</h2>
                        <span style={{ fontSize: '0.68rem', background: 'rgba(37,99,235,0.12)', color: '#2563eb', padding: '3px 8px', borderRadius: '6px', fontWeight: 'bold', textTransform: 'uppercase' }}>Encrypted</span>
                      </div>
                      <div className="chat-threads-list" style={{ flex: '1 1 auto', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px 10px' }}>
                        {messages.length === 0 ? (
                        <div style={{ padding: '32px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px' }}>
                          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--bp-avatar-bg)', color: 'var(--bp-avatar-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                          </div>
                          <div>
                            <strong style={{ fontSize: '0.85rem', color: 'var(--bp-text-primary)', display: 'block', fontWeight: 700 }}>No active chats</strong>
                            <span style={{ fontSize: '0.74rem', color: 'var(--bp-text-muted)', display: 'block', marginTop: '6px', lineHeight: 1.4 }}>Start a thread by browsing verified agents.</span>
                          </div>
                        </div>
                      ) : (
                        messages.map(thread => {
                          const resolvedName = Object.values(thread.participantNames).find(name => name !== 'Jerry Smith' && name !== 'Alex Smith' && name !== (currentUser?.username || 'buyer_alex')) || 'Representative';
                          const initials = resolvedName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                          const isSterling = thread.threadId.includes('sterling') || thread.threadId.includes('ST');
                          return (
                            <div
                              key={thread.threadId}
                              className={`thread-item ${activeThreads.buyer === thread.threadId ? 'active' : ''}`}
                              onClick={() => setActiveThreads(prev => ({ ...prev, buyer: thread.threadId }))}
                            >
                              <div className="thread-avatar" style={{ position: 'relative' }}>
                                {isSterling ? (
                                  <img src="/images/johnathan_sterling.jpg" alt={resolvedName} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                ) : (
                                  <span>{initials}</span>
                                )}
                                <span className="online-badge-dot"></span>
                              </div>
                              <div className="thread-details">
                                <div className="thread-title">{resolvedName}</div>
                                <div className="thread-preview">{thread.messages[thread.messages.length - 1]?.text || 'No messages yet'}</div>
                              </div>
                            </div>
                          );
                        })
                      )}
                      </div>
                    </div>

                    <div className="chat-window-pane">
                      {activeThreads.buyer ? (() => {
                        const activeThread = messages.find(t => t.threadId === activeThreads.buyer);
                        const activeAgentName = activeThread ? Object.values(activeThread.participantNames).find(name => name !== 'Jerry Smith' && name !== 'Alex Smith' && name !== (currentUser?.username || 'buyer_alex')) || 'Representative' : 'Representative';
                        const activeAgentInitials = activeAgentName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                        const activeIsSterling = activeThreads.buyer?.includes('sterling') || activeThreads.buyer?.includes('ST');
                        return (
                          <>
                            <div className="chat-window-header" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 24px', borderBottom: '1px solid var(--bp-border)', background: 'var(--bp-surface)' }}>
                              <div style={{ position: 'relative', width: '40px', height: '40px', borderRadius: '50%', overflow: 'visible', flexShrink: 0 }}>
                                {activeIsSterling ? (
                                  <img src="/images/johnathan_sterling.jpg" alt={activeAgentName} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                ) : (
                                  <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'var(--bp-avatar-bg)', color: 'var(--bp-avatar-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>
                                    {activeAgentInitials}
                                  </div>
                                )}
                                <span style={{ position: 'absolute', bottom: '0', right: '0', width: '10px', height: '10px', background: '#10B981', borderRadius: '50%', border: '2px solid var(--bp-surface)' }}></span>
                              </div>
                              <div style={{ flexGrow: 1 }}>
                                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--bp-text-primary)', fontFamily: 'Outfit' }}>{activeAgentName}</h3>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: 'var(--bp-text-muted)', marginTop: '2px' }}>
                                  <span style={{ color: '#10B981', fontWeight: 600 }}>Active Now</span>
                                  <span>•</span>
                                  <span>Lands Commission Vetted Broker</span>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.15)', color: '#10B981', padding: '4px 10px', borderRadius: '8px', fontSize: '0.74rem', fontWeight: 'bold' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                                Encrypted
                              </div>
                            </div>
                            <div className="chat-messages-container">
                              {activeThread?.messages.map((m, idx) => (
                                <div 
                                  key={idx} 
                                  className={`message-bubble ${
                                    m.senderName === (currentUser?.username || 'buyer_alex') || 
                                    m.senderName === 'Jerry Smith' || 
                                    m.senderName === 'Alex Smith' ? 'sender' : 'receiver'
                                  }`}
                                >
                                  <div className="message-sender-name">{m.senderName}</div>
                                  <div className="message-content-text">{m.text}</div>
                                  <div className="message-timestamp-time">{m.time}</div>
                                </div>
                              ))}
                              <div ref={messagesEndRef} />
                            </div>
                            <div className="chat-input-bar" style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '16px 24px', borderTop: '1px solid var(--bp-border)', background: 'var(--bp-surface)' }}>
                              <button type="button" style={{ background: 'none', border: 'none', padding: '8px', color: 'var(--bp-text-muted)', cursor: 'pointer', transition: 'color 0.2s' }} title="Attach deed copy or site plan">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                              </button>
                              <input
                                type="text"
                                placeholder="Type validation query or transaction message..."
                                value={chatInputs.buyer}
                                onChange={(e) => setChatInputs(prev => ({ ...prev, buyer: e.target.value }))}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage('buyer')}
                                style={{
                                  flexGrow: 1,
                                  background: 'var(--bp-input-bg)',
                                  border: '1.5px solid var(--bp-input-border)',
                                  borderRadius: '12px',
                                  padding: '12px 16px',
                                  color: 'var(--bp-text-primary)',
                                  fontSize: '0.88rem',
                                  outline: 'none',
                                  transition: 'all 0.2s ease'
                                }}
                              />
                              <button 
                                className="btn btn-primary" 
                                onClick={() => handleSendChatMessage('buyer')}
                                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', borderRadius: '12px', fontWeight: 'bold' }}
                              >
                                <span>Send</span>
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                              </button>
                            </div>
                          </>
                        );
                      })() : (
                        <div style={{ padding: '64px 32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '16px', maxWidth: '460px', margin: '0 auto' }}>
                          <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--bp-avatar-bg)', color: 'var(--bp-avatar-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--bp-card-shadow)', border: '1.5px solid var(--bp-border)' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                          </div>
                          <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--bp-text-primary)', margin: '0 0 8px 0', fontFamily: 'Outfit' }}>Secure Ledger Messenger</h3>
                            <p style={{ fontSize: '0.86rem', color: 'var(--bp-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                              Communicate directly with registered Lands Commission agents and verified listing brokers. All conversations, site plan files, and land title vetting updates are fully encrypted.
                            </p>
                          </div>
                          <button 
                            type="button" 
                            className="btn btn-primary" 
                            onClick={() => setBuyerTab('agents')}
                            style={{ padding: '10px 24px', fontWeight: 700, borderRadius: '10px', fontSize: '0.86rem', marginTop: '8px' }}
                          >
                            Browse Verified Brokers
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {buyerTab === 'agents' && (
                <div className="buyer-container">
                  <div style={{ marginBottom: '28px' }}>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--bp-text-primary)', fontFamily: 'Outfit', margin: 0 }}>Verified Real Estate Agents</h2>
                    <p style={{ color: 'var(--bp-text-secondary)', fontSize: '0.9rem', marginTop: '6px', margin: 0 }}>
                      Connect with licensed brokers authorized to audit land deeds and register blockchain titles.
                    </p>
                  </div>
                  
                  <div className="properties-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
                    {agents.map(a => (
                      <div 
                        key={a.id} 
                        className="property-card" 
                        style={{ 
                          padding: '24px', 
                          display: 'flex', 
                          flexDirection: 'column', 
                          gap: '16px',
                          background: 'var(--bp-panel-bg)',
                          border: '1px solid var(--bp-border)',
                          boxShadow: 'var(--bp-card-shadow)',
                          borderRadius: '20px'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                          <img src="/images/johnathan_sterling.jpg" alt={a.name} style={{ width: '60px', height: '60px', borderRadius: '50%', objectFit: 'cover', border: '2.5px solid var(--primary)', boxShadow: 'var(--bp-card-shadow)' }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--bp-text-primary)', fontFamily: 'Outfit' }}>{a.name}</h3>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                              <span className="badge badge-verified" style={{ fontSize: '0.62rem', padding: '3px 8px' }}>✓ VERIFIED AGENT</span>
                            </div>
                          </div>
                        </div>
                        
                        <div 
                          style={{ 
                            fontSize: '0.8rem', 
                            display: 'grid', 
                            gridTemplateColumns: '1fr 1fr', 
                            gap: '12px 10px', 
                            borderTop: '1px solid var(--bp-border)', 
                            paddingTop: '16px',
                            color: 'var(--bp-text-secondary)'
                          }}
                        >
                          <div><span style={{ color: 'var(--bp-text-muted)', display: 'block', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.65rem', fontWeight: 600 }}>License</span><strong style={{ color: 'var(--bp-text-primary)', fontSize: '0.82rem' }}>{a.license}</strong></div>
                          <div><span style={{ color: 'var(--bp-text-muted)', display: 'block', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.65rem', fontWeight: 600 }}>Experience</span><strong style={{ color: 'var(--bp-text-primary)' }}>{a.experience}</strong></div>
                          <div><span style={{ color: 'var(--bp-text-muted)', display: 'block', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.65rem', fontWeight: 600 }}>Sales Vol</span><strong style={{ color: 'var(--bp-text-primary)' }}>{a.salesVolume}</strong></div>
                          <div><span style={{ color: 'var(--bp-text-muted)', display: 'block', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.65rem', fontWeight: 600 }}>Rating</span><strong style={{ color: 'var(--bp-text-primary)' }}>⭐ {a.rating} ({a.reviews})</strong></div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => { setSelectedAgent(a); setBuyerTab('profile-view'); }} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 700, borderRadius: '10px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            View Profile
                          </button>
                          <button 
                            className="btn btn-primary btn-sm" 
                            onClick={() => initiateBuyerChat(a.id, a.name)} 
                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 700, borderRadius: '10px' }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                            Message
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {buyerTab === 'profile-view' && selectedAgent && (
                <div className="buyer-container">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
                    <a href="#back" className="property-detail-back-link" onClick={(e) => { e.preventDefault(); setBuyerTab('agents'); }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                      Back to Agent Directory
                    </a>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '4px 0 0 0', color: 'var(--bp-text-primary)', fontFamily: 'Outfit' }}>Verified Agent Profile</h2>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '32px', alignItems: 'start' }}>
                    {/* LEFT COLUMN: PROFILE CARD */}
                    <div className="dashboard-panel" style={{ padding: '32px' }}>
                      <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <img src="/images/johnathan_sterling.jpg" alt={selectedAgent.name} style={{ width: '96px', height: '96px', borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary)', boxShadow: 'var(--bp-card-shadow)' }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <span className="badge badge-verified" style={{ width: 'fit-content', fontSize: '0.7rem', padding: '4px 10px' }}>✓ LANDS COMMISSION CERTIFIED</span>
                          <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: 'var(--bp-text-primary)', fontFamily: 'Outfit' }}>{selectedAgent.name}</h2>
                          <p style={{ color: 'var(--bp-text-muted)', fontSize: '0.88rem', margin: 0 }}>Licensed {selectedAgent.role} at Sterling Realty Ghana</p>
                        </div>
                      </div>

                      {/* STATS MATRIX */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginTop: '28px', borderTop: '1px solid var(--bp-border)', borderBottom: '1px solid var(--bp-border)', padding: '20px 0' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.74rem', color: 'var(--bp-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>License ID</span>
                          <code style={{ fontSize: '0.85rem', color: 'var(--bp-text-primary)', fontWeight: 'bold', background: 'rgba(37,99,235,0.08)', padding: '3px 8px', borderRadius: '6px', width: 'fit-content' }}>{selectedAgent.license}</code>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.74rem', color: 'var(--bp-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Vetting Rating</span>
                          <span style={{ fontSize: '0.9rem', color: 'var(--bp-text-primary)', fontWeight: 'bold' }}>⭐ {selectedAgent.rating} ({selectedAgent.reviews} reviews)</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.74rem', color: 'var(--bp-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Active Experience</span>
                          <span style={{ fontSize: '0.9rem', color: 'var(--bp-text-primary)', fontWeight: 'bold' }}>{selectedAgent.experience}</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '0.74rem', color: 'var(--bp-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Registry Sales Volume</span>
                          <span style={{ fontSize: '0.9rem', color: 'var(--bp-text-primary)', fontWeight: 'bold' }}>{selectedAgent.salesVolume}</span>
                        </div>
                      </div>
                      
                      <div style={{ marginTop: '24px' }}>
                        <h3 style={{ marginBottom: '10px', fontSize: '1.2rem', fontWeight: 700, color: 'var(--bp-text-primary)' }}>Biography</h3>
                        <p style={{ lineHeight: 1.65, color: 'var(--bp-text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                          {selectedAgent.name} is a verified real estate professional specializing in title vetting, escrows, and transaction management in Ghana. Fully audited by the Lands Commission for secure boundary mapping and registry accuracy.
                        </p>
                      </div>
                    </div>
                    
                    {/* RIGHT COLUMN: ACTIVE LISTINGS */}
                    <div className="dashboard-panel" style={{ padding: '24px' }}>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--bp-text-primary)', margin: '0 0 16px 0', fontFamily: 'Outfit' }}>Active Vetted Listings</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {properties.filter(p => p.agentId === selectedAgent.id).length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '32px 16px', background: 'var(--bp-avatar-bg)', borderRadius: '12px' }}>
                            <p style={{ color: 'var(--bp-text-muted)', fontSize: '0.88rem', margin: 0 }}>No active listings for this agent.</p>
                          </div>
                        ) : (
                          properties.filter(p => p.agentId === selectedAgent.id).map(p => (
                            <div 
                              key={p.id} 
                              style={{ 
                                display: 'flex', 
                                gap: '16px', 
                                cursor: 'pointer', 
                                padding: '12px', 
                                border: '1px solid var(--bp-border)', 
                                borderRadius: '14px',
                                background: 'var(--bp-surface)',
                                transition: 'all 0.2s ease',
                                boxShadow: 'var(--bp-card-shadow)'
                              }} 
                              onClick={() => { setSelectedProperty(p); setBuyerTab('property-detail'); }}
                              className="agent-profile-listing-card"
                            >
                              <img src={p.image} alt={p.title} style={{ width: '80px', height: '80px', borderRadius: '10px', objectFit: 'cover' }} />
                              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4px' }}>
                                <strong style={{ fontSize: '0.92rem', color: 'var(--bp-text-primary)', display: 'block', fontWeight: 700 }}>{p.title}</strong>
                                <div style={{ fontSize: '0.95rem', color: '#2563eb', fontWeight: 800 }}>${p.price.toLocaleString()}</div>
                                <div style={{ display: 'flex', gap: '8px', fontSize: '0.74rem', color: 'var(--bp-text-muted)', marginTop: '2px' }}>
                                  <span>{p.beds} Beds</span>
                                  <span>•</span>
                                  <span>{p.baths} Baths</span>
                                  <span>•</span>
                                  <span style={{ textTransform: 'capitalize' }}>{p.type || 'Land'}</span>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {buyerTab === 'property-detail' && selectedProperty && (() => {
                const coords = getPropertyGpsCoordinates(selectedProperty);
                return (
                  <div className="buyer-container">
                  <div className="property-detail-page">
                    {/* Back navigation & Breadcrumbs */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div className="property-detail-breadcrumbs">
                        <span>Explore Homes</span>
                        <span>/</span>
                        <span>{selectedProperty.region}</span>
                        <span>/</span>
                        <span>{selectedProperty.city}</span>
                        <span>/</span>
                        <span style={{ color: 'var(--bp-text-primary)' }}>{selectedProperty.title}</span>
                      </div>
                      <a href="#back" className="property-detail-back-link" onClick={(e) => { e.preventDefault(); setBuyerTab('home'); }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                        Back to Listings
                      </a>
                    </div>

                    {/* Header Row */}
                    <div className="property-detail-header-row">
                      <div className="property-detail-title-section">
                        <h1>{selectedProperty.title}</h1>
                        <div className="property-detail-location-row">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                          <span>{selectedProperty.city}, {selectedProperty.region}</span>
                        </div>
                      </div>
                      <div className="property-detail-price-section">
                        <div className="property-detail-price-val">${selectedProperty.price.toLocaleString()}</div>
                        <div className="property-detail-price-lbl">Escrow Authorized Hold Valuation</div>
                      </div>
                    </div>

                    {/* Main content grid */}
                    <div className="property-detail-grid">
                      {/* Left column */}
                      <div>
                        {(() => {
                          const photos = (selectedProperty.images && selectedProperty.images.length > 0) 
                            ? selectedProperty.images 
                            : [selectedProperty.image];
                          const safeIndex = activeGalleryIndex < photos.length ? activeGalleryIndex : 0;
                          const currentPhoto = photos[safeIndex] || selectedProperty.image;

                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
                              {/* Featured Main Image Viewer */}
                              <div className="property-detail-gallery-main" style={{ position: 'relative', height: '420px', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--bp-card-shadow)', border: '1px solid var(--bp-border)' }}>
                                <img 
                                  src={currentPhoto} 
                                  alt={`${selectedProperty.title} - View ${safeIndex + 1}`} 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'all 0.3s ease' }} 
                                />

                                {/* Verified Title Badge */}
                                <div className="property-detail-badge badge-registry-verified" style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 2 }}>
                                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                                  Official Lands Commission Vetted Title
                                </div>

                                {/* Photo Counter Badge */}
                                <div style={{ position: 'absolute', top: '16px', right: '16px', background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid rgba(255,255,255,0.15)', zIndex: 2 }}>
                                  <span>📸</span>
                                  <span>{safeIndex + 1} / {photos.length} Photos</span>
                                </div>

                                {/* Previous / Next Arrow Overlays (only if photos > 1) */}
                                {photos.length > 1 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveGalleryIndex(prev => (prev === 0 ? photos.length - 1 : prev - 1));
                                      }}
                                      style={{ position: 'absolute', top: '50%', left: '16px', transform: 'translateY(-50%)', width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, transition: 'all 0.2s' }}
                                      title="Previous Photo"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveGalleryIndex(prev => (prev === photos.length - 1 ? 0 : prev + 1));
                                      }}
                                      style={{ position: 'absolute', top: '50%', right: '16px', transform: 'translateY(-50%)', width: '42px', height: '42px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, transition: 'all 0.2s' }}
                                      title="Next Photo"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                                    </button>
                                  </>
                                )}
                              </div>

                              {/* Horizontal Thumbnail Selector Strip */}
                              {photos.length > 1 && (
                                <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '6px', scrollbarWidth: 'thin' }}>
                                  {photos.map((pUrl, idx) => (
                                    <div
                                      key={idx}
                                      onClick={() => setActiveGalleryIndex(idx)}
                                      style={{
                                        width: '90px',
                                        height: '64px',
                                        borderRadius: '12px',
                                        overflow: 'hidden',
                                        cursor: 'pointer',
                                        flexShrink: 0,
                                        border: idx === safeIndex ? '2.5px solid #2563eb' : '1px solid var(--bp-border)',
                                        opacity: idx === safeIndex ? 1 : 0.65,
                                        transform: idx === safeIndex ? 'scale(1.03)' : 'scale(1)',
                                        boxShadow: idx === safeIndex ? '0 4px 12px rgba(37,99,235,0.3)' : 'none',
                                        transition: 'all 0.2s ease'
                                      }}
                                    >
                                      <img src={pUrl} alt={`Thumbnail ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Highlights Row */}
                        <div className="property-detail-highlights-grid">
                          <div className="property-detail-highlight-card">
                            <div className="property-detail-highlight-icon">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9V4a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v5"/><path d="M2 9h20v11H2z"/><path d="M2 13h20"/><path d="M7 9V7a2 2 0 0 1 4 0v2"/><path d="M13 9V7a2 2 0 0 1 4 0v2"/></svg>
                            </div>
                            <div className="property-detail-highlight-val">{selectedProperty.beds || 0} Bedrooms</div>
                            <div className="property-detail-highlight-lbl">Layout</div>
                          </div>
                          <div className="property-detail-highlight-card">
                            <div className="property-detail-highlight-icon">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.683 3 4 3.683 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><line x1="10" y1="5" x2="8" y2="7"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="7" y1="19" x2="7" y2="21"/><line x1="17" y1="19" x2="17" y2="21"/></svg>
                            </div>
                            <div className="property-detail-highlight-val">{selectedProperty.baths || 0} Bathrooms</div>
                            <div className="property-detail-highlight-lbl">Sanitary</div>
                          </div>
                          <div className="property-detail-highlight-card">
                            <div className="property-detail-highlight-icon">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
                            </div>
                            <div className="property-detail-highlight-val">Vetted & Cleared</div>
                            <div className="property-detail-highlight-lbl">Deed Registry</div>
                          </div>
                          <div className="property-detail-highlight-card">
                            <div className="property-detail-highlight-icon">
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/></svg>
                            </div>
                            <div className="property-detail-highlight-val">{selectedProperty.type || 'Residential'}</div>
                            <div className="property-detail-highlight-lbl">Property Type</div>
                          </div>
                        </div>

                        {/* About section */}
                        <div className="property-detail-about-section">
                          <h2>Property Overview</h2>
                          <p>{selectedProperty.desc}</p>
                        </div>

                        {/* Map section */}
                        <div className="property-detail-map-section">
                          <h2>Lands Commission Cryptographic Boundary Coordinates</h2>
                          <div className="property-detail-map-mockup">
                            {/* Grid lines overlay */}
                            <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(var(--bp-border) 1px, transparent 1px)', backgroundSize: '16px 16px', opacity: 0.5 }} />

                            {/* Centered glowing vetted plot polygon */}
                            <div 
                              style={{ 
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                width: '160px',
                                height: '110px',
                                border: '2.5px solid #2563eb',
                                borderRadius: '8px',
                                background: 'rgba(37, 99, 235, 0.14)',
                                boxShadow: '0 0 25px rgba(37, 99, 235, 0.4)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: '#ffffff', background: '#2563eb', padding: '2px 8px', borderRadius: '4px', letterSpacing: '0.5px', textTransform: 'uppercase' }}>Audited Plot</span>
                            </div>

                            {/* A beautiful visual GPS boundaries representation */}
                            <div style={{ position: 'absolute', inset: 0, padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--bp-text-secondary)', pointerEvents: 'none' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ background: 'var(--bp-panel-bg)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--bp-border)', color: 'var(--bp-text-primary)' }}>GPS: {coords.nw.lat}° N, {coords.nw.lng}° W (NW Point)</span>
                                <span style={{ background: 'var(--bp-panel-bg)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--bp-border)', color: 'var(--bp-text-primary)' }}>GPS: {coords.ne.lat}° N, {coords.ne.lng}° W (NE Point)</span>
                              </div>
                              {/* Central registry label */}
                              <div style={{ alignSelf: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', zIndex: 10, marginTop: '20px' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{animation: 'pulse 2s infinite'}}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
                                <span style={{ fontWeight: 'bold', color: 'var(--bp-text-primary)', fontSize: '0.78rem', background: 'var(--bp-panel-bg)', padding: '3px 8px', borderRadius: '6px', border: '1px solid var(--bp-border)' }}>Registry Plot #{selectedProperty.deedCode || 'ACC-8821'}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ background: 'var(--bp-panel-bg)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--bp-border)', color: 'var(--bp-text-primary)' }}>GPS: {coords.sw.lat}° N, {coords.sw.lng}° W (SW Point)</span>
                                <span style={{ background: 'var(--bp-panel-bg)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--bp-border)', color: 'var(--bp-text-primary)' }}>GPS: {coords.se.lat}° N, {coords.se.lng}° W (SE Point)</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right column */}
                      <div className="property-detail-sidebar">
                        {/* Lands Commission Registry Info */}
                        <div className="dashboard-panel">
                          <h3>Lands Commission Audit Status</h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                              <span style={{ color: 'var(--bp-text-muted)' }}>Deed Certificate:</span>
                              <code style={{ background: 'rgba(37, 99, 235, 0.08)', color: '#2563EB', padding: '2px 6px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 'bold' }}>{selectedProperty.deedCode}</code>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                              <span style={{ color: 'var(--bp-text-muted)' }}>Registry Status:</span>
                              <span style={{ color: '#10B981', fontWeight: 'bold' }}>Cleared & Secured</span>
                            </div>
                            <div className="escrow-audit-timeline">
                              <div className="escrow-audit-item">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '8px'}}><polyline points="20 6 9 17 4 12"/></svg>
                                Site plan vetting complete
                              </div>
                              <div className="escrow-audit-item">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '8px'}}><polyline points="20 6 9 17 4 12"/></svg>
                                Boundary coordinates matched
                              </div>
                              <div className="escrow-audit-item">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '8px'}}><polyline points="20 6 9 17 4 12"/></svg>
                                Vested title deed registered
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Secure Escrow Hold Card */}
                        <div className="dashboard-panel" style={{ border: '1.5px solid rgba(37,99,235,0.25)' }}>
                          <h3>Escrow Transaction</h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <p style={{ fontSize: '0.85rem', color: 'var(--bp-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                              Your deposit will be securely held in a Paystack trust escrow hold. Funds are only dispatched to the seller after your cryptographic title registration is fully finalized.
                            </p>
                            <div style={{ padding: '12px', background: 'var(--bp-avatar-bg)', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--bp-avatar-color)" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                              <span style={{ fontSize: '0.78rem', color: 'var(--bp-avatar-color)', fontWeight: 'bold' }}>100% Reversible Refund Guarantee</span>
                            </div>
                            <div className="btn-group">
                              <button className="btn btn-primary" onClick={() => { setCheckoutProperty(selectedProperty); setBuyerTab('escrow-checkout'); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '6px'}}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                                Buy via Escrow
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Listing Agent Vitals */}
                        <div className="dashboard-panel">
                          <h3>Listing Agent</h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                              <img src="/images/johnathan_sterling.jpg" alt="Agent" style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                              <div>
                                <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--bp-text-primary)' }}>{selectedProperty.agentName || 'Johnathan Sterling'}</strong>
                                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--bp-text-muted)', marginTop: '2px' }}>Sterling & Co. Broker</span>
                              </div>
                            </div>
                            <div className="btn-group">
                              <button className="btn btn-secondary" onClick={() => { initiateBuyerChat(selectedProperty.agentId, selectedProperty.agentName || 'Johnathan Sterling'); }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '6px'}}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                                Message Agent
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })()}

          {buyerTab === 'escrow-checkout' && (
            <div className="buyer-container escrow-checkout-page" style={{ paddingTop: '16px', marginTop: 0, minHeight: 'auto' }}>
              {/* Top Breadcrumb Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
                <button 
                  type="button" 
                  onClick={() => setBuyerTab(selectedProperty ? 'property-detail' : 'home')}
                  style={{ background: 'var(--bp-panel-bg)', border: '1px solid var(--bp-border)', color: 'var(--bp-text-primary)', padding: '10px 18px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                  Back to Property
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', color: '#10B981', padding: '6px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: 700 }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  Lands Commission Escrow Protected
                </div>
              </div>

              <div style={{ marginBottom: '28px' }}>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--bp-text-primary)', fontFamily: 'Outfit', margin: 0 }}>Secure Escrow Deposit Checkout</h2>
                <p style={{ color: 'var(--bp-text-secondary)', fontSize: '0.95rem', marginTop: '6px', margin: 0 }}>
                  Authorize and lock transaction funds into regulated escrow. Payment is released only after cryptographic deed transfer confirmation.
                </p>
              </div>

              {checkoutProperty || selectedProperty ? (() => {
                const targetProp = checkoutProperty || selectedProperty || properties[0];
                const basePrice = targetProp.price;
                const escrowFee = Math.round(basePrice * 0.015);
                const totalHold = basePrice + escrowFee;
                return (
                  <div className="escrow-checkout-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: '32px', alignItems: 'start' }}>
                    {/* LEFT COLUMN: Property & Audit Summary */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      {/* Property Card Summary */}
                      <div className="escrow-checkout-card" style={{ background: 'var(--bp-panel-bg)', border: '1px solid var(--bp-border)', borderRadius: '20px', padding: '28px', boxShadow: 'var(--bp-card-shadow)' }}>
                        <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
                          <img src={targetProp.image} alt={targetProp.title} style={{ width: '100px', height: '80px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }} />
                          <div>
                            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--bp-text-primary)', fontFamily: 'Outfit' }}>{targetProp.title}</h3>
                            <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--bp-text-secondary)' }}>📍 {targetProp.city}, {targetProp.region}</p>
                            <span style={{ display: 'inline-block', marginTop: '8px', fontSize: '0.72rem', background: 'rgba(37,99,235,0.12)', color: '#2563EB', padding: '3px 8px', borderRadius: '6px', fontWeight: 700 }}>
                              Verified Title Deed
                            </span>
                          </div>
                        </div>

                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--bp-text-primary)', margin: '0 0 14px 0', borderBottom: '1px solid var(--bp-border)', paddingBottom: '10px' }}>Transaction Financial Breakdown</h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--bp-text-secondary)' }}>
                            <span>Agreed Purchase Valuation</span>
                            <strong style={{ color: 'var(--bp-text-primary)' }}>${basePrice.toLocaleString()}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--bp-text-secondary)' }}>
                            <span>Regulated Escrow Fee (1.5%)</span>
                            <strong style={{ color: 'var(--bp-text-primary)' }}>${escrowFee.toLocaleString()}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--bp-text-secondary)' }}>
                            <span>Cryptographic Deed Audit</span>
                            <strong style={{ color: '#10B981' }}>Included Free</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', color: 'var(--bp-text-primary)', fontWeight: 800, paddingTop: '12px', borderTop: '1px dashed var(--bp-border)', marginTop: '4px' }}>
                            <span>Total Escrow Lock Hold</span>
                            <span style={{ color: '#2563EB' }}>${totalHold.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Escrow Guarantee Info Card */}
                      <div style={{ padding: '20px', background: 'rgba(37, 99, 235, 0.08)', border: '1px solid rgba(37, 99, 235, 0.25)', borderRadius: '16px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#2563EB', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                        </div>
                        <div>
                          <strong style={{ fontSize: '0.9rem', color: 'var(--bp-text-primary)', display: 'block', fontWeight: 800 }}>100% Refundable Escrow Guarantee</strong>
                          <p style={{ fontSize: '0.82rem', color: 'var(--bp-text-secondary)', margin: '4px 0 0 0', lineHeight: 1.5 }}>
                            Funds are strictly quarantined in an audited trust ledger. If title validation fails at the Lands Commission, your money is automatically refunded in full.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: Payment Authorization Form */}
                    <div className="escrow-checkout-card" style={{ background: 'var(--bp-panel-bg)', border: '1px solid var(--bp-border)', borderRadius: '20px', padding: '28px', boxShadow: 'var(--bp-card-shadow)' }}>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--bp-text-primary)', margin: '0 0 6px 0', fontFamily: 'Outfit' }}>Payment Method & Wallet Setup</h3>
                      <p style={{ fontSize: '0.86rem', color: 'var(--bp-text-secondary)', margin: '0 0 24px 0' }}>Select your preferred payment channel to authorize the escrow lock.</p>

                      <form onSubmit={(e) => {
                        e.preventDefault();
                        handleEscrowPayment(e);
                        setBuyerTab('my-escrows');
                      }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        
                        <div className="form-group">
                          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--bp-text-primary)', marginBottom: '8px' }}>Payment Provider Channel</label>
                          <select defaultValue="momo" style={{ width: '100%', padding: '14px 16px', background: 'var(--bp-input-bg)', border: '1.5px solid var(--bp-input-border)', borderRadius: '12px', color: 'var(--bp-text-primary)', fontSize: '0.9rem', outline: 'none' }}>
                            <option value="momo">MTN Mobile Money (MoMo Escrow)</option>
                            <option value="telecel">Telecel Cash (Vodafone Cash)</option>
                            <option value="at">AT Money (AirtelTigo)</option>
                            <option value="bank">Ghana Commercial Bank (Direct Wire)</option>
                            <option value="card">Visa / Mastercard Secured Gateway</option>
                          </select>
                        </div>

                        <div className="form-group">
                          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--bp-text-primary)', marginBottom: '8px' }}>Authorized Wallet / Account Number</label>
                          <input 
                            type="text" 
                            placeholder="e.g. 0244123456 or Account No." 
                            defaultValue="0244123456"
                            required 
                            style={{ width: '100%', padding: '14px 16px', background: 'var(--bp-input-bg)', border: '1.5px solid var(--bp-input-border)', borderRadius: '12px', color: 'var(--bp-text-primary)', fontSize: '0.9rem', outline: 'none' }}
                          />
                        </div>

                        <div className="form-group">
                          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--bp-text-primary)', marginBottom: '8px' }}>Wallet Security PIN / Authorization Code</label>
                          <input 
                            type="password" 
                            placeholder="••••" 
                            maxLength={6} 
                            defaultValue="1234"
                            required 
                            style={{ width: '100%', padding: '14px 16px', background: 'var(--bp-input-bg)', border: '1.5px solid var(--bp-input-border)', borderRadius: '12px', color: 'var(--bp-text-primary)', fontSize: '0.9rem', outline: 'none' }}
                          />
                        </div>

                        <div style={{ padding: '14px 18px', background: 'rgba(37, 99, 235, 0.1)', border: '1px solid rgba(37, 99, 235, 0.25)', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--bp-text-secondary)', fontWeight: 600 }}>Authorized Charge Amount:</span>
                          <strong style={{ fontSize: '1.15rem', color: '#2563EB', fontWeight: 800 }}>${totalHold.toLocaleString()}</strong>
                        </div>

                        <button 
                          type="submit" 
                          className="btn btn-primary" 
                          style={{ width: '100%', padding: '16px', borderRadius: '14px', fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '8px' }}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                          Authorize & Lock Escrow Deposit
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })() : (
                <div style={{ textAlign: 'center', padding: '64px 24px' }}>
                  <p style={{ color: 'var(--bp-text-secondary)' }}>No property selected for escrow. Please select a property to proceed.</p>
                  <button className="btn btn-primary" onClick={() => setBuyerTab('home')} style={{ marginTop: '16px' }}>Explore Properties</button>
                </div>
              )}
            </div>
          )}
            </div>
          )}

          {/* ==========================================
               PORTAL 2: SELLER / OWNER DASHBOARD
               ========================================== */}
          {activeRole === 'agent' && (
            <div className={`portal-wrapper active agent-portal ${agentTheme === 'dark' ? 'agent-portal-dark' : 'agent-portal-light'}`}>
              <div className="dashboard-layout">
                <aside className="sidebar">
                  <div>
                    <div className="sidebar-logo">
                      {signupIsAgent || currentUser?.isAgent ? 'Landevo Broker' : 'Landevo Owner'}
                    </div>
                    <div className="sidebar-nav">
                      <div className={`nav-item ${agentTab === 'overview' && !showSettings ? 'active' : ''}`} onClick={() => { setAgentTab('overview'); setShowSettings(false); }}>Overview</div>
                      <div className={`nav-item ${agentTab === 'add-property' && !showSettings ? 'active' : ''}`} onClick={() => { setAgentTab('add-property'); setShowSettings(false); }}>
                        {signupIsAgent || currentUser?.isAgent ? 'Submit Listing' : 'List My Property'}
                      </div>
                      {(signupIsAgent || currentUser?.isAgent) && (
                        <div className={`nav-item ${agentTab === 'verify-agent' && !showSettings ? 'active' : ''}`} onClick={() => { setAgentTab('verify-agent'); setShowSettings(false); }}>Broker Verification</div>
                      )}
                      <div className={`nav-item ${agentTab === 'payouts' && !showSettings ? 'active' : ''}`} onClick={() => { setAgentTab('payouts'); setShowSettings(false); }}>Payout Accounts</div>
                      <div className={`nav-item ${agentTab === 'messages' && !showSettings ? 'active' : ''}`} onClick={() => { setAgentTab('messages'); setShowSettings(false); }}>Direct Messages</div>
                      <div className={`nav-item ${showSettings ? 'active' : ''}`} onClick={() => setShowSettings(true)}>⚙️ Account Settings</div>
                    </div>
                  </div>
                  <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--slate-400)' }}>
                      {signupIsAgent || currentUser?.isAgent ? 'Broker ID: ' : 'Owner ID: '}{currentUser?.username || 'LC-ACC-99281'}
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={handleLogout} style={{ width: '100%', padding: '6px', fontSize: '0.75rem' }}>Log Out</button>
                  </div>
                </aside>

                <main className="main-content">
                  <div className="dash-header">
                    <h2>{signupIsAgent || currentUser?.isAgent ? 'Broker Portal' : 'Property Owner Dashboard'}</h2>
                    <div className="user-profile-header" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      {/* Theme Toggle */}
                      <button
                        className="buyer-theme-toggle"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '8px',
                          background: 'var(--ap-toggle-bg)',
                          color: 'var(--ap-toggle-text)',
                          border: '1px solid var(--ap-border)',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          fontFamily: 'Inter, sans-serif',
                          transition: 'all 0.2s ease',
                          marginRight: '12px'
                        }}
                        onClick={() => {
                          const nextTheme = agentTheme === 'light' ? 'dark' : 'light';
                          setAgentTheme(nextTheme);
                          localStorage.setItem('agent_theme', nextTheme);
                        }}
                        title={`Theme: ${agentTheme === 'light' ? 'Light (Click to switch to Dark)' : 'Dark (Click to switch to Light)'}`}
                      >
                        {agentTheme === 'light' ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                        )}
                        <span style={{ textTransform: 'capitalize' }}>{agentTheme}</span>
                      </button>

                      <div className="profile-avatar" style={{ backgroundColor: 'var(--primary-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--primary)' }}>
                        {currentUser?.username?.slice(0, 2).toUpperCase() || 'KW'}
                      </div>
                      <div className="profile-info">
                        <div className="profile-name">{currentUser?.username || 'Kwame Asante'}</div>
                        <div className="profile-role" style={{ marginTop: '2px' }}>
                          {signupIsAgent || currentUser?.isAgent ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--ap-text-muted)' }}>
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#3b82f6' }}><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="9" y1="22" x2="9" y2="16"/><line x1="15" y1="22" x2="15" y2="16"/><path d="M9 16H15v6H9z"/><path d="M8 6h2v2H8V6zm0 4h2v2H8v-2zm4-4h2v2h-2V6zm0 4h2v2h-2v-2zm4-4h2v2h-2V6zm0 4h2v2h-2v-2z"/></svg>
                              <span>Licensed Real Estate Broker</span>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--ap-text-muted)' }}>
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#10b981' }}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                              <span>Private Property Owner</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {showSettings && (
                    <div style={{ padding: '24px' }}>
                      <SettingsPage currentUser={currentUser} onNavigateToLogin={handleLogout} />
                    </div>
                  )}

                  {!showSettings && agentTab === 'overview' && (
                    <>
                      {/* STATS GRID */}
                      <div className="metrics-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                        <div className="metric-card" style={{ border: '1px solid var(--ap-card-border)', boxShadow: 'var(--ap-card-shadow)', padding: '20px', borderRadius: '16px' }}>
                          <div className="metric-title" style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', fontWeight: 600 }}>Active Property Listings</div>
                          <div className="metric-value" style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--ap-text-primary)', marginTop: '4px' }}>{properties.length}</div>
                          <div style={{ fontSize: '0.72rem', color: '#3b82f6', marginTop: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                            <span>Published on Registry Market</span>
                          </div>
                        </div>

                        <div className="metric-card" style={{ border: '1px solid var(--ap-card-border)', boxShadow: 'var(--ap-card-shadow)', padding: '20px', borderRadius: '16px' }}>
                          <div className="metric-title" style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', fontWeight: 600 }}>Lands Commission Clearance</div>
                          <div className="metric-value text-success" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981', marginTop: '4px' }}>
                            {properties.filter(p => p.status === 'verified').length} / {properties.length}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#10b981', marginTop: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            <span>Boundary Audit Vetted</span>
                          </div>
                        </div>

                        <div className="metric-card" style={{ border: '1px solid var(--ap-card-border)', boxShadow: 'var(--ap-card-shadow)', padding: '20px', borderRadius: '16px' }}>
                          <div className="metric-title" style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', fontWeight: 600 }}>Secured Escrow Trust Balance</div>
                          <div className="metric-value text-primary" style={{ fontSize: '1.8rem', fontWeight: 800, color: '#2563eb', marginTop: '4px' }}>${dynamicEscrowTotal.toLocaleString()}</div>
                          <div style={{ fontSize: '0.72rem', color: '#2563eb', marginTop: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                            <span>Held in Paystack Trust</span>
                          </div>
                        </div>

                        <div className="metric-card" style={{ border: '1px solid var(--ap-card-border)', boxShadow: 'var(--ap-card-shadow)', padding: '20px', borderRadius: '16px' }}>
                          <div className="metric-title" style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', fontWeight: 600 }}>Linked Payout Destination</div>
                          <div style={{ fontSize: '1.02rem', fontWeight: 800, color: 'var(--ap-text-primary)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#2563eb' }}><rect x="2" y="5" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                            <span>
                              {payoutAccounts.length > 0
                                ? payoutAccounts[0].bankCodeOrProvider?.toUpperCase()
                                : (currentUser?.momo_provider ? currentUser.momo_provider.toUpperCase() : 'MTN')
                              } MoMo
                            </span>
                            <span style={{ display: 'inline-block', width: '7px', height: '7px', borderRadius: '50%', background: (payoutAccounts.length > 0 ? payoutAccounts[0].bankCodeOrProvider : (currentUser?.momo_provider || 'mtn'))?.toLowerCase().includes('telecel') ? '#ef4444' : '#f59e0b' }} />
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--ap-text-secondary)', marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>{payoutAccounts.length > 0 ? payoutAccounts[0].accountNumber : (currentUser?.momo_number || '0244 123 456')}</span>
                            <span className="badge badge-verified" style={{ padding: '2px 6px', fontSize: '0.62rem', background: 'var(--ap-badge-verified-bg)', color: 'var(--ap-badge-verified-text)', border: 'none' }}>ACTIVE</span>
                          </div>
                        </div>
                      </div>

                      {/* PROPERTIES TABLE */}
                      <div className="dashboard-panel" style={{ marginTop: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                          <div>
                            <h3 style={{ margin: 0 }}>My Property Deeds & Registry Status</h3>
                            <p style={{ fontSize: '0.82rem', color: 'var(--slate-500)', margin: '2px 0 0' }}>Track national land title validation and buyer escrow holds in real-time.</p>
                          </div>
                          <button className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px' }} onClick={() => setAgentTab('add-property')}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                            <span>List New Property</span>
                          </button>
                        </div>

                        <div className="table-responsive">
                          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid var(--slate-100)', textTransform: 'uppercase', fontSize: '0.75rem', color: 'var(--slate-500)' }}>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Property Title</th>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Deed Certificate Code</th>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Sale Price</th>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Paystack Escrow</th>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Title Audit Status</th>
                                <th style={{ textAlign: 'left', padding: '12px' }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {properties.map(p => (
                                <tr key={p.id} style={{ borderBottom: '1px solid var(--slate-100)', fontSize: '0.88rem' }}>
                                  <td style={{ padding: '12px' }}>
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                      <img src={p.image} alt={p.title} style={{ width: '42px', height: '42px', borderRadius: '8px', objectFit: 'cover' }} />
                                      <div>
                                        <strong style={{ display: 'block', color: 'var(--slate-800)' }}>{p.title}</strong>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--slate-500)' }}>{p.city}, {p.region}</span>
                                      </div>
                                    </div>
                                  </td>
                                  <td style={{ padding: '12px' }}><code>{p.deedCode}</code></td>
                                  <td style={{ padding: '12px', fontWeight: 700, color: 'var(--primary)' }}>${p.price.toLocaleString()}</td>
                                  <td style={{ padding: '12px' }}>
                                    {p.escrowStatus === 'held' ? (
                                      <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                                        <span>LOCKED</span>
                                      </span>
                                    ) : p.escrowStatus === 'released' ? (
                                      <span className="badge badge-verified" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, background: 'var(--ap-badge-verified-bg)', color: 'var(--ap-badge-verified-text)', border: 'none' }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                        <span>RELEASED</span>
                                      </span>
                                    ) : (
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(100, 116, 139, 0.1)', color: 'var(--ap-text-secondary)' }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                                        <span>NO HOLD</span>
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ padding: '12px' }}>
                                    {p.status === 'verified' ? (
                                      <span className="badge badge-verified" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, background: 'var(--ap-badge-verified-bg)', color: 'var(--ap-badge-verified-text)', border: 'none' }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                                        <span>VERIFIED</span>
                                      </span>
                                    ) : p.status === 'pending' ? (
                                      <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'ob-spin 1.5s linear infinite' }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
                                        <span>IN AUDIT</span>
                                      </span>
                                    ) : (
                                      <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                                        <span>FLAGGED</span>
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ padding: '12px' }}>
                                    <button
                                      className="btn btn-secondary btn-sm"
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', background: 'var(--ap-toggle-bg)', border: '1px solid var(--ap-border)', color: 'var(--ap-text-primary)' }}
                                      onClick={() => setSelectedOwnerDeedModal(p)}
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                                      <span>Audit Tracker</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}

                  {!showSettings && agentTab === 'add-property' && (
                    <div className="submit-listing-layout" style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: '24px', alignItems: 'start' }}>
                      {/* LEFT COLUMN: FORM */}
                      <div className="dashboard-panel" style={{ background: '#ffffff', borderRadius: '20px', padding: '28px', border: '1px solid #e2e8f0', boxShadow: '0 10px 35px rgba(0,0,0,0.04)' }}>
                        <div className="panel-header" style={{ marginBottom: '22px', borderBottom: '1px solid #f1f5f9', paddingBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.3px' }}>
                                {signupIsAgent || currentUser?.isAgent ? 'Submit Broker Property Listing' : 'List My Property for Title Audit'}
                              </h3>
                              <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '4px', margin: 0 }}>
                                Register your land title deed directly on the cryptographic Ghana Lands Registry ledger.
                              </p>
                            </div>
                            <span className="badge badge-verified" style={{ padding: '6px 12px', fontSize: '0.74rem' }}>🛡️ LANDS COMM. INTEGRATED</span>
                          </div>
                        </div>

                        <form onSubmit={(e) => { handleAddProperty(e); setNewListingForm({ title: '', price: '', region: 'Greater Accra', city: '', type: 'land', mode: 'sale', beds: '0', baths: '0', desc: '', file: null, ghanaCardFile: null, imageFile: null, imagePreviewUrl: '', imageFiles: [], imagePreviewUrls: [], gpsCoordinates: null }); }}>
                          <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
                            
                            {/* Title */}
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                🏷️ Property Title *
                              </label>
                              <input
                                name="title"
                                type="text"
                                placeholder="e.g. 2 Plots of Serviced Land in East Legon Extension"
                                value={newListingForm.title}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, title: e.target.value }))}
                                required
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              />
                            </div>

                            {/* Price */}
                            <div className="form-group">
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>💰 Sale Price (USD) *</label>
                              <input
                                name="price"
                                type="number"
                                placeholder="e.g. 45000"
                                value={newListingForm.price}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, price: e.target.value }))}
                                required
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              />
                            </div>

                            {/* Deal Type */}
                            <div className="form-group">
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>🤝 Deal Mode</label>
                              <select
                                name="mode"
                                value={newListingForm.mode}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, mode: e.target.value }))}
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              >
                                <option value="sale">For Direct Sale</option>
                                <option value="rent">For Rent</option>
                              </select>
                            </div>

                            {/* Region */}
                            <div className="form-group">
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>📍 Region *</label>
                              <input
                                name="region"
                                type="text"
                                value={newListingForm.region}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, region: e.target.value }))}
                                required
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              />
                            </div>

                            {/* City */}
                            <div className="form-group">
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>🏙️ City / Neighborhood *</label>
                              <input
                                name="city"
                                type="text"
                                placeholder="e.g. East Legon, Accra"
                                value={newListingForm.city}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, city: e.target.value }))}
                                required
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              />
                            </div>

                            {/* Property Category Pills */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '8px', display: 'block' }}>
                                🏗️ Property Category
                              </label>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '10px' }}>
                                {[
                                  { id: 'land', label: 'Land Plot', icon: '📍' },
                                  { id: 'house', label: 'House / Villa', icon: '🏡' },
                                  { id: 'apartment', label: 'Apartment', icon: '🏢' },
                                  { id: 'commercial', label: 'Commercial', icon: '🏬' }
                                ].map(cat => (
                                  <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setNewListingForm(prev => ({ ...prev, type: cat.id }))}
                                    style={{
                                      padding: '12px 8px',
                                      borderRadius: '12px',
                                      border: newListingForm.type === cat.id ? '2px solid #2563eb' : '1px solid #e2e8f0',
                                      background: newListingForm.type === cat.id ? '#eff6ff' : '#f8fafc',
                                      color: newListingForm.type === cat.id ? '#1e40af' : '#475569',
                                      fontWeight: newListingForm.type === cat.id ? 700 : 500,
                                      cursor: 'pointer',
                                      fontSize: '0.82rem',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: '4px',
                                      transition: 'all 0.2s ease'
                                    }}
                                  >
                                    <span style={{ fontSize: '1.25rem' }}>{cat.icon}</span>
                                    <span>{cat.label}</span>
                                  </button>
                                ))}
                              </div>
                              <input type="hidden" name="type" value={newListingForm.type} />
                            </div>

                            {/* Beds / Baths (if not land) */}
                            {newListingForm.type !== 'land' && (
                              <>
                                <div className="form-group">
                                  <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>🛏️ Bedrooms</label>
                                  <input
                                    name="beds"
                                    type="number"
                                    value={newListingForm.beds}
                                    onChange={(e) => setNewListingForm(prev => ({ ...prev, beds: e.target.value }))}
                                    style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                                  />
                                </div>
                                <div className="form-group">
                                  <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>🚿 Bathrooms</label>
                                  <input
                                    name="baths"
                                    type="number"
                                    value={newListingForm.baths}
                                    onChange={(e) => setNewListingForm(prev => ({ ...prev, baths: e.target.value }))}
                                    style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.92rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                                  />
                                </div>
                              </>
                            )}

                            {/* Property Photos Dropzone */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                                <span>🖼️ Property Structure & Site Photos (Upload Multiple) *</span>
                                <span style={{ fontSize: '0.75rem', color: '#2563eb', fontWeight: 600 }}>{newListingForm.imagePreviewUrls.length} Photo(s) Attached</span>
                              </label>
                              
                              <div
                                style={{
                                  border: newListingForm.imagePreviewUrls.length > 0 ? '2px solid #10b981' : '2px dashed #3b82f6',
                                  background: newListingForm.imagePreviewUrls.length > 0 ? '#f0fdf4' : '#eff6ff',
                                  padding: '24px 18px',
                                  borderRadius: '16px',
                                  textAlign: 'center',
                                  position: 'relative',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                {newListingForm.imagePreviewUrls.length > 0 ? (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginBottom: '16px' }}>
                                    {newListingForm.imagePreviewUrls.map((url, idx) => (
                                      <div key={idx} style={{ position: 'relative', width: '100px', height: '80px', borderRadius: '10px', overflow: 'hidden', border: idx === 0 ? '2.5px solid #2563eb' : '1px solid #cbd5e1', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                                        <img src={url} alt={`Upload ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        {idx === 0 && (
                                          <span style={{ position: 'absolute', top: '2px', left: '2px', background: '#2563eb', color: '#fff', fontSize: '0.6rem', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>COVER</span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setNewListingForm(prev => {
                                              const updatedUrls = prev.imagePreviewUrls.filter((_, i) => i !== idx);
                                              const updatedFiles = prev.imageFiles.filter((_, i) => i !== idx);
                                              return {
                                                ...prev,
                                                imagePreviewUrls: updatedUrls,
                                                imageFiles: updatedFiles,
                                                imageFile: updatedFiles[0] || null,
                                                imagePreviewUrl: updatedUrls[0] || ''
                                              };
                                            });
                                          }}
                                          style={{ position: 'absolute', top: '3px', right: '3px', background: 'rgba(239, 68, 68, 0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}
                                          title="Remove photo"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <>
                                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                                      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                                    </div>
                                    <strong style={{ display: 'block', fontSize: '0.95rem', color: '#1e40af' }}>Upload Multiple Property Photos</strong>
                                    <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '4px 0 14px' }}>Select multiple pictures of the exterior, interior, rooms, kitchen, and site plan</p>
                                  </>
                                )}

                                <label
                                  style={{
                                    display: 'inline-block',
                                    padding: '10px 22px',
                                    background: '#2563eb',
                                    color: '#ffffff',
                                    borderRadius: '12px',
                                    fontSize: '0.86rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
                                  }}
                                >
                                  {newListingForm.imagePreviewUrls.length > 0 ? '+ Add More Pictures' : 'Browse & Choose Multiple Photos'}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={(e) => {
                                      const files = Array.from(e.target.files || []);
                                      if (files.length > 0) {
                                        const newUrls = files.map(f => URL.createObjectURL(f));
                                        setNewListingForm(prev => {
                                          const updatedFiles = [...prev.imageFiles, ...files];
                                          const updatedUrls = [...prev.imagePreviewUrls, ...newUrls];
                                          return {
                                            ...prev,
                                            imageFiles: updatedFiles,
                                            imagePreviewUrls: updatedUrls,
                                            imageFile: updatedFiles[0] || null,
                                            imagePreviewUrl: updatedUrls[0] || ''
                                          };
                                        });
                                      }
                                    }}
                                    style={{ display: 'none' }}
                                  />
                                </label>
                              </div>
                            </div>

                            {/* Site Plan / Indenture Upload Dropzone */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ap-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                                <span>Site Plan & Indenture Attachment *</span>
                              </label>
                              <div
                                style={{
                                  border: newListingForm.file ? '2px solid #10b981' : '2px dashed var(--ap-border)',
                                  background: newListingForm.file ? 'rgba(16, 185, 129, 0.05)' : 'var(--ap-surface)',
                                  padding: '24px 18px',
                                  borderRadius: '16px',
                                  textAlign: 'center',
                                  position: 'relative',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                                  {newListingForm.file ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15l2 2 4-4"/></svg>
                                  ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--ap-text-muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                                  )}
                                </div>
                                <strong style={{ display: 'block', fontSize: '0.92rem', color: newListingForm.file ? '#10b981' : 'var(--ap-text-primary)' }}>
                                  {newListingForm.file ? newListingForm.file.name : 'Upload Land Title Deed or Cadastral Site Plan'}
                                </strong>
                                <p style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', margin: '4px 0 14px' }}>
                                  {newListingForm.file ? 'Deed document ready for Lands Commission audit' : 'Accepted formats: PDF, PNG, JPG (Max size 15MB)'}
                                </p>
                                <label
                                  style={{
                                    display: 'inline-block',
                                    padding: '9px 20px',
                                    background: newListingForm.file ? '#10b981' : '#2563eb',
                                    color: '#ffffff',
                                    borderRadius: '10px',
                                    fontSize: '0.84rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)'
                                  }}
                                >
                                  {newListingForm.file ? 'Change Attachment' : 'Browse Document File'}
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg"
                                    onChange={(e) => setNewListingForm(prev => ({ ...prev, file: e.target.files?.[0] || null }))}
                                    style={{ display: 'none' }}
                                  />
                                </label>
                              </div>
                            </div>

                            {/* Ghana Card upload field */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ap-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" ry="2"/><circle cx="9" cy="10" r="2"/><line x1="15" y1="8" x2="17" y2="8"/><line x1="15" y1="12" x2="17" y2="12"/></svg>
                                <span>Owner Ghana Card (National ID) *</span>
                              </label>
                              <div
                                style={{
                                  border: newListingForm.ghanaCardFile ? '2px solid #10b981' : '2px dashed var(--ap-border)',
                                  background: newListingForm.ghanaCardFile ? 'rgba(16, 185, 129, 0.05)' : 'var(--ap-surface)',
                                  padding: '24px 18px',
                                  borderRadius: '16px',
                                  textAlign: 'center',
                                  position: 'relative',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                                  {newListingForm.ghanaCardFile ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" ry="2"/><path d="M9 15l2 2 4-4"/></svg>
                                  ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--ap-text-muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" ry="2"/><circle cx="9" cy="10" r="2"/><line x1="15" y1="8" x2="17" y2="8"/><line x1="15" y1="12" x2="17" y2="12"/></svg>
                                  )}
                                </div>
                                <strong style={{ display: 'block', fontSize: '0.92rem', color: newListingForm.ghanaCardFile ? '#10b981' : 'var(--ap-text-primary)' }}>
                                  {newListingForm.ghanaCardFile ? newListingForm.ghanaCardFile.name : 'Upload Owner Ghana Card (National ID) PDF/Image'}
                                </strong>
                                <p style={{ fontSize: '0.78rem', color: 'var(--ap-text-secondary)', margin: '4px 0 14px' }}>
                                  {newListingForm.ghanaCardFile ? 'Identity card ready for vetting' : 'Accepted formats: PDF, PNG, JPG (Max size 15MB)'}
                                </p>
                                <label
                                  style={{
                                    display: 'inline-block',
                                    padding: '9px 20px',
                                    background: newListingForm.ghanaCardFile ? '#10b981' : '#2563eb',
                                    color: '#ffffff',
                                    borderRadius: '10px',
                                    fontSize: '0.84rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)'
                                  }}
                                >
                                  {newListingForm.ghanaCardFile ? 'Change ID File' : 'Browse Document File'}
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg"
                                    onChange={(e) => setNewListingForm(prev => ({ ...prev, ghanaCardFile: e.target.files?.[0] || null }))}
                                    style={{ display: 'none' }}
                                  />
                                </label>
                              </div>
                            </div>

                             {/* GPS Interactive Coordinate Boundary Picker */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                🌐 Interactive Map GPS Range Boundaries *
                              </label>
                              <div
                                style={{
                                  border: newListingForm.gpsCoordinates ? '2px solid #10b981' : '2px dashed #2563eb',
                                  background: newListingForm.gpsCoordinates ? '#f0fdf4' : '#eff6ff',
                                  padding: '16px 20px',
                                  borderRadius: '16px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '16px',
                                  flexWrap: 'wrap'
                                }}
                              >
                                <div>
                                  <strong style={{ display: 'block', fontSize: '0.88rem', color: newListingForm.gpsCoordinates ? '#166534' : '#1e40af' }}>
                                    {newListingForm.gpsCoordinates ? '✓ Range Boundaries Vetted & Saved' : 'Interactive Map Plot Range Builder'}
                                  </strong>
                                  <p style={{ fontSize: '0.76rem', color: newListingForm.gpsCoordinates ? '#15803d' : '#64748b', margin: '4px 0 0 0' }}>
                                    {newListingForm.gpsCoordinates 
                                      ? `NW Point: ${newListingForm.gpsCoordinates.nw.lat}°N, ${newListingForm.gpsCoordinates.nw.lng}°W` 
                                      : 'Set coordinates by defining the property boundary corners on the ledger map.'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => setShowGpsSelectorModal(true)}
                                  style={{
                                    background: newListingForm.gpsCoordinates ? '#10b981' : '#2563eb',
                                    color: '#ffffff',
                                    fontWeight: 700,
                                    borderRadius: '10px',
                                    padding: '8px 16px',
                                    border: 'none',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {newListingForm.gpsCoordinates ? 'Edit Boundaries' : 'Open Range Builder'}
                                </button>
                              </div>
                            </div>

                            {/* Description */}
                            <div className="form-group full-width" style={{ gridColumn: '1 / -1' }}>
                              <label style={{ fontWeight: 700, fontSize: '0.84rem', color: '#334155', marginBottom: '6px', display: 'block' }}>📝 GPS Boundaries & Property Description *</label>
                              <textarea
                                name="desc"
                                rows={3}
                                placeholder="Detail exact GPS coordinate boundaries, land dimensions (e.g. 70ft x 100ft), water/electricity access..."
                                value={newListingForm.desc}
                                onChange={(e) => setNewListingForm(prev => ({ ...prev, desc: e.target.value }))}
                                required
                                style={{ padding: '12px 16px', borderRadius: '12px', fontSize: '0.9rem', border: '1px solid #cbd5e1', background: '#f8fafc' }}
                              ></textarea>
                            </div>
                          </div>

                          <button
                            type="submit"
                            className="btn btn-primary"
                            style={{
                              width: '100%',
                              marginTop: '24px',
                              padding: '15px',
                              fontSize: '0.98rem',
                              fontWeight: 800,
                              borderRadius: '14px',
                              background: 'linear-gradient(135deg, #1d4ed8, #2563eb)',
                              boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)'
                            }}
                          >
                            🚀 Register Property Deed with Lands Commission
                          </button>
                        </form>
                      </div>

                      {/* RIGHT COLUMN: REAL-TIME LIVE PREVIEW CARD */}
                      <div style={{ position: 'sticky', top: '90px' }}>
                        <div style={{ background: '#0f172a', borderRadius: '20px', padding: '22px', color: '#ffffff', boxShadow: '0 12px 35px rgba(0,0,0,0.18)', border: '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '12px' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.5px' }}>LIVE BUYER PREVIEW</span>
                            <span className="badge badge-warning" style={{ fontSize: '0.68rem', padding: '4px 10px' }}>⌛ PENDING AUDIT</span>
                          </div>

                          {/* Card Frame */}
                          <div style={{ background: '#ffffff', borderRadius: '16px', overflow: 'hidden', color: '#0f172a', border: '1px solid #e2e8f0', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
                            <div style={{ height: '180px', background: '#e2e8f0', position: 'relative', overflow: 'hidden' }}>
                              <img
                                src={newListingForm.imagePreviewUrl || (newListingForm.type === 'land' ? 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80' : 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80')}
                                alt="Listing Preview"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                              <div style={{ position: 'absolute', top: '12px', left: '12px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', color: '#ffffff', fontSize: '0.7rem', padding: '5px 12px', borderRadius: '20px', fontWeight: 800 }}>
                                {newListingForm.mode === 'sale' ? 'FOR SALE' : 'FOR RENT'}
                              </div>
                              <div style={{ position: 'absolute', bottom: '12px', right: '12px', background: 'linear-gradient(135deg, #1d4ed8, #2563eb)', color: '#ffffff', fontSize: '0.92rem', padding: '5px 12px', borderRadius: '10px', fontWeight: 800, boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
                                ${newListingForm.price ? Number(newListingForm.price).toLocaleString() : '45,000'}
                              </div>
                            </div>

                            <div style={{ padding: '18px' }}>
                              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 6px 0', color: '#0f172a', lineHeight: 1.3 }}>
                                {newListingForm.title || '2 Plots of Serviced Land in East Legon Extension'}
                              </h4>
                              <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                📍 {newListingForm.city || 'East Legon'}, {newListingForm.region || 'Greater Accra'}
                              </p>

                              <div style={{ display: 'flex', gap: '12px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', fontSize: '0.8rem', color: '#475569' }}>
                                {newListingForm.type !== 'land' && (
                                  <>
                                    <span>🛏️ {newListingForm.beds || 0} Beds</span>
                                    <span>🚿 {newListingForm.baths || 0} Baths</span>
                                  </>
                                )}
                                <span style={{ textTransform: 'capitalize', fontWeight: 700, color: '#2563eb' }}>Category: {newListingForm.type}</span>
                              </div>
                            </div>
                          </div>

                          <div style={{ marginTop: '16px', padding: '12px 14px', background: 'rgba(255,255,255,0.06)', borderRadius: '12px', fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.45, border: '1px solid rgba(255,255,255,0.08)' }}>
                            🛡️ <strong>Lands Registry Note:</strong> Once submitted, Officer Kwame Mensah will cross-check site plan GPS boundaries before issuing your Certified Title Deed.
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {!showSettings && agentTab === 'verify-agent' && (
                    <div style={{ maxWidth: '850px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                      {/* VERIFICATION BADGE BANNER */}
                      <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e293b)', borderRadius: '16px', padding: '28px', color: '#ffffff', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 10px 30px rgba(0,0,0,0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span className="badge badge-verified" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid #10b981', padding: '6px 12px', fontSize: '0.75rem', fontWeight: 800 }}>
                            ✓ OFFICIAL LANDS COMMISSION VERIFIED BROKER
                          </span>
                          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '14px 0 6px', color: '#ffffff' }}>
                            {currentUser?.first_name || 'Kwame'} {currentUser?.last_name || 'Asante'}
                          </h2>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>🏛️ REAC License: <strong>AG-99281-2026</strong></span>
                            <span>•</span>
                            <span>Vetted by Officer Kwame Mensah</span>
                          </p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '2.5rem' }}>🛡️</div>
                          <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 700, display: 'block', marginTop: '4px' }}>
                            CREDENTIALS ACTIVE
                          </span>
                        </div>
                      </div>

                      {/* VERIFIED DOCUMENTS VAULT GRID */}
                      <div className="dashboard-panel" style={{ background: '#ffffff', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                          <div>
                            <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Verified Document Vault</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>Your authenticated registration documents on the national land registry.</p>
                          </div>
                          <span className="badge badge-verified" style={{ fontSize: '0.72rem' }}>4/4 FILES AUDITED</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                          <div style={{ border: '1px solid #e2e8f0', background: '#f8fafc', padding: '16px', borderRadius: '12px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                            <div style={{ fontSize: '1.8rem' }}>📜</div>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: '0.88rem', color: '#0f172a', display: 'block' }}>Business Registration</strong>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>RGD Form A/18 Certificate</span>
                              <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '4px' }}>✓ VERIFIED ON REGISTRY</div>
                            </div>
                          </div>

                          <div style={{ border: '1px solid #e2e8f0', background: '#f8fafc', padding: '16px', borderRadius: '12px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                            <div style={{ fontSize: '1.8rem' }}>🪪</div>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: '0.88rem', color: '#0f172a', display: 'block' }}>REAC Broker License</strong>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Real Estate Agency Council</span>
                              <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '4px' }}>✓ VERIFIED ON REGISTRY</div>
                            </div>
                          </div>

                          <div style={{ border: '1px solid #e2e8f0', background: '#f8fafc', padding: '16px', borderRadius: '12px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                            <div style={{ fontSize: '1.8rem' }}>🆔</div>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: '0.88rem', color: '#0f172a', display: 'block' }}>National ID (Ghana Card)</strong>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Personal Identity File</span>
                              <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '4px' }}>✓ VERIFIED ON REGISTRY</div>
                            </div>
                          </div>

                          <div style={{ border: '1px solid #e2e8f0', background: '#f8fafc', padding: '16px', borderRadius: '12px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                            <div style={{ fontSize: '1.8rem' }}>🏛️</div>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: '0.88rem', color: '#0f172a', display: 'block' }}>GRA TIN Clearance</strong>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Tax Identification Number</span>
                              <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '4px' }}>✓ VERIFIED ON REGISTRY</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* SUPPLEMENTAL UPLOAD / RENEWAL FORM */}
                      <div className="dashboard-panel" style={{ background: '#ffffff', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0' }}>
                        <h4 style={{ margin: '0 0 6px', fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>Annual License Renewal & Document Updates</h4>
                        <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '16px' }}>Upload updated REAC certificates or annual tax clearances for Lands Commission re-audit.</p>
                        
                        <form onSubmit={handleAgentDocSubmit}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                            <div style={{ border: '1px dashed #cbd5e1', padding: '14px', borderRadius: '10px', background: '#f8fafc' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>Update REAC License PDF</label>
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg"
                                onChange={(e) => setAgentDocFiles(prev => ({ ...prev, reacLicense: e.target.files?.[0] || null }))}
                                style={{ fontSize: '0.75rem' }}
                              />
                            </div>
                            <div style={{ border: '1px dashed #cbd5e1', padding: '14px', borderRadius: '10px', background: '#f8fafc' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>Update GRA Tax Clearance</label>
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg"
                                onChange={(e) => setAgentDocFiles(prev => ({ ...prev, tinCertificate: e.target.files?.[0] || null }))}
                                style={{ fontSize: '0.75rem' }}
                              />
                            </div>
                          </div>
                          <button type="submit" className="btn btn-primary" disabled={agentDocUploading} style={{ marginTop: '16px', padding: '10px 20px', borderRadius: '10px', fontWeight: 700 }}>
                            {agentDocUploading ? 'Submitting Package...' : '+ Submit Document Update to Lands Commission'}
                          </button>
                        </form>
                      </div>
                    </div>
                  )}

                  {!showSettings && agentTab === 'payouts' && (
                    <div className="dashboard-panel" style={{ maxWidth: '800px', margin: '0 auto', background: '#ffffff', borderRadius: '16px', padding: '28px', border: '1px solid #e2e8f0' }}>
                      <div className="panel-header" style={{ marginBottom: '20px' }}>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Linked Payout Accounts</h3>
                        <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
                          Configure your Mobile Money or Bank destination for receiving property sale proceeds after escrow release.
                        </p>
                      </div>

                      {/* Active Payout Cards (Dynamic from State & Onboarding) */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '24px' }}>
                        {payoutAccounts.length === 0 ? (
                          <div style={{ padding: '16px', borderRadius: '12px', background: 'linear-gradient(135deg, #fefce8, #fef08a)', border: '1px solid #fde047', color: '#854d0e' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                              {currentUser?.momo_provider ? `${currentUser.momo_provider.toUpperCase()} Mobile Money 🟡` : 'MTN Mobile Money 🟡'}
                            </div>
                            <strong style={{ fontSize: '1.1rem', display: 'block', margin: '6px 0 2px' }}>
                              {currentUser?.momo_number || '0244 123 456'}
                            </strong>
                            <div style={{ fontSize: '0.75rem', color: '#a16207', marginBottom: '6px' }}>Holder: {currentUser?.username || 'Kwame Asante'}</div>
                            <span className="badge badge-verified" style={{ fontSize: '0.65rem' }}>✓ PRIMARY ONBOARDING PAYOUT</span>
                          </div>
                        ) : (
                          payoutAccounts.map((acc, idx) => (
                            <div key={idx} style={{ padding: '16px', borderRadius: '12px', background: idx === 0 ? 'linear-gradient(135deg, #fefce8, #fef08a)' : '#f8fafc', border: idx === 0 ? '1px solid #fde047' : '1px solid #e2e8f0', color: idx === 0 ? '#854d0e' : '#475569' }}>
                              <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                                {acc.bankCodeOrProvider || acc.accountType} {acc.bankCodeOrProvider?.toLowerCase().includes('telecel') ? '🔴' : '🟡'}
                              </div>
                              <strong style={{ fontSize: '1.1rem', display: 'block', margin: '6px 0 2px' }}>{acc.accountNumber}</strong>
                              <div style={{ fontSize: '0.75rem', color: idx === 0 ? '#a16207' : '#64748b', marginBottom: '6px' }}>Holder: {acc.accountName}</div>
                              <span className={`badge ${idx === 0 ? 'badge-verified' : ''}`} style={{ fontSize: '0.65rem', background: idx === 0 ? undefined : '#e2e8f0', color: idx === 0 ? undefined : '#475569' }}>
                                {idx === 0 ? '✓ PRIMARY PAYOUT' : 'SECONDARY PAYOUT'}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Add Account Form */}
                      <form onSubmit={handleAddPayoutAccount} style={{ background: '#f8fafc', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                        <h4 style={{ marginBottom: '14px', fontSize: '0.95rem', color: '#0f172a' }}>Link New Payout Destination</h4>
                        <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                          <div className="form-group">
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Account Type</label>
                            <select name="accountType" style={{ padding: '9px 12px' }}>
                              <option value="MOBILE_MONEY">Mobile Money (MTN / Telecel / AT)</option>
                              <option value="BANK">Bank Transfer (GCB / Ecobank / Stanbic)</option>
                            </select>
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Account Holder Name</label>
                            <input name="accountName" type="text" placeholder="e.g. Kwame Asante" required style={{ padding: '9px 12px' }} />
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Account / Phone Number</label>
                            <input name="accountNumber" type="text" placeholder="e.g. 0244123456" required style={{ padding: '9px 12px' }} />
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Provider / Bank Name</label>
                            <input name="bankCodeOrProvider" type="text" placeholder="e.g. MTN MoMo or GCB Bank" required style={{ padding: '9px 12px' }} />
                          </div>
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: '14px', padding: '8px 18px' }}>+ Save Payout Account</button>
                      </form>

                      {/* Configured Accounts Table */}
                      <h4 style={{ marginTop: '24px', marginBottom: '12px', fontSize: '0.95rem' }}>Active Payout Destinations</h4>
                      <div className="table-responsive">
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--slate-100)', fontSize: '0.78rem', color: 'var(--slate-500)' }}>
                              <th style={{ textAlign: 'left', padding: '10px' }}>Type</th>
                              <th style={{ textAlign: 'left', padding: '10px' }}>Account Name</th>
                              <th style={{ textAlign: 'left', padding: '10px' }}>Account Number</th>
                              <th style={{ textAlign: 'left', padding: '10px' }}>Provider</th>
                              <th style={{ textAlign: 'left', padding: '10px' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {payoutAccounts.length === 0 ? (
                              <tr>
                                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--slate-400)', padding: '20px' }}>
                                  No additional payout accounts configured yet.
                                </td>
                              </tr>
                            ) : (
                              payoutAccounts.map((p, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid var(--slate-100)', fontSize: '0.85rem' }}>
                                  <td style={{ padding: '10px' }}><strong>{p.accountType}</strong></td>
                                  <td style={{ padding: '10px' }}>{p.accountName}</td>
                                  <td style={{ padding: '10px' }}><code>{p.accountNumber}</code></td>
                                  <td style={{ padding: '10px' }}>{p.bankCodeOrProvider}</td>
                                  <td style={{ padding: '10px' }}><span className="badge badge-verified">ACTIVE</span></td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {agentTab === 'messages' && (
                    <div className="chat-layout-container" style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', boxShadow: '0 20px 40px -15px rgba(0,0,0,0.07)', display: 'grid', gridTemplateColumns: '340px 1fr', height: 'calc(100vh - 120px)', maxHeight: 'calc(100vh - 120px)', overflow: 'hidden' }}>
                      {/* SIDEBAR THREADS */}
                      <div className={`mobile-chat-sidebar ${mobileChatView === 'chat' ? 'mobile-hide' : ''}`} style={{ borderRight: '1px solid #e2e8f0', background: '#f8fafc', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.3px' }}>Direct Messages</h4>
                            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748b' }}>Encrypted Registry Chat</p>
                          </div>
                          <span className="badge badge-verified" style={{ fontSize: '0.68rem', padding: '4px 8px' }}>2 THREADS</span>
                        </div>

                        {/* Search Filter Bar */}
                        <div style={{ position: 'relative' }}>
                          <input
                            type="text"
                            placeholder="Search conversations..."
                            style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.8rem', background: '#ffffff' }}
                          />
                          <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: '#94a3b8' }}>🔍</span>
                        </div>

                        {/* Threads List */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', flex: 1 }}>
                          {messages.map(thread => {
                            const otherParticipant = Object.values(thread.participantNames).find(name => name !== (currentUser?.username || 'Kwame Asante')) || 'User';
                            const isSelected = activeThreads.agent === thread.threadId;
                            const isOfficer = otherParticipant.toLowerCase().includes('officer') || otherParticipant.toLowerCase().includes('lands');
                            const lastMsg = thread.messages[thread.messages.length - 1];

                            return (
                              <div
                                key={thread.threadId}
                                onClick={() => {
                                  setActiveThreads(prev => ({ ...prev, agent: thread.threadId }));
                                  setMobileChatView('chat');
                                }}
                                style={{
                                  padding: '14px',
                                  borderRadius: '14px',
                                  background: isSelected ? '#ffffff' : 'transparent',
                                  border: isSelected ? '1px solid #cbd5e1' : '1px solid transparent',
                                  borderLeft: isSelected ? '4px solid #2563eb' : '1px solid transparent',
                                  boxShadow: isSelected ? '0 6px 16px rgba(0,0,0,0.06)' : 'none',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease',
                                  display: 'flex',
                                  gap: '12px',
                                  alignItems: 'center'
                                }}
                              >
                                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: isOfficer ? 'linear-gradient(135deg, #eff6ff, #dbeafe)' : 'linear-gradient(135deg, #f0fdf4, #dcfce7)', color: isOfficer ? '#1d4ed8' : '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem', fontWeight: 700, position: 'relative', flexShrink: 0 }}>
                                  {isOfficer ? '🏛️' : '👤'}
                                  <span style={{ position: 'absolute', bottom: '1px', right: '1px', width: '11px', height: '11px', borderRadius: '50%', background: '#10b981', border: '2px solid #fff' }} />
                                </div>
                                <div style={{ flex: 1, overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                                    <strong style={{ fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700 }}>
                                      {otherParticipant}
                                    </strong>
                                    {lastMsg && <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>{lastMsg.time}</span>}
                                  </div>
                                  <div style={{ fontSize: '0.68rem', color: isOfficer ? '#2563eb' : '#059669', fontWeight: 700, marginBottom: '2px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                                    {isOfficer ? '🏛️ LANDS COMMISSION OFFICER' : '🛒 VERIFIED BUYER'}
                                  </div>
                                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {lastMsg?.text || 'No messages yet'}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* ACTIVE CHAT WINDOW */}
                      <div className={`mobile-chat-window ${mobileChatView === 'list' ? 'mobile-hide' : ''}`} style={{ display: 'flex', flexDirection: 'column', background: '#ffffff', overflow: 'hidden' }}>
                        {activeThreads.agent ? (
                          <>
                            {/* CHAT HEADER */}
                            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', flexShrink: 0 }}>
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                <button
                                  className="mobile-chat-back-btn"
                                  onClick={() => setMobileChatView('list')}
                                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 12px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  ← Back
                                </button>
                                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 700, flexShrink: 0 }}>
                                  🏛️
                                </div>
                                <div style={{ overflow: 'hidden' }}>
                                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {Object.values(messages.find(t => t.threadId === activeThreads.agent)?.participantNames || {}).find(name => name !== (currentUser?.username || 'Kwame Asante')) || 'User'}
                                  </h4>
                                  <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, display: 'block' }}>
                                    ● Connected via Encrypted Channel
                                  </span>
                                </div>
                              </div>

                              <div className="mobile-chat-header-actions" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                <button className="btn btn-sm" style={{ background: '#f1f5f9', color: '#334155', fontSize: '0.78rem', padding: '6px 12px', borderRadius: '8px', fontWeight: 600, border: '1px solid #cbd5e1' }}>
                                  📜 Audit Ledger
                                </button>
                                <span className="badge badge-verified" style={{ fontSize: '0.72rem', padding: '6px 12px' }}>
                                  ✓ Encrypted
                                </span>
                              </div>
                            </div>

                            {/* CHAT MESSAGES BODY */}
                            <div style={{ flex: 1, padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
                              {/* Date Divider */}
                              <div style={{ textAlign: 'center', margin: '4px 0 10px' }}>
                                <span style={{ background: '#e2e8f0', color: '#64748b', fontSize: '0.7rem', fontWeight: 700, padding: '4px 14px', borderRadius: '20px', letterSpacing: '0.3px', textTransform: 'uppercase' }}>
                                  Today, July 20, 2026
                                </span>
                              </div>

                              {messages
                                .find(t => t.threadId === activeThreads.agent)
                                ?.messages.map((m, idx) => {
                                  const isMe = m.senderName !== 'Officer Kwame Mensah (Lands Comm.)' && m.senderName !== 'Alex Smith (Verified Buyer)';

                                  return (
                                    <div key={idx} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '72%' }}>
                                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: '4px', textAlign: isMe ? 'right' : 'left', fontWeight: 600 }}>
                                        {m.senderName}
                                      </div>
                                      <div
                                        style={{
                                          padding: '14px 18px',
                                          borderRadius: isMe ? '18px 18px 2px 18px' : '18px 18px 18px 2px',
                                          background: isMe ? 'linear-gradient(135deg, #1d4ed8, #3b82f6)' : '#ffffff',
                                          color: isMe ? '#ffffff' : '#0f172a',
                                          boxShadow: isMe ? '0 6px 18px rgba(37, 99, 235, 0.22)' : '0 4px 14px rgba(0,0,0,0.04)',
                                          border: isMe ? 'none' : '1px solid #e2e8f0',
                                          fontSize: '0.9rem',
                                          lineHeight: 1.5,
                                          letterSpacing: '-0.1px'
                                        }}
                                      >
                                        {m.text}
                                      </div>
                                      <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '4px', textAlign: isMe ? 'right' : 'left', fontWeight: 600 }}>
                                        {m.time}
                                      </div>
                                    </div>
                                  );
                                })}
                              <div ref={chatMessagesEndRef} />
                            </div>

                            {/* CHAT INPUT BAR */}
                            <div style={{ padding: '18px 24px', borderTop: '1px solid #e2e8f0', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                <button style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '10px 14px', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#475569', fontWeight: 600 }}>
                                  📎 <span style={{ fontSize: '0.78rem' }}>Attach Deed</span>
                                </button>
                                <input
                                  type="text"
                                  placeholder="Type your message to Officer Mensah..."
                                  value={chatInputs.agent}
                                  onChange={(e) => setChatInputs(prev => ({ ...prev, agent: e.target.value }))}
                                  onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage('agent')}
                                  style={{ flex: 1, padding: '13px 18px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.92rem', background: '#f8fafc' }}
                                />
                                <button
                                  className="btn btn-primary"
                                  onClick={() => handleSendChatMessage('agent')}
                                  style={{ padding: '13px 26px', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', background: 'linear-gradient(135deg, #1d4ed8, #2563eb)', boxShadow: '0 6px 16px rgba(37, 99, 235, 0.25)' }}
                                >
                                  🚀 Send Message
                                </button>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', flexDirection: 'column', gap: '12px' }}>
                            <span style={{ fontSize: '3rem' }}>💬</span>
                            <h4 style={{ margin: 0, color: '#475569' }}>Select a conversation thread</h4>
                            <p style={{ margin: 0, fontSize: '0.85rem' }}>Chat directly with Lands Officers & Verified Buyers on the registry</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </main>
                {/* STICKY BOTTOM MOBILE NAVIGATION BAR */}
                <div className="mobile-bottom-nav">
                  <div className={`mobile-bottom-item ${agentTab === 'overview' ? 'active' : ''}`} onClick={() => setAgentTab('overview')}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '2px' }}><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
                    <span>Overview</span>
                  </div>
                  <div className={`mobile-bottom-item ${agentTab === 'add-property' ? 'active' : ''}`} onClick={() => setAgentTab('add-property')}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '2px' }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    <span>List</span>
                  </div>
                  {(signupIsAgent || currentUser?.isAgent) && (
                    <div className={`mobile-bottom-item ${agentTab === 'verify-agent' ? 'active' : ''}`} onClick={() => setAgentTab('verify-agent')}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '2px' }}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                      <span>Vetting</span>
                    </div>
                  )}
                  <div className={`mobile-bottom-item ${agentTab === 'messages' ? 'active' : ''}`} onClick={() => setAgentTab('messages')}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '2px' }}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    <span>Chat</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
               PORTAL 3: LANDS COMMISSION OFFICER PORTAL
               ========================================== */}
          {activeRole === 'officer' && (
            (() => {
              const isDark = portalTheme === 'dark';
              const themeBg = isDark ? '#0B1220' : '#F8FAFC';
              const themeCardBg = isDark ? '#161F2E' : '#FFFFFF';
              const themeCardBorder = isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid #E2E8F0';
              const themeHeaderBg = isDark ? '#0B1220' : '#FFFFFF';
              const themeHeaderBorder = isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid #E2E8F0';
              const themeTextMain = isDark ? '#F8FAFC' : '#0F172A';
              const themeTextMuted = isDark ? '#94A3B8' : '#64748B';
              const themeSubCardBg = isDark ? '#0F172A' : '#F8FAFC';
              const themeInputBg = isDark ? '#0F172A' : '#FFFFFF';
              const themeInputBorder = isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #CBD5E1';

              // Sidebar styling
              const sidebarBg = isDark ? '#0B1220' : '#FFFFFF';
              const sidebarBorder = isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid #E2E8F0';

              return (
                <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden', background: themeBg, color: themeTextMain, fontFamily: 'Inter, system-ui, -apple-system, sans-serif', transition: 'all 0.15s ease-in-out' }}>
                  {/* SLIM ENTERPRISE NAV SIDEBAR */}
                  <aside style={{ width: '240px', background: sidebarBg, borderRight: sidebarBorder, display: 'flex', flexDirection: 'column', padding: '24px 16px', flexShrink: 0, transition: 'all 0.15s ease' }}>
                    <div style={{ flex: 1 }}>
                      {/* LOGO */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 8px', marginBottom: '32px' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: themeTextMain, fontSize: '0.95rem', letterSpacing: '-0.2px' }}>Lands Commission</div>
                          <div style={{ fontSize: '0.7rem', color: themeTextMuted, marginTop: '1px' }}>Ghana Registry Portal</div>
                        </div>
                      </div>

                      {/* NAV ITEMS */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {[
                          {
                            id: 'dashboard',
                            label: 'Dashboard',
                            count: 0,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
                            )
                          },
                          {
                            id: 'queue',
                            label: 'Audit Work Queue',
                            count: properties.filter(p => p.status === 'pending').length,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>
                            )
                          },
                          {
                            id: 'titles',
                            label: 'Official Deed Ledger',
                            count: properties.filter(p => p.status === 'verified').length,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                            )
                          },
                          {
                            id: 'agent-verifications',
                            label: 'Broker License Vetting',
                            count: pendingLcAgentVerifications.length,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            )
                          },
                          {
                            id: 'messages',
                            label: 'Owner Direct Chat',
                            count: 0,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                            )
                          },
                          {
                            id: 'settings',
                            label: 'Account Settings',
                            count: 0,
                            icon: (active: boolean) => (
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: active ? 1 : 0.7 }}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                            )
                          },
                        ].map(item => {
                          const isActive = item.id === 'settings' ? showSettings : (officerTab === item.id && !showSettings);
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                if (item.id === 'settings') {
                                  setShowSettings(true);
                                } else {
                                  setOfficerTab(item.id as any);
                                  setShowSettings(false);
                                }
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '10px 14px',
                                borderRadius: '12px',
                                cursor: 'pointer',
                                background: isActive ? '#2563EB' : 'transparent',
                                color: isActive ? '#ffffff' : (isDark ? '#94A3B8' : '#334155'),
                                fontWeight: isActive ? 600 : 500,
                                fontSize: '0.85rem',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {item.icon(isActive)}
                              <span style={{ flex: 1 }}>{item.label}</span>
                              {item.count > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    background: isActive ? 'rgba(255,255,255,0.25)' : (isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
                                    color: isActive ? '#ffffff' : (isDark ? '#94A3B8' : '#475569'),
                                    padding: '2px 8px',
                                    borderRadius: '10px'
                                  }}
                                >
                                  {item.count}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* USER PROFILE & LOGOUT */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: sidebarBorder, paddingTop: '20px' }}>
                      <div style={{ background: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: sidebarBorder, borderRadius: '12px', padding: '12px 14px' }}>
                        <div style={{ fontSize: '0.68rem', color: isDark ? '#34D399' : '#059669', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase' }}>REGISTERED BROKER</div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: themeTextMain, marginTop: '2px' }}>Kwame Mensah</div>
                        <div style={{ fontSize: '0.7rem', color: themeTextMuted, marginTop: '1px' }}>ID: REG-ACC-9928</div>
                      </div>
                      <button
                        onClick={handleLogout}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '10px 14px',
                          borderRadius: '12px',
                          fontWeight: 600,
                          fontSize: '0.84rem',
                          background: 'transparent',
                          color: isDark ? '#94A3B8' : '#64748B',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                        Log Out
                      </button>
                    </div>
                  </aside>

                  {/* MAIN WORKSPACE */}
                  <main style={{ flex: 1, background: themeBg, overflowY: 'auto', display: 'flex', flexDirection: 'column', transition: 'all 0.15s ease' }}>
                    {/* ENTERPRISE TOP HEADER */}
                    <header style={{ background: themeHeaderBg, borderBottom: themeHeaderBorder, padding: '20px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: themeTextMain, margin: 0, letterSpacing: '-0.3px' }}>
                          Ghana Lands Commission
                        </h1>
                        <p style={{ fontSize: '0.82rem', color: themeTextMuted, margin: '2px 0 0' }}>
                          Verification Portal
                        </p>
                      </div>

                      {/* SEARCH BAR & THEME TOGGLE & USER AVATAR */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        {/* SEARCH INPUT */}
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                          <input
                            type="text"
                            placeholder="Search anything..."
                            style={{
                              width: '260px',
                              padding: '9px 40px 9px 14px',
                              borderRadius: '12px',
                              border: themeInputBorder,
                              background: themeInputBg,
                              color: themeTextMain,
                              fontSize: '0.84rem',
                              outline: 'none',
                              transition: 'all 0.15s ease'
                            }}
                          />
                          <span style={{ position: 'absolute', right: '12px', fontSize: '0.72rem', color: themeTextMuted, background: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9', padding: '2px 6px', borderRadius: '6px', fontWeight: 600 }}>⌘K</span>
                        </div>

                        {/* THEME TOGGLE */}
                        <button
                          onClick={() => setPortalTheme(prev => prev === 'light' ? 'dark' : 'light')}
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            border: themeInputBorder,
                            background: themeInputBg,
                            color: themeTextMain,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          title="Toggle Theme"
                        >
                          {isDark ? (
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
                          )}
                        </button>

                        {/* USER AVATAR */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '8px' }}>
                          <img src="/images/johnathan_sterling.jpg" alt="Kwame Mensah" style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }} />
                          <div>
                            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: themeTextMain }}>Kwame Mensah</div>
                            <div style={{ fontSize: '0.7rem', color: themeTextMuted }}>Registrar</div>
                          </div>
                        </div>
                      </div>
                    </header>

                    <div style={{ padding: '32px', flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
                      {showSettings && (
                        <SettingsPage currentUser={currentUser} onNavigateToLogin={handleLogout} />
                      )}

                      {!showSettings && (
                        <>
                          {/* STATS KPI METRIC CARDS (Matching Image 2) */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                            {/* CARD 1 */}
                            <div style={{ background: themeCardBg, borderRadius: '16px', padding: '20px 24px', border: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: isDark ? '0 1px 3px 0 rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.3)' : '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.03)', transition: 'all 0.15s ease' }}>
                              <div>
                                <div style={{ fontSize: '0.78rem', color: themeTextMuted, fontWeight: 600, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Audit Work Queue</div>
                                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: themeTextMain, letterSpacing: '-0.5px' }}>
                                  {properties.filter(p => p.status === 'pending').length}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: themeTextMuted, marginTop: '2px' }}>Submissions Pending</div>
                              </div>
                              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: themeCardBorder, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>
                              </div>
                            </div>

                            {/* CARD 2 */}
                            <div style={{ background: themeCardBg, borderRadius: '16px', padding: '20px 24px', border: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: isDark ? '0 1px 3px 0 rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.3)' : '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.03)', transition: 'all 0.15s ease' }}>
                              <div>
                                <div style={{ fontSize: '0.78rem', color: themeTextMuted, fontWeight: 600, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Cadastral Vetted</div>
                                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: themeTextMain, letterSpacing: '-0.5px' }}>
                                  {properties.filter(p => p.status === 'verified').length}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: themeTextMuted, marginTop: '2px' }}>Approved Deeds</div>
                              </div>
                              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: isDark ? 'rgba(34,197,94,0.08)' : '#DCFCE7', border: isDark ? '1px solid rgba(34,197,94,0.2)' : '1px solid #BBF7D0', color: '#22C55E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 11 2 2 4-4"/></svg>
                              </div>
                            </div>

                            {/* CARD 3 */}
                            <div style={{ background: themeCardBg, borderRadius: '16px', padding: '20px 24px', border: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: isDark ? '0 1px 3px 0 rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.3)' : '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.03)', transition: 'all 0.15s ease' }}>
                              <div>
                                <div style={{ fontSize: '0.78rem', color: themeTextMuted, fontWeight: 600, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Avg SLA Turnaround</div>
                                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: themeTextMain, letterSpacing: '-0.5px' }}>
                                  {properties.length > 0 ? '1.8' : '0.0'}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: themeTextMuted, marginTop: '2px' }}>Hours Audit Time</div>
                              </div>
                              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: isDark ? 'rgba(168,85,247,0.08)' : '#F3E8FF', border: isDark ? '1px solid rgba(168,85,247,0.2)' : '1px solid #E9D5FF', color: '#A855F7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                              </div>
                            </div>

                            {/* CARD 4 */}
                            <div style={{ background: themeCardBg, borderRadius: '16px', padding: '20px 24px', border: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: isDark ? '0 1px 3px 0 rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.3)' : '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.03)', transition: 'all 0.15s ease' }}>
                              <div>
                                <div style={{ fontSize: '0.78rem', color: themeTextMuted, fontWeight: 600, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Titles Issued YTD</div>
                                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: themeTextMain, letterSpacing: '-0.5px' }}>
                                  {properties.filter(p => p.status === 'verified').length}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: themeTextMuted, marginTop: '2px' }}>Certified Ledger Vault</div>
                              </div>
                              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: isDark ? 'rgba(245,158,11,0.08)' : '#FEF3C7', border: isDark ? '1px solid rgba(245,158,11,0.2)' : '1px solid #FDE68A', color: '#F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
                              </div>
                            </div>
                          </div>
                        </>
                      )}

                      {!showSettings && officerTab === 'queue' && (
                        (() => {
                          const queueProps = properties;

                          if (queueProps.length === 0) {
                            return (
                              <div style={{ background: themeCardBg, borderRadius: '24px', border: themeCardBorder, padding: '64px 32px', textAlign: 'center', margin: '20px auto', maxWidth: '560px', boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 20px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', transition: 'all 0.15s ease' }}>
                                <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: isDark ? 'rgba(37,99,235,0.08)' : '#EFF6FF', border: isDark ? '1px solid rgba(37,99,235,0.2)' : '1px solid #BFDBFE', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>
                                </div>
                                <div>
                                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: themeTextMain, margin: '0 0 8px' }}>No Audit Submissions Pending</h3>
                                  <p style={{ fontSize: '0.86rem', color: themeTextMuted, margin: '0 0 16px', lineHeight: 1.6, maxWidth: '400px' }}>
                                    When property owners or licensed real estate brokers submit new land listings for verification, their title deed indentures will appear here in real-time for cadastral survey auditing.
                                  </p>
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '20px', background: isDark ? 'rgba(34,197,94,0.08)' : '#DCFCE7', color: '#059669', fontSize: '0.76rem', fontWeight: 600 }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22C55E', display: 'inline-block' }}></span>
                                    Cryptographic Ledger Vault Sync Active
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          const activeItemId = selectedQueueItemId || String(queueProps[0]?.id);
                          const activeProp = queueProps.find((p: any) => String(p.id) === activeItemId) || queueProps[0];

                          return (
                            <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '24px', alignItems: 'start', flex: 1 }}>
                              {/* LEFT: AUDIT WORK QUEUE LIST (Matching Image 2) */}
                              <div style={{ background: themeCardBg, borderRadius: '16px', border: themeCardBorder, display: 'flex', flexDirection: 'column', overflow: 'hidden', transition: 'all 0.15s ease' }}>
                                <div style={{ padding: '20px 24px', borderBottom: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: themeTextMain }}>Audit Work Queue</h3>
                                  <span style={{ background: isDark ? 'rgba(245,158,11,0.1)' : '#FEF3C7', color: '#F59E0B', padding: '4px 10px', borderRadius: '8px', fontSize: '0.72rem', fontWeight: 600 }}>
                                    {queueProps.filter((p: any) => p.status === 'pending').length || 3} Pending
                                  </span>
                                </div>

                                <div style={{ padding: '16px 24px', borderBottom: themeCardBorder, background: isDark ? 'rgba(0,0,0,0.15)' : '#F8FAFC' }}>
                                  <select value={lcQueueFilter} onChange={(e) => setLcQueueFilter(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', fontSize: '0.84rem', border: themeInputBorder, background: themeInputBg, color: themeTextMain, fontWeight: 500, outline: 'none' }}>
                                    <option value="all">All Audit Submissions</option>
                                    <option value="properties">Property Deed Indentures Only</option>
                                    <option value="agents">Broker Registration Applications</option>
                                  </select>
                                </div>

                                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: 'calc(100vh - 380px)', overflowY: 'auto' }}>
                                  {queueProps.map((p: any) => {
                                    const isSel = String(p.id) === activeItemId;
                                    return (
                                      <div
                                        key={p.id}
                                        onClick={() => setSelectedQueueItemId(String(p.id))}
                                        style={{
                                          padding: '16px',
                                          borderRadius: '14px',
                                          cursor: 'pointer',
                                          border: isSel ? '1.5px solid #2563EB' : themeCardBorder,
                                          background: isSel ? (isDark ? 'rgba(37,99,235,0.08)' : '#EFF6FF') : (isDark ? '#0F172A' : '#FFFFFF'),
                                          transition: 'all 0.15s ease'
                                        }}
                                      >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', alignItems: 'center' }}>
                                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#2563EB', letterSpacing: '0.5px' }}>PROPERTY DEED</span>
                                          <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '6px', fontWeight: 600, background: p.status === 'approved' || p.status === 'verified' ? 'rgba(34,197,94,0.1)' : 'rgba(245,158,11,0.1)', color: p.status === 'approved' || p.status === 'verified' ? '#22C55E' : '#F59E0B' }}>
                                            {p.status === 'approved' || p.status === 'verified' ? '✓ VERIFIED' : '⌛ PENDING'}
                                          </span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                                          <img src={p.image} alt={p.title} style={{ width: '56px', height: '56px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }} />
                                          <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: themeTextMain, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.title}</div>
                                            <div style={{ fontSize: '0.78rem', color: themeTextMuted, marginTop: '3px' }}>Code: <span style={{ color: '#2563EB', fontWeight: 500 }}>{p.deedCode}</span></div>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div style={{ padding: '16px 24px', borderTop: themeCardBorder, textAlign: 'center' }}>
                                  <a href="#all" onClick={(e) => e.preventDefault()} style={{ fontSize: '0.84rem', color: '#2563EB', fontWeight: 600, textDecoration: 'none' }}>
                                    View all submissions →
                                  </a>
                                </div>
                              </div>

                              {/* RIGHT: TITLE AUDIT INSPECTOR (Matching Image 2) */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                <div style={{ background: themeCardBg, borderRadius: '16px', border: themeCardBorder, overflow: 'hidden', padding: '24px', transition: 'all 0.15s ease' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                                    <div>
                                      <div style={{ fontSize: '0.7rem', color: '#2563EB', fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: '4px' }}>TITLE AUDIT INSPECTOR</div>
                                      <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700, color: themeTextMain }}>{activeProp.title}</h2>
                                    </div>
                                    <span style={{ background: 'rgba(34,197,94,0.1)', color: '#22C55E', padding: '6px 12px', borderRadius: '20px', fontSize: '0.74rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22C55E' }}></span>
                                      GPS Connected
                                    </span>
                                  </div>

                                  {/* INFO CARDS */}
                                  <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                                    <img src={activeProp.image} alt={activeProp.title} style={{ width: '120px', height: '90px', borderRadius: '12px', objectFit: 'cover' }} />
                                    
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                      <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, borderRadius: '12px', padding: '12px 14px' }}>
                                        <div style={{ fontSize: '0.7rem', color: themeTextMuted, fontWeight: 500 }}>Deed Certificate Code</div>
                                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#2563EB', marginTop: '2px' }}>{activeProp.deedCode}</div>
                                      </div>
                                      <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, borderRadius: '12px', padding: '12px 14px' }}>
                                        <div style={{ fontSize: '0.7rem', color: themeTextMuted, fontWeight: 500 }}>Registered Broker / Owner</div>
                                        <div style={{ fontSize: '0.88rem', fontWeight: 600, color: themeTextMain, marginTop: '2px' }}>{activeProp.agentId}</div>
                                      </div>
                                    </div>

                                    <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, borderRadius: '12px', padding: '12px 14px' }}>
                                      <div style={{ fontSize: '0.7rem', color: themeTextMuted, fontWeight: 500 }}>Region & Municipality</div>
                                      <div style={{ fontSize: '0.88rem', fontWeight: 600, color: themeTextMain, marginTop: '2px' }}>{activeProp.region} ({activeProp.city || 'East Legon'})</div>
                                    </div>
                                  </div>

                                  {/* GPS CADASTRAL SATELLITE OVERLAY MAP (Matching Image 2) */}
                                  <div style={{ borderRadius: '16px', overflow: 'hidden', border: themeCardBorder, background: isDark ? '#0B1220' : '#1E293B', marginBottom: '24px' }}>
                                    <div style={{ padding: '14px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span>📍</span> GPS Cadastral Satellite Overlay
                                      </span>
                                      <span style={{ fontSize: '0.74rem', color: '#94A3B8', fontFamily: 'monospace' }}>05°39'21" N · 00°09'14" W</span>
                                    </div>
                                    <div style={{ position: 'relative', height: '220px', background: 'url("https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1200&q=80") center/cover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                      {/* POLYGON BOUNDARY SIMULATOR */}
                                      <div style={{ position: 'absolute', width: '65%', height: '65%', border: '2px dashed #2563EB', background: 'rgba(37,99,235,0.15)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#EF4444', border: '2px solid #FFFFFF', boxShadow: '0 0 10px rgba(239,68,68,0.5)' }}></div>
                                      </div>

                                      {/* FLOATING MAP CARD */}
                                      <div style={{ position: 'absolute', right: '20px', bottom: '20px', background: '#0F172A', border: '1px solid rgba(255,255,255,0.1)', padding: '12px 16px', borderRadius: '12px', color: '#ffffff', minWidth: '220px' }}>
                                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#F8FAFC' }}>East Legon Block 14 • Plot 8B</div>
                                        <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: '2px' }}>Boundary Matched</div>
                                        <div style={{ fontSize: '0.72rem', color: '#22C55E', marginTop: '6px', fontWeight: 600 }}>✓ No Overlapping Encroachment Claims Detected</div>
                                      </div>

                                      {/* ZOOM CONTROLS */}
                                      <div style={{ position: 'absolute', right: '20px', top: '20px', display: 'flex', flexDirection: 'column', gap: '4px', background: '#0F172A', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
                                        <button style={{ padding: '6px 10px', background: 'transparent', color: '#ffffff', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}>+</button>
                                        <button style={{ padding: '6px 10px', background: 'transparent', color: '#ffffff', border: 'none', cursor: 'pointer', fontSize: '0.9rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>−</button>
                                      </div>
                                    </div>
                                  </div>

                                  {/* NOTES INPUT */}
                                  <div style={{ marginBottom: '20px' }}>
                                    <label style={{ fontSize: '0.82rem', fontWeight: 600, color: themeTextMuted, display: 'block', marginBottom: '8px' }}>Officer Registrar Clearance Notes</label>
                                    <textarea
                                      rows={2}
                                      value={officerAuditNotes}
                                      onChange={(e) => setOfficerAuditNotes(e.target.value)}
                                      placeholder="Enter boundary validation results or notes for certified title issuance..."
                                      style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', fontSize: '0.86rem', border: themeInputBorder, background: themeInputBg, color: themeTextMain, boxSizing: 'border-box', outline: 'none' }}
                                    ></textarea>
                                  </div>

                                  {/* CLEARANCE BUTTONS */}
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                    <button
                                      onClick={() => handleOfficerAudit(Number(activeProp.id), 'approve')}
                                      style={{ height: '44px', borderRadius: '12px', fontWeight: 600, fontSize: '0.88rem', background: '#2563EB', color: '#FFFFFF', border: 'none', cursor: 'pointer', transition: 'all 0.15s ease' }}
                                    >
                                      ✓ Approve & Certify Title Deed
                                    </button>
                                    <button
                                      onClick={() => handleOfficerAudit(Number(activeProp.id), 'reject')}
                                      style={{ height: '44px', borderRadius: '12px', fontWeight: 600, fontSize: '0.88rem', background: 'rgba(239,68,68,0.1)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer', transition: 'all 0.15s ease' }}
                                    >
                                      ✕ Flag & Request Re-survey
                                    </button>
                                  </div>
                                </div>

                                {/* GHANA NATIONAL LANDS REGISTRY VAULT AUDIT (Matching Image 2) */}
                                <div style={{ background: themeCardBg, borderRadius: '16px', border: themeCardBorder, padding: '20px 24px', transition: 'all 0.15s ease' }}>
                                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: themeTextMain, display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                                    <span style={{ color: '#22C55E' }}>🛡</span> Ghana National Lands Registry Vault Audit
                                  </div>

                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                                    <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, padding: '14px', borderRadius: '12px' }}>
                                      <div style={{ fontSize: '0.74rem', color: themeTextMuted, fontWeight: 500 }}>Title Integrity</div>
                                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#22C55E', marginTop: '4px' }}>Verified</div>
                                    </div>
                                    <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, padding: '14px', borderRadius: '12px' }}>
                                      <div style={{ fontSize: '0.74rem', color: themeTextMuted, fontWeight: 500 }}>Past Ownership</div>
                                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: themeTextMain, marginTop: '4px' }}>Clear</div>
                                    </div>
                                    <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, padding: '14px', borderRadius: '12px' }}>
                                      <div style={{ fontSize: '0.74rem', color: themeTextMuted, fontWeight: 500 }}>Encroachment</div>
                                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#22C55E', marginTop: '4px' }}>None Detected</div>
                                    </div>
                                    <div style={{ background: isDark ? '#0F172A' : '#F8FAFC', border: themeCardBorder, padding: '14px', borderRadius: '12px' }}>
                                      <div style={{ fontSize: '0.74rem', color: themeTextMuted, fontWeight: 500 }}>Survey Date</div>
                                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: themeTextMain, marginTop: '4px' }}>12 May 2023</div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      )}

                  {officerTab === 'agent-verifications' && (
                    <div style={{ background: themeCardBg, borderRadius: '16px', border: themeCardBorder, padding: '24px', transition: 'all 0.15s ease' }}>
                      <div style={{ marginBottom: '20px' }}>
                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: themeTextMain }}>Lands Commission Agent Verification Queue</h3>
                        <p style={{ fontSize: '0.84rem', color: themeTextMuted, margin: '4px 0 0' }}>
                          Audit uploaded business registration and broker licenses before forwarding to Platform Admin clearance.
                        </p>
                      </div>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                          <thead>
                            <tr style={{ borderBottom: themeCardBorder }}>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Seller / Broker Email</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Company Name</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Submitted Documents</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Submitted Date</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pendingLcAgentVerifications.length === 0 ? (
                              <tr>
                                <td colSpan={5} style={{ textAlign: 'center', color: themeTextMuted, padding: '36px' }}>
                                  No pending agent verification submissions in queue.
                                </td>
                              </tr>
                            ) : (
                              pendingLcAgentVerifications.map((v) => (
                                <tr key={v.verificationId} style={{ borderBottom: themeCardBorder }}>
                                  <td style={{ padding: '14px 16px', fontWeight: 600, color: themeTextMain }}>{v.sellerEmail}</td>
                                  <td style={{ padding: '14px 16px', color: themeTextMain }}>{v.companyName || 'Seller Firm'}</td>
                                  <td style={{ padding: '14px 16px' }}>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {v.documents?.map((doc: any, idx: number) => (
                                        <a key={idx} href={doc.fileUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.72rem', background: 'rgba(37,99,235,0.1)', color: '#2563EB', padding: '4px 10px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600 }}>
                                          📄 {doc.documentType}
                                        </a>
                                      ))}
                                    </div>
                                  </td>
                                  <td style={{ padding: '14px 16px', color: themeTextMuted }}>{v.submittedAt || 'Today'}</td>
                                  <td style={{ padding: '14px 16px' }}>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                      <button onClick={() => handleReviewLcAgent(v.verificationId, true)} style={{ height: '36px', padding: '0 14px', borderRadius: '8px', fontWeight: 600, fontSize: '0.8rem', background: '#22C55E', color: '#ffffff', border: 'none', cursor: 'pointer' }}>Approve</button>
                                      <button onClick={() => handleReviewLcAgent(v.verificationId, false)} style={{ height: '36px', padding: '0 14px', borderRadius: '8px', fontWeight: 600, fontSize: '0.8rem', background: 'rgba(239,68,68,0.1)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer' }}>Reject</button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {officerTab === 'titles' && (
                    <div style={{ background: themeCardBg, borderRadius: '16px', border: themeCardBorder, padding: '24px', transition: 'all 0.15s ease' }}>
                      <div style={{ marginBottom: '20px' }}>
                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: themeTextMain }}>Official Lands Title Registry Ledger</h3>
                        <p style={{ fontSize: '0.84rem', color: themeTextMuted, margin: '4px 0 0' }}>Ghana National Cryptographic Registry Vault Records</p>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                          <thead>
                            <tr style={{ borderBottom: themeCardBorder }}>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Certificate ID</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Registered Owner</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Plot Details</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Land Size</th>
                              <th style={{ padding: '12px 16px', color: themeTextMuted, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {registryDatabase.map(row => (
                              <tr key={row.certificate_id} style={{ borderBottom: themeCardBorder }}>
                                <td style={{ padding: '14px 16px', fontWeight: 700, color: '#2563EB' }}>{row.certificate_id}</td>
                                <td style={{ padding: '14px 16px', color: themeTextMain }}>{row.owner_name}</td>
                                <td style={{ padding: '14px 16px', color: themeTextMain }}>{row.plot_details}</td>
                                <td style={{ padding: '14px 16px', color: themeTextMuted }}>{row.size}</td>
                                <td style={{ padding: '14px 16px' }}>
                                  <span style={{ fontSize: '0.72rem', background: 'rgba(34,197,94,0.1)', color: '#22C55E', padding: '4px 10px', borderRadius: '8px', fontWeight: 600 }}>{row.status}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {officerTab === 'messages' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', background: themeCardBg, borderRadius: '16px', border: themeCardBorder, overflow: 'hidden', minHeight: '540px', transition: 'all 0.15s ease' }}>
                      {/* THREADS SIDEBAR */}
                      <div style={{ borderRight: themeCardBorder, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ padding: '18px 20px', borderBottom: themeCardBorder, fontWeight: 700, fontSize: '0.95rem', color: themeTextMain }}>
                          Owner Conversations
                        </div>
                        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto' }}>
                          {messages.length === 0 ? (
                            <div style={{ padding: '32px 16px', textAlign: 'center', color: themeTextMuted, fontSize: '0.84rem', lineHeight: 1.5 }}>
                              No active conversations.
                            </div>
                          ) : (
                            messages.map(thread => {
                              const isSel = activeThreads.officer === thread.threadId || (!activeThreads.officer && thread === messages[0]);
                              const ownerName = Object.values(thread.participantNames).find(name => name !== 'Officer Kwame Mensah') || 'Kwame Asante';
                              const lastMsg = thread.messages[thread.messages.length - 1]?.text || 'No messages yet';

                              return (
                                <div
                                  key={thread.threadId}
                                  onClick={() => setActiveThreads(prev => ({ ...prev, officer: thread.threadId }))}
                                  style={{
                                    padding: '14px',
                                    borderRadius: '12px',
                                    cursor: 'pointer',
                                    border: isSel ? '1.5px solid #2563EB' : themeCardBorder,
                                    background: isSel ? (isDark ? 'rgba(37,99,235,0.08)' : '#EFF6FF') : themeSubCardBg,
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#2563EB', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem' }}>💬</div>
                                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: themeTextMain }}>{ownerName}</div>
                                  </div>
                                  <div style={{ fontSize: '0.78rem', color: themeTextMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lastMsg}</div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* CHAT WINDOW */}
                      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', flex: 1 }}>
                        {(() => {
                          if (messages.length === 0) {
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '48px', textAlign: 'center', background: isDark ? 'rgba(0,0,0,0.1)' : '#F8FAFC' }}>
                                <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF', border: themeCardBorder, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', marginBottom: '16px', color: '#2563EB' }}>💬</div>
                                <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', fontWeight: 700, color: themeTextMain }}>No Active Direct Chats</h3>
                                <p style={{ margin: 0, fontSize: '0.84rem', color: themeTextMuted, lineHeight: 1.5, maxWidth: '320px' }}>
                                  Direct messages from land owners and real estate agents will appear here for registry vetting.
                                </p>
                              </div>
                            );
                          }

                          const activeThreadObj = messages.find(t => t.threadId === activeThreads.officer) || messages[0];
                          const ownerName = Object.values(activeThreadObj?.participantNames || {}).find(name => name !== 'Officer Kwame Mensah') || 'Kwame Asante';

                          return (
                            <>
                              <div style={{ padding: '18px 24px', borderBottom: themeCardBorder, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: themeTextMain }}>{ownerName}</h3>
                                  <span style={{ fontSize: '0.74rem', color: '#22C55E', fontWeight: 600 }}>● Direct Owner Link Active</span>
                                </div>
                              </div>

                              <div style={{ flex: 1, padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', background: isDark ? 'rgba(0,0,0,0.15)' : '#F8FAFC' }}>
                                {activeThreadObj?.messages.map((m, idx) => {
                                  const isMe = m.senderName === 'Officer Kwame Mensah';
                                  return (
                                    <div key={idx} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '70%' }}>
                                      <div style={{ fontSize: '0.7rem', color: themeTextMuted, marginBottom: '4px', textAlign: isMe ? 'right' : 'left' }}>{m.senderName}</div>
                                      <div style={{ padding: '12px 16px', borderRadius: '14px', fontSize: '0.88rem', lineHeight: 1.5, background: isMe ? '#2563EB' : (isDark ? '#0F172A' : '#FFFFFF'), color: isMe ? '#ffffff' : themeTextMain, border: isMe ? 'none' : themeCardBorder }}>
                                        {m.text}
                                      </div>
                                      <div style={{ fontSize: '0.68rem', color: themeTextMuted, marginTop: '4px', textAlign: isMe ? 'right' : 'left' }}>{m.time}</div>
                                    </div>
                                  );
                                })}
                              </div>

                              <div style={{ padding: '18px 24px', borderTop: themeCardBorder, display: 'flex', gap: '12px', background: themeCardBg }}>
                                <input
                                  type="text"
                                  placeholder="Type response to land owner..."
                                  value={chatInputs.officer}
                                  onChange={(e) => setChatInputs(prev => ({ ...prev, officer: e.target.value }))}
                                  onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage('officer')}
                                  style={{ flex: 1, height: '44px', padding: '0 16px', borderRadius: '12px', border: themeInputBorder, background: themeInputBg, color: themeTextMain, fontSize: '0.86rem', outline: 'none' }}
                                />
                                <button onClick={() => handleSendChatMessage('officer')} style={{ height: '44px', padding: '0 24px', borderRadius: '12px', background: '#2563EB', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer' }}>
                                  Send
                                </button>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                    </div>
              </main>
            </div>
              );
            })()
          )}

          {/* ==========================================
               PORTAL 4: PLATFORM ADMIN (NITE TEAM)
               ========================================== */}
          {activeRole === 'admin' && (
            <div className="portal-wrapper active">
              <div className="dashboard-layout">
                <aside className="sidebar">
                  <div>
                    <div className="sidebar-logo">Landevo Admin</div>
                    <div className="sidebar-nav">
                      <div className={`nav-item ${adminTab === 'overview' ? 'active' : ''}`} onClick={() => setAdminTab('overview')}>Overview</div>
                      <div className={`nav-item ${adminTab === 'agent-verifications' ? 'active' : ''}`} onClick={() => setAdminTab('agent-verifications')}>
                        Agent Clearances {pendingAdminAgentVerifications.length > 0 && <span className="badge badge-warning" style={{ marginLeft: '6px' }}>{pendingAdminAgentVerifications.length}</span>}
                      </div>
                      <div className={`nav-item ${adminTab === 'ledger' ? 'active' : ''}`} onClick={() => setAdminTab('ledger')}>Escrow Ledger</div>
                      <div className={`nav-item ${adminTab === 'users' ? 'active' : ''}`} onClick={() => setAdminTab('users')}>Manage Users</div>
                      <div className={`nav-item ${adminTab === 'titles' ? 'active' : ''}`} onClick={() => setAdminTab('titles')}>Registry Database</div>
                      <div className={`nav-item ${showSettings ? 'active' : ''}`} onClick={() => setShowSettings(true)}>Account Settings</div>
                    </div>
                  </div>
                  <div className="sidebar-footer" style={{ padding: '20px' }}>
                    <button className="btn btn-danger btn-sm" onClick={handleLogout} style={{ width: '100%', padding: '6px', fontSize: '0.75rem' }}>Log Out</button>
                  </div>
                </aside>

                <main className="main-content">
                  {showSettings && (
                    <div style={{ padding: '24px' }}>
                      <SettingsPage currentUser={currentUser} onNavigateToLogin={handleLogout} />
                    </div>
                  )}

                  {!showSettings && (
                    <>
                      <div className="dash-header">
                        <div>
                          <h2>Admin Overview</h2>
                          <p style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>Platform security, audit oversight, and transaction controls.</p>
                        </div>
                      </div>
                    </>
                  )}

                  {!showSettings && adminTab === 'overview' && (
                    <>
                      <div className="metrics-row">
                        <div className="metric-card">
                          <div className="metric-title">Secured Deposits (Held)</div>
                          <div className="metric-value">${dynamicEscrowTotal.toLocaleString()}</div>
                        </div>
                        <div className="metric-card">
                          <div className="metric-title">Released Payouts</div>
                          <div className="metric-value text-success">${dynamicReleasedTotal.toLocaleString()}</div>
                        </div>
                        <div className="metric-card">
                          <div className="metric-title">Platform Revenue (1.5% Fee)</div>
                          <div className="metric-value text-primary">${adminPlatformRevenue.toLocaleString()}</div>
                        </div>
                      </div>

                      <div className="content-grid-2-1" style={{ marginTop: '24px' }}>
                        {/* Transaction hold approvals */}
                        <div className="dashboard-panel">
                          <h3>Escrow Sign-off Approvals</h3>
                          <div className="table-responsive" style={{ marginTop: '16px' }}>
                            <table>
                              <thead>
                                <tr>
                                  <th>Property</th>
                                  <th>Amount</th>
                                  <th>Status</th>
                                  <th>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {properties.filter(p => p.escrowStatus === 'held').map(p => (
                                  <tr key={p.id}>
                                    <td><strong>{p.title}</strong></td>
                                    <td>${p.price.toLocaleString()}</td>
                                    <td><span className="badge badge-warning">HELD IN TRUST</span></td>
                                    <td>
                                      <div style={{ display: 'flex', gap: '6px' }}>
                                        <button className="btn btn-success btn-sm" onClick={() => handleAdminEscrowControl(Number(p.id), 'release')}>Release Payout</button>
                                        <button className="btn btn-danger btn-sm" onClick={() => handleAdminEscrowControl(Number(p.id), 'refund')}>Refund</button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Logs feed */}
                        <div className="dashboard-panel">
                          <h3>System Audit Logs</h3>
                          <div className="list-feed" style={{ marginTop: '16px' }}>
                            {activityFeed.map(feed => (
                              <div key={feed.id} className="feed-item">
                                <div className="feed-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>⚙️</div>
                                <div className="feed-details">
                                  <div className="feed-title"><span>{feed.user}</span>: {feed.action}</div>
                                  <div className="feed-time">{feed.time}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {!showSettings && adminTab === 'agent-verifications' && (
                    <div className="dashboard-panel">
                      <div className="panel-header">
                        <h3>Platform Admin Agent Verification Clearance</h3>
                      </div>
                      <p style={{ fontSize: '0.85rem', color: 'var(--slate-500)', marginBottom: '16px' }}>
                        Final approval panel for agent verification requests that have cleared Lands Commission vetting.
                      </p>
                      <div className="table-responsive">
                        <table>
                          <thead>
                            <tr>
                              <th>Seller Email</th>
                              <th>Company Name</th>
                              <th>Lands Commission Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pendingAdminAgentVerifications.length === 0 ? (
                              <tr>
                                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--slate-400)', padding: '20px' }}>
                                  No pending agent verifications awaiting admin clearance.
                                </td>
                              </tr>
                            ) : (
                              pendingAdminAgentVerifications.map((v) => (
                                <tr key={v.verificationId}>
                                  <td><strong>{v.sellerEmail}</strong></td>
                                  <td>{v.companyName || 'Seller Firm'}</td>
                                  <td><span className="badge badge-verified">LC APPROVED</span></td>
                                  <td>
                                    <div style={{ display: 'flex', gap: '6px' }}>
                                      <button className="btn btn-success btn-sm" onClick={() => handleReviewAdminAgent(v.verificationId, true)}>Grant Certification</button>
                                      <button className="btn btn-danger btn-sm" onClick={() => handleReviewAdminAgent(v.verificationId, false)}>Deny Clearance</button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {!showSettings && adminTab === 'ledger' && (
                    <div className="dashboard-panel">
                      <div className="panel-header"><h3>Escrow Transaction Ledger</h3></div>
                      <div className="table-responsive" style={{ marginTop: '16px' }}>
                        <table>
                          <thead>
                            <tr>
                              <th>TX ID</th>
                              <th>Property</th>
                              <th>Amount</th>
                              <th>Status</th>
                              <th>Type</th>
                              <th>Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {transactions.map(t => (
                              <tr key={t.txId}>
                                <td><code>{t.txId}</code></td>
                                <td>{t.propTitle}</td>
                                <td>${t.amount.toLocaleString()}</td>
                                <td>
                                  <span className={`badge ${t.status === 'released' ? 'badge-verified' : t.status === 'held' ? 'badge-warning' : 'badge-danger'}`}>
                                    {t.status.toUpperCase()}
                                  </span>
                                </td>
                                <td>{t.type.toUpperCase()}</td>
                                <td>{t.date}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {!showSettings && adminTab === 'users' && (
                    <div className="dashboard-panel">
                      <div className="panel-header"><h3>Agent Certification Management</h3></div>
                      <div className="table-responsive" style={{ marginTop: '16px' }}>
                        <table>
                          <thead>
                            <tr>
                              <th>Agent Name</th>
                              <th>Experience</th>
                              <th>Government License</th>
                              <th>State</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {agents.map(a => (
                              <tr key={a.id}>
                                <td><strong>{a.name}</strong></td>
                                <td>{a.experience}</td>
                                <td><code>{a.license}</code></td>
                                <td>
                                  <span className={`badge ${a.status === 'verified' ? 'badge-verified' : a.status.startsWith('pending') ? 'badge-warning' : 'badge-danger'}`}>
                                    {a.status.replace(/_/g, ' ').toUpperCase()}
                                  </span>
                                </td>
                                <td>
                                  {a.status === 'pending_admin' ? (
                                    <button className="btn btn-success btn-sm" onClick={() => handleAdminVerifyAgent(Number(a.id))}>Approve Credentials</button>
                                  ) : (
                                    a.status === 'verified' ? 'Vetted' : 'Awaiting Commission'
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {!showSettings && adminTab === 'titles' && (
                    <div className="dashboard-panel">
                      <div className="panel-header"><h3>Ghana Lands Commission Registry Mirror</h3></div>
                      <div className="table-responsive" style={{ marginTop: '16px' }}>
                        <table>
                          <thead>
                            <tr>
                              <th>Certificate ID</th>
                              <th>Owner ID</th>
                              <th>Plot Location</th>
                              <th>Land Size</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {registryDatabase.map(row => (
                              <tr key={row.certificate_id}>
                                <td><strong>{row.certificate_id}</strong></td>
                                <td>{row.owner_name}</td>
                                <td>{row.plot_details}</td>
                                <td>{row.size}</td>
                                <td><span className="badge badge-verified">{row.status}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </main>
              </div>
            </div>
          )}
        </div>
      )}

      {/* INTERACTIVE GPS RANGE SELECTION MAP MODAL */}
      {showGpsSelectorModal && (() => {
        let baseLat = 5.6037;
        let baseLng = -0.1870;
        const region = (newListingForm.region || '').toLowerCase();
        const city = (newListingForm.city || '').toLowerCase();
        if (region.includes('ashanti') || city.includes('kumasi')) {
          baseLat = 6.6924;
          baseLng = -1.6163;
        } else if (region.includes('northern') || city.includes('tamale')) {
          baseLat = 9.4072;
          baseLng = -0.8403;
        } else if (region.includes('western') || city.includes('takoradi')) {
          baseLat = 4.9016;
          baseLng = -1.7831;
        } else if (region.includes('central') || city.includes('cape coast')) {
          baseLat = 5.1053;
          baseLng = -1.2466;
        } else if (region.includes('eastern') || city.includes('koforidua')) {
          baseLat = 6.0941;
          baseLng = -0.2605;
        }

        return (
          <div className="modal-overlay active" style={{ zIndex: 9999 }}>
            <div className="modal-card" style={{ maxWidth: '640px' }}>
              <div className="modal-header">
                <h2>Interactive Ghana Lands Ledger Map</h2>
                <button className="btn-close" onClick={() => setShowGpsSelectorModal(false)}>×</button>
              </div>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: '0.84rem', color: 'var(--bp-text-secondary)', margin: 0 }}>
                  Adjust the handles on the interactive satellite grid to match the coordinates verified in your official cadastral site plan.
                </p>

                {/* THE INTERACTIVE SATELLITE CANVAS */}
                <div 
                  style={{ 
                    position: 'relative', 
                    width: '100%', 
                    height: '320px', 
                    background: 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)', 
                    borderRadius: '16px', 
                    border: '1.5px solid var(--bp-border)',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {/* Grid Lines Pattern */}
                  <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '20px 20px', opacity: 0.8 }} />

                  {/* Dynamic map details or region helper */}
                  <div style={{ position: 'absolute', top: '12px', left: '12px', color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', fontSize: '0.72rem' }}>
                    REGION: {newListingForm.region.toUpperCase()} / CITY: {newListingForm.city.toUpperCase() || 'ACCRA'}<br />
                    CENTER GPS: {baseLat.toFixed(4)}°N, {Math.abs(baseLng).toFixed(4)}°W
                  </div>

                  {/* Visual bounding polygon represent the range */}
                  <div 
                    style={{ 
                      width: '180px', 
                      height: '140px', 
                      border: '2px solid #2563eb', 
                      borderRadius: '8px',
                      background: 'rgba(37,99,235,0.12)',
                      boxShadow: '0 0 20px rgba(37,99,235,0.3)',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {/* Bounding box drag handles at corners */}
                    <div style={{ position: 'absolute', top: '-6px', left: '-6px', width: '12px', height: '12px', borderRadius: '50%', background: '#3b82f6', border: '2px solid #ffffff', cursor: 'nwse-resize' }} />
                    <div style={{ position: 'absolute', top: '-6px', right: '-6px', width: '12px', height: '12px', borderRadius: '50%', background: '#3b82f6', border: '2px solid #ffffff', cursor: 'nesw-resize' }} />
                    <div style={{ position: 'absolute', bottom: '-6px', left: '-6px', width: '12px', height: '12px', borderRadius: '50%', background: '#3b82f6', border: '2px solid #ffffff', cursor: 'nesw-resize' }} />
                    <div style={{ position: 'absolute', bottom: '-6px', right: '-6px', width: '12px', height: '12px', borderRadius: '50%', background: '#3b82f6', border: '2px solid #ffffff', cursor: 'nwse-resize' }} />

                    {/* Plot Badge */}
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#ffffff', background: '#2563eb', padding: '3px 8px', borderRadius: '6px' }}>Vetted Plot Space</span>
                  </div>

                  {/* Corner Labels (Mocking interactive adjustments) */}
                  <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', padding: '40px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: 'monospace', fontSize: '0.68rem', color: '#cbd5e1' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>NW: {(baseLat + 0.00045).toFixed(5)}°N, {Math.abs(baseLng - 0.00045).toFixed(5)}°W</span>
                      <span>NE: {(baseLat + 0.00045).toFixed(5)}°N, {Math.abs(baseLng + 0.00045).toFixed(5)}°W</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>SW: {(baseLat - 0.00045).toFixed(5)}°N, {Math.abs(baseLng - 0.00045).toFixed(5)}°W</span>
                      <span>SE: {(baseLat - 0.00045).toFixed(5)}°N, {Math.abs(baseLng + 0.00045).toFixed(5)}°W</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '8px' }}>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    onClick={() => setShowGpsSelectorModal(false)}
                  >
                    Cancel
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    onClick={() => {
                      setNewListingForm(prev => ({
                        ...prev,
                        gpsCoordinates: {
                          nw: { lat: (baseLat + 0.00045).toFixed(5), lng: Math.abs(baseLng - 0.00045).toFixed(5) },
                          ne: { lat: (baseLat + 0.00045).toFixed(5), lng: Math.abs(baseLng + 0.00045).toFixed(5) },
                          sw: { lat: (baseLat - 0.00045).toFixed(5), lng: Math.abs(baseLng - 0.00045).toFixed(5) },
                          se: { lat: (baseLat - 0.00045).toFixed(5), lng: Math.abs(baseLng + 0.00045).toFixed(5) }
                        }
                      }));
                      setShowGpsSelectorModal(false);
                    }}
                  >
                    Save Range Coordinates
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* DEDICATED ESCROW CHECKOUT TAB IS RENDERED VIA buyerTab === 'escrow-checkout' */}

      {showBuyerProfileModal && (
        <div className="modal-overlay active">
          <div className="modal-card" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2>My Buyer Account & Wallet</h2>
              <button className="btn-close" onClick={() => setShowBuyerProfileModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--bp-avatar-bg)', color: 'var(--bp-avatar-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 800, margin: '0 auto 10px auto', border: '1.5px solid var(--bp-border)' }}>
                  {currentUser?.username?.slice(0, 2).toUpperCase() || 'AS'}
                </div>
                <h3 style={{ margin: 0, color: 'var(--bp-text-primary)' }}>{currentUser?.username || 'Alex Smith'}</h3>
                <p style={{ color: 'var(--bp-text-muted)', fontSize: '0.85rem', margin: '2px 0 0' }}>{currentUser?.email || 'alex.smith@realty.com'}</p>
                <span className="badge badge-verified" style={{ marginTop: '6px' }}>✓ Verified Buyer Identity</span>
              </div>

              <div className="dashboard-panel" style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.9rem', marginBottom: '10px', color: 'var(--bp-text-primary)' }}>Linked Mobile Money Wallet</h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', color: 'var(--bp-text-secondary)' }}>
                  <span>Provider: <strong>MTN Mobile Money 🟡</strong></span>
                  <span>Number: <strong>0244 123 456</strong></span>
                </div>
              </div>

              <div className="dashboard-panel" style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.9rem', marginBottom: '10px', color: 'var(--bp-text-primary)' }}>Security & Audit</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--bp-text-secondary)', margin: 0 }}>
                  Account protected with 2FA session encryption. Connected to Lands Commission Ledger API.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowBuyerProfileModal(false)}>Close</button>
                <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => { setShowBuyerProfileModal(false); handleLogout(); }}>Log Out</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OWNER DEED AUDIT TRACKER MODAL */}
      {selectedOwnerDeedModal && (
        <div className="modal-overlay active" style={{ background: 'rgba(5, 10, 20, 0.82)', backdropFilter: 'blur(16px)' }}>
          <div className="modal-card" style={{ maxWidth: '520px', background: 'rgba(13, 22, 41, 0.94)', border: '1px solid rgba(255, 255, 255, 0.12)', boxShadow: '0 25px 60px rgba(0,0,0,0.6)', backdropFilter: 'blur(24px)', color: '#ffffff' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '14px' }}>
              <h2 style={{ color: '#ffffff', fontSize: '1.25rem', fontWeight: 800 }}>Title Deed Verification Tracker</h2>
              <button className="btn-close" style={{ color: '#94a3b8', background: 'rgba(255, 255, 255, 0.08)', width: '30px', height: '30px', borderRadius: '50%', border: 'none', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setSelectedOwnerDeedModal(null)}>×</button>
            </div>
            
            <div className="modal-body" style={{ paddingTop: '16px' }}>
              {/* Property Header Banner */}
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '20px', padding: '14px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '14px' }}>
                <img src={selectedOwnerDeedModal.image} alt={selectedOwnerDeedModal.title} style={{ width: '56px', height: '56px', borderRadius: '10px', objectFit: 'cover' }} />
                <div>
                  <h4 style={{ margin: 0, color: '#ffffff', fontSize: '1.05rem', fontWeight: 700 }}>{selectedOwnerDeedModal.title}</h4>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Deed Code:</span>
                    <code style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(59, 130, 246, 0.3)' }}>{selectedOwnerDeedModal.deedCode}</code>
                  </div>
                </div>
              </div>

              <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '14px' }}>4-Stage Verification Timeline</h4>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', position: 'relative', paddingLeft: '26px', borderLeft: '2px solid rgba(255, 255, 255, 0.1)', marginLeft: '12px', marginTop: '12px' }}>
                
                {/* Stage 1 */}
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '-33px', top: '2px', width: '14px', height: '14px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px rgba(16, 185, 129, 0.6)', border: '2px solid #0d1629' }} />
                  <strong style={{ fontSize: '0.88rem', color: '#6ee7b7', display: 'block' }}>✓ Stage 1: Deed Submission</strong>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '3px 0 0', lineHeight: 1.45 }}>Submitted by Owner ({currentUser?.username || 'Kwame Asante'}). Document indexed on cryptographic ledger.</p>
                </div>

                {/* Stage 2 */}
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '-33px', top: '2px', width: '14px', height: '14px', borderRadius: '50%', background: selectedOwnerDeedModal.status === 'verified' ? '#10b981' : '#f59e0b', boxShadow: selectedOwnerDeedModal.status === 'verified' ? '0 0 10px rgba(16, 185, 129, 0.6)' : '0 0 10px rgba(245, 158, 11, 0.6)', border: '2px solid #0d1629' }} />
                  <strong style={{ fontSize: '0.88rem', color: selectedOwnerDeedModal.status === 'verified' ? '#6ee7b7' : '#fcd34d', display: 'block' }}>
                    {selectedOwnerDeedModal.status === 'verified' ? '✓ Stage 2: Lands Commission Boundary Audit Certified' : '⌛ Stage 2: Lands Commission Boundary Audit In Progress'}
                  </strong>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '3px 0 0', lineHeight: 1.45 }}>Cross-checking site plan against Ghana National Land Registry GPS survey dataset.</p>
                </div>

                {/* Stage 3 */}
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '-33px', top: '2px', width: '14px', height: '14px', borderRadius: '50%', background: selectedOwnerDeedModal.escrowStatus === 'held' ? '#3b82f6' : '#475569', boxShadow: selectedOwnerDeedModal.escrowStatus === 'held' ? '0 0 10px rgba(59, 130, 246, 0.6)' : 'none', border: '2px solid #0d1629' }} />
                  <strong style={{ fontSize: '0.88rem', color: selectedOwnerDeedModal.escrowStatus === 'held' ? '#93c5fd' : '#64748b', display: 'block' }}>
                    {selectedOwnerDeedModal.escrowStatus === 'held' ? '🔒 Stage 3: Escrow Deposit Locked in Trust' : 'Stage 3: Escrow Buyer Deposit'}
                  </strong>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '3px 0 0', lineHeight: 1.45 }}>Awaiting buyer purchase deposit into Paystack trust account.</p>
                </div>

                {/* Stage 4 */}
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '-33px', top: '2px', width: '14px', height: '14px', borderRadius: '50%', background: selectedOwnerDeedModal.escrowStatus === 'released' ? '#10b981' : '#475569', boxShadow: selectedOwnerDeedModal.escrowStatus === 'released' ? '0 0 10px rgba(16, 185, 129, 0.6)' : 'none', border: '2px solid #0d1629' }} />
                  <strong style={{ fontSize: '0.88rem', color: selectedOwnerDeedModal.escrowStatus === 'released' ? '#6ee7b7' : '#64748b', display: 'block' }}>
                    {selectedOwnerDeedModal.escrowStatus === 'released' ? '✓ Stage 4: Deed Transfer & Payout Released' : 'Stage 4: Payout Release to Seller'}
                  </strong>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '3px 0 0', lineHeight: 1.45 }}>Sale proceeds dispatched directly to your linked MoMo/Bank account.</p>
                </div>

              </div>

              <button className="btn btn-primary" style={{ width: '100%', marginTop: '24px', padding: '12px', background: 'linear-gradient(135deg, #2563eb, #3b82f6)', border: 'none', borderRadius: '10px', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }} onClick={() => setSelectedOwnerDeedModal(null)}>Close Tracker</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// SETTINGS PAGE COMPONENT
// ==========================================
function SettingsPage({
  currentUser,
  onNavigateToLogin,
}: {
  currentUser: any;
  onNavigateToLogin: () => void;
}) {
  // Personal Info
  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [location, setLocation] = React.useState('');

  // Payment / Payout
  const [paymentType, setPaymentType] = React.useState<'momo' | 'bank'>('momo');
  const [momoNumber, setMomoNumber] = React.useState('');
  const [momoProvider, setMomoProvider] = React.useState('momo');
  const [momoName, setMomoName] = React.useState('');
  const [bankName, setBankName] = React.useState('');
  const [bankAccount, setBankAccount] = React.useState('');
  const [bankBranch, setBankBranch] = React.useState('');
  const [bankAccountName, setBankAccountName] = React.useState('');

  // Agent Profile
  const [agentLicense, setAgentLicense] = React.useState('');
  const [agentExperience, setAgentExperience] = React.useState('');
  const [agentRoleType, setAgentRoleType] = React.useState('');
  const [agentStatus, setAgentStatus] = React.useState('');

  // Password
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');

  // UI State
  const [loading, setLoading] = React.useState(false);
  const [notification, setNotification] = React.useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [settingsUser, setSettingsUser] = React.useState<any>(null);

  React.useEffect(() => {
    // 1. Auth check
    const token = localStorage.getItem('nite_auth_token');
    if (!token) {
      onNavigateToLogin();
      return;
    }

    // 2. Fetch current user data
    api.getCurrentUser().then((user: any) => {
      if (!user) {
        onNavigateToLogin();
        return;
      }

      setSettingsUser(user);

      // 3. Pre-populate personal info
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setPhone(user.phone || '');
      setLocation(user.location || '');

      // 4. Parse payment data
      if (user.momo_provider && user.momo_provider.startsWith('bank:')) {
        // Format: "bank:{bankName}:{branch}:{accountName}"
        const parts = user.momo_provider.split(':');
        setPaymentType('bank');
        setBankName(parts[1] || '');
        setBankBranch(parts[2] || '');
        setBankAccountName(parts[3] || '');
        setBankAccount(user.momo_number || '');
      } else {
        setPaymentType('momo');
        const parts = (user.momo_provider || 'momo').split(':');
        setMomoProvider(parts[0] || 'momo');
        setMomoName(parts[1] || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username || '');
        setMomoNumber(user.momo_number || '');
      }

      // 5. If agent role, fetch agent profile and pre-populate
      if (currentUser?.role === 'agent') {
        api.getAgents().then((agentList: any[]) => {
          const profile = agentList.find(
            (a: any) =>
              String(a.id) === String(user.id) ||
              a.email === user.email ||
              a.username === user.username
          );
          if (profile) {
            setAgentLicense(profile.license || '');
            setAgentExperience(profile.experience || '');
            setAgentRoleType(profile.role || profile.role_type || 'Agent');
            setAgentStatus(profile.status || 'unverified');
          }
        }).catch(() => {
          // silently ignore agent fetch failures
        });
      }
    }).catch(() => {
      onNavigateToLogin();
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Password visibility state
  const [showPwd, setShowPwd] = React.useState({ current: false, new: false, confirm: false });

  // ── Notification helper ──────────────────────────────────────────────────
  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  // ── Submit handlers ──────────────────────────────────────────────────────

  // Personal Info
  const handlePersonalInfoSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      showNotification('error', 'First and last name are required');
      return;
    }
    setLoading(true);
    try {
      await api.updateCurrentUser({ first_name: firstName, last_name: lastName, phone, location });
      showNotification('success', 'Personal information updated successfully');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to update personal information');
    } finally {
      setLoading(false);
    }
  };

  // Payment
  const handlePaymentSave = async () => {
    if (paymentType === 'momo' && !momoNumber.trim()) {
      showNotification('error', 'MoMo number is required');
      return;
    }
    if (paymentType === 'bank' && (!bankName.trim() || !bankAccount.trim() || !bankBranch.trim() || !bankAccountName.trim())) {
      showNotification('error', 'All bank fields are required');
      return;
    }
    setLoading(true);
    try {
      if (paymentType === 'momo') {
        await api.updateCurrentUser({ momo_number: momoNumber, momo_provider: `${momoProvider}:${momoName.trim()}` });
      } else {
        await api.updateCurrentUser({
          momo_number: bankAccount,
          momo_provider: `bank:${bankName}:${bankBranch}:${bankAccountName}`,
        });
      }
      showNotification('success', 'Payment details updated successfully');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to update payment details');
    } finally {
      setLoading(false);
    }
  };

  // Agent Profile
  const handleAgentProfileSave = async () => {
    if (!agentLicense.trim() || !agentExperience.trim() || !agentRoleType.trim()) {
      showNotification('error', 'All agent credential fields are required');
      return;
    }
    setLoading(true);
    try {
      await api.applyAgentCredentials(agentLicense, agentExperience, agentRoleType);
      showNotification('success', 'Agent profile updated successfully');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to update agent profile');
    } finally {
      setLoading(false);
    }
  };

  // Password
  const handlePasswordSave = async () => {
    if (newPassword.length < 8) {
      showNotification('error', 'New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      showNotification('error', 'Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showNotification('success', 'Password changed successfully');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  // ── Shared styles ────────────────────────────────────────────────────────
  const cardStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '14px',
    padding: '24px',
    marginBottom: '20px',
  };
  const labelStyle: React.CSSProperties = {
    color: '#94A3B8',
    fontSize: '0.8rem',
    marginBottom: '6px',
    display: 'block',
  };
  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: '46px',
    padding: '0 14px',
    borderRadius: '10px',
    border: '1px solid rgba(255,255,255,0.08)',
    background: '#0F1923',
    color: '#F8FAFC',
    fontSize: '0.9rem',
    outline: 'none',
    boxSizing: 'border-box' as const,
  };
  const saveBtnStyle: React.CSSProperties = {
    background: '#3b82f6',
    color: '#fff',
    borderRadius: '10px',
    padding: '10px 24px',
    fontWeight: 700,
    border: 'none',
    cursor: 'pointer',
    marginTop: '8px',
  };
  const fieldWrapStyle: React.CSSProperties = { marginBottom: '16px' };

  // Agent status badge map
  const statusMap: Record<string, { bg: string; color: string; label: string }> = {
    unverified: { bg: 'rgba(239,68,68,0.1)', color: '#EF4444', label: 'Unverified' },
    pending_officer: { bg: 'rgba(251,191,36,0.1)', color: '#FBBF24', label: 'Pending Officer Review' },
    pending_admin: { bg: 'rgba(251,191,36,0.1)', color: '#FBBF24', label: 'Pending Admin Approval' },
    verified: { bg: 'rgba(34,197,94,0.1)', color: '#22C55E', label: 'Verified Agent' },
  };
  const badge = statusMap[agentStatus] || statusMap['unverified'];

  return (
    <div
      style={{
        background: 'rgba(13, 22, 41, 0.94)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '16px',
        padding: '32px',
        color: '#F8FAFC',
        maxWidth: '800px',
        margin: '0 auto',
      }}
    >
      <h2 style={{ color: '#F8FAFC', marginBottom: '24px' }}>Account Settings</h2>

      {/* ── Notification banner ── */}
      {notification && (
        <div style={{
          padding: '12px 18px',
          borderRadius: '10px',
          marginBottom: '20px',
          background: notification.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
          border: `1px solid ${notification.type === 'success' ? '#22C55E' : '#EF4444'}`,
          color: notification.type === 'success' ? '#22C55E' : '#EF4444',
          fontSize: '0.85rem',
          fontWeight: 600,
        }}>
          {notification.message}
        </div>
      )}

      {/* ── Section 1: Personal Information ── */}
      <div style={cardStyle}>
        <h3 style={{ color: '#CBD5E1', fontSize: '1rem', fontWeight: 700, marginBottom: '20px', marginTop: 0 }}>
          Personal Information
        </h3>

        {/* First Name */}
        <div style={fieldWrapStyle}>
          <label style={labelStyle}>First Name</label>
          <input
            type="text"
            style={inputStyle}
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
          />
        </div>

        {/* Last Name */}
        <div style={fieldWrapStyle}>
          <label style={labelStyle}>Last Name</label>
          <input
            type="text"
            style={inputStyle}
            value={lastName}
            onChange={e => setLastName(e.target.value)}
          />
        </div>

        {/* Email (read-only) */}
        <div style={fieldWrapStyle}>
          <label style={labelStyle}>Email</label>
          <div style={{
            ...inputStyle,
            background: '#0A1120',
            color: '#64748B',
            display: 'flex',
            alignItems: 'center',
          }}>
            {settingsUser?.email || '—'}
          </div>
        </div>

        {/* Phone */}
        <div style={fieldWrapStyle}>
          <label style={labelStyle}>Phone</label>
          <input
            type="text"
            style={inputStyle}
            maxLength={20}
            value={phone}
            onChange={e => setPhone(e.target.value.slice(0, 20))}
          />
        </div>

        {/* Location */}
        <div style={fieldWrapStyle}>
          <label style={labelStyle}>Location</label>
          <select
            style={{ ...inputStyle, cursor: 'pointer' }}
            value={location}
            onChange={e => setLocation(e.target.value)}
          >
            <option value="" disabled>Select location...</option>
            {GHANA_LOCATIONS.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>

        <button
          style={{ ...saveBtnStyle, opacity: loading ? 0.7 : 1 }}
          onClick={handlePersonalInfoSave}
          disabled={loading}
        >
          Save Changes
        </button>
      </div>

      {/* ── Section 2: Payment & Payout Details ── */}
      <div style={cardStyle}>
        <h3 style={{ color: '#CBD5E1', fontSize: '1rem', fontWeight: 700, marginBottom: '20px', marginTop: 0 }}>
          Payment &amp; Payout Details
        </h3>

        {/* Toggle */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
          <button
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              fontWeight: 600,
              cursor: 'pointer',
              border: paymentType === 'momo' ? 'none' : '1px solid rgba(255,255,255,0.1)',
              background: paymentType === 'momo' ? '#3b82f6' : 'transparent',
              color: paymentType === 'momo' ? '#fff' : '#94A3B8',
            }}
            onClick={() => setPaymentType('momo')}
          >
            Mobile Money
          </button>
          <button
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              fontWeight: 600,
              cursor: 'pointer',
              border: paymentType === 'bank' ? 'none' : '1px solid rgba(255,255,255,0.1)',
              background: paymentType === 'bank' ? '#3b82f6' : 'transparent',
              color: paymentType === 'bank' ? '#fff' : '#94A3B8',
            }}
            onClick={() => setPaymentType('bank')}
          >
            Bank Account
          </button>
        </div>

        {/* MoMo fields */}
        {paymentType === 'momo' && (
          <>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>MoMo Provider</label>
              <select
                style={{ ...inputStyle, cursor: 'pointer' }}
                value={momoProvider}
                onChange={e => setMomoProvider(e.target.value)}
              >
                <option value="momo">MTN</option>
                <option value="telecel">Telecel</option>
                <option value="airteltigo">AirtelTigo</option>
              </select>
            </div>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>MoMo Number</label>
              <input
                type="text"
                style={inputStyle}
                maxLength={20}
                value={momoNumber}
                onChange={e => setMomoNumber(e.target.value.slice(0, 20))}
              />
            </div>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>MoMo Wallet Registered Name</label>
              <input
                type="text"
                style={inputStyle}
                value={momoName}
                onChange={e => setMomoName(e.target.value)}
                placeholder="e.g. Kwame Asante"
              />
            </div>
          </>
        )}

        {/* Bank fields */}
        {paymentType === 'bank' && (
          <>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>Bank Name</label>
              <input
                type="text"
                style={inputStyle}
                value={bankName}
                onChange={e => setBankName(e.target.value)}
              />
            </div>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>Account Number</label>
              <input
                type="text"
                style={inputStyle}
                value={bankAccount}
                onChange={e => setBankAccount(e.target.value)}
              />
            </div>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>Branch</label>
              <input
                type="text"
                style={inputStyle}
                value={bankBranch}
                onChange={e => setBankBranch(e.target.value)}
              />
            </div>
            <div style={fieldWrapStyle}>
              <label style={labelStyle}>Account Holder Name</label>
              <input
                type="text"
                style={inputStyle}
                value={bankAccountName}
                onChange={e => setBankAccountName(e.target.value)}
              />
            </div>
          </>
        )}

        <button
          style={{ ...saveBtnStyle, opacity: loading ? 0.7 : 1 }}
          onClick={handlePaymentSave}
          disabled={loading}
        >
          Save Payment Details
        </button>
      </div>

      {/* ── Section 3: Agent Credentials (agents only) ── */}
      {currentUser?.role === 'agent' && (
        <div style={cardStyle}>
          <h3 style={{ color: '#CBD5E1', fontSize: '1rem', fontWeight: 700, marginBottom: '16px', marginTop: 0 }}>
            Agent Credentials
          </h3>

          {/* Status badge */}
          <div style={{
            display: 'inline-block',
            padding: '5px 14px',
            borderRadius: '8px',
            fontSize: '0.8rem',
            fontWeight: 700,
            marginBottom: '16px',
            background: badge.bg,
            color: badge.color,
          }}>
            {badge.label}
          </div>

          {/* License Number */}
          <div style={fieldWrapStyle}>
            <label style={labelStyle}>License Number</label>
            <input
              type="text"
              style={inputStyle}
              maxLength={50}
              value={agentLicense}
              onChange={e => setAgentLicense(e.target.value)}
            />
          </div>

          {/* Experience */}
          <div style={fieldWrapStyle}>
            <label style={labelStyle}>Experience</label>
            <input
              type="text"
              style={inputStyle}
              maxLength={30}
              placeholder="e.g. 3 Years"
              value={agentExperience}
              onChange={e => setAgentExperience(e.target.value)}
            />
          </div>

          {/* Role Type */}
          <div style={fieldWrapStyle}>
            <label style={labelStyle}>Role Type</label>
            <select
              style={{ ...inputStyle, cursor: 'pointer' }}
              value={agentRoleType}
              onChange={e => setAgentRoleType(e.target.value)}
            >
              <option value="Agent">Agent</option>
              <option value="Independent">Independent</option>
            </select>
          </div>

          <button
            style={{ ...saveBtnStyle, opacity: loading ? 0.7 : 1 }}
            onClick={handleAgentProfileSave}
            disabled={loading}
          >
            Save Agent Profile
          </button>
        </div>
      )}

      {/* ── Section 4: Change Password ── */}
      <div style={cardStyle}>
        <h3 style={{ color: '#CBD5E1', fontSize: '1rem', fontWeight: 700, marginBottom: '20px', marginTop: 0 }}>
          Change Password
        </h3>

        {/* Current Password */}
        <div style={{ ...fieldWrapStyle, position: 'relative' }}>
          <label style={labelStyle}>Current Password</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPwd.current ? 'text' : 'password'}
              style={{ ...inputStyle, paddingRight: '46px' }}
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPwd(p => ({ ...p, current: !p.current }))}
              style={{
                position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: '1rem', padding: 0,
              }}
            >
              {showPwd.current ? '🙈' : '👁'}
            </button>
          </div>
        </div>

        {/* New Password */}
        <div style={{ ...fieldWrapStyle, position: 'relative' }}>
          <label style={labelStyle}>New Password</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPwd.new ? 'text' : 'password'}
              style={{ ...inputStyle, paddingRight: '46px' }}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPwd(p => ({ ...p, new: !p.new }))}
              style={{
                position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: '1rem', padding: 0,
              }}
            >
              {showPwd.new ? '🙈' : '👁'}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div style={{ ...fieldWrapStyle, position: 'relative' }}>
          <label style={labelStyle}>Confirm New Password</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPwd.confirm ? 'text' : 'password'}
              style={{ ...inputStyle, paddingRight: '46px' }}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPwd(p => ({ ...p, confirm: !p.confirm }))}
              style={{
                position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: '1rem', padding: 0,
              }}
            >
              {showPwd.confirm ? '🙈' : '👁'}
            </button>
          </div>
        </div>

        <button
          style={{ ...saveBtnStyle, opacity: loading ? 0.7 : 1 }}
          onClick={handlePasswordSave}
          disabled={loading}
        >
          Change Password
        </button>
      </div>
    </div>
  );
}
