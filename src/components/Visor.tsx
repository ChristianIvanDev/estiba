import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Contenedor } from '../core/contenedores';
import type { CargaContenedor } from '../core/acomodo';
import type { Renglon } from '../core/carga';
import { colorDe } from '../core/carga';

export type Vista = 'puerta' | 'lado' | 'arriba' | 'libre';

interface Props {
  contenedor: Contenedor;
  carga: CargaContenedor | null;
  renglones: Renglon[];
  /** Cuántas piezas se ven, en orden de carga. */
  paso: number;
  vista: Vista;
  /** Cambia cada vez que se pide la misma vista otra vez. */
  vistaPedida: number;
  oscuro: boolean;
}

const M = 0.01; // cm a metros
const TARIMA = 14; // cm de base de madera que se dibuja en las tarimas

/**
 * La escena 3D. Ejes de three: x a lo largo (la puerta en x = largo), y hacia arriba, z a lo ancho.
 * Solo se dibuja cuando algo cambia: no hay ciclo de animación corriendo de fondo.
 */
export function Visor({ contenedor, carga, renglones, paso, vista, vistaPedida, oscuro }: Props) {
  const lienzo = useRef<HTMLDivElement>(null);
  const [sin3d, setSin3d] = useState(false);
  const motor = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    grupoCont: THREE.Group;
    grupoCarga: THREE.Group;
    cuerpos: THREE.InstancedMesh | null;
    bordes: THREE.LineSegments | null;
    tarimas: { mesh: THREE.InstancedMesh; pasos: number[] } | null;
    marca: THREE.LineSegments;
    dibujar: () => void;
    ajustar?: () => void;
  } | null>(null);

  // Montar la escena una vez
  useEffect(() => {
    const host = lienzo.current!;
    // Hay equipos y navegadores sin 3D: ahí lo demás sigue sirviendo.
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!context) {
      setSin3d(true);
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 0.5;
    controls.maxDistance = 60;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 2.2));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(6, 12, 8);
    scene.add(sol);

    const grupoCont = new THREE.Group();
    const grupoCarga = new THREE.Group();
    scene.add(grupoCont, grupoCarga);

    const marca = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
    marca.renderOrder = 10;
    marca.visible = false;
    scene.add(marca);

    let pendiente = false;
    const dibujar = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        renderer.render(scene, camera);
      });
    };
    controls.addEventListener('change', dibujar);
    const ro = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      motor.current?.ajustar?.();
      dibujar();
    });
    ro.observe(host);
    motor.current = { renderer, scene, camera, controls, grupoCont, grupoCarga, cuerpos: null, bordes: null, tarimas: null, marca, dibujar };
    return () => {
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      motor.current = null;
    };
  }, []);

  // El contenedor: piso, aristas y la puerta
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    limpiar(m.grupoCont);
    const L = contenedor.largo * M;
    const A = contenedor.ancho * M;
    const H = contenedor.alto * M;
    const linea = oscuro ? 0x9aa3ad : 0x4b5560;
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(L, A), new THREE.MeshStandardMaterial({ color: oscuro ? 0x2a2f35 : 0xc9c4b8, roughness: 0.95 }));
    piso.rotation.x = -Math.PI / 2;
    piso.position.set(L / 2, -0.001, A / 2);
    m.grupoCont.add(piso);
    // Tablones del piso, como en un contenedor de verdad
    const tablas: number[] = [];
    for (let z = 0.15; z < A; z += 0.15) tablas.push(0, 0, z, L, 0, z);
    const gTablas = new THREE.BufferGeometry();
    gTablas.setAttribute('position', new THREE.Float32BufferAttribute(tablas, 3));
    m.grupoCont.add(new THREE.LineSegments(gTablas, new THREE.LineBasicMaterial({ color: oscuro ? 0x353b42 : 0xb5afa2 })));

    const caja = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, A)), new THREE.LineBasicMaterial({ color: linea }));
    caja.position.set(L / 2, H / 2, A / 2);
    m.grupoCont.add(caja);
    // Paredes del fondo y laterales, apenas visibles: dan la idea de caja sin tapar la carga
    const pared = new THREE.MeshBasicMaterial({ color: oscuro ? 0x8a929b : 0x6d7783, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false });
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(A, H), pared);
    fondo.rotation.y = Math.PI / 2;
    fondo.position.set(0, H / 2, A / 2);
    const izq = new THREE.Mesh(new THREE.PlaneGeometry(L, H), pared);
    izq.position.set(L / 2, H / 2, 0);
    m.grupoCont.add(fondo, izq);
    // La puerta: el claro real, que es un poco menor que el interior
    const pa = contenedor.puertaAncho * M;
    const ph = contenedor.puertaAlto * M;
    const puerta = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(pa, ph)), new THREE.LineBasicMaterial({ color: 0xd9733b }));
    puerta.rotation.y = Math.PI / 2;
    puerta.position.set(L, ph / 2, A / 2);
    m.grupoCont.add(puerta);
    m.dibujar();
  }, [contenedor, oscuro]);

  // La carga: una malla por instancias para las piezas, otra para las bases de tarima y las aristas juntas
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    limpiar(m.grupoCarga);
    m.cuerpos = m.bordes = m.tarimas = null;
    if (!carga || !carga.colocadas.length) {
      m.dibujar();
      return;
    }
    const cs = carga.colocadas; // ya vienen en orden de carga
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0.5, 0.5, 0.5);
    const cuerpos = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0 }), cs.length);
    const tarimasIdx = cs.filter((c) => renglones[c.renglon]?.tipo === 'tarima' && !c.volteada);
    const tarimas = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.9 }), Math.max(1, tarimasIdx.length));
    const mat = new THREE.Matrix4();
    const col = new THREE.Color();
    const bordes: number[] = [];
    const sep = 0.004; // un respiro entre piezas para que se distingan
    cs.forEach((c, i) => {
      const esTarima = renglones[c.renglon]?.tipo === 'tarima' && !c.volteada;
      const base = esTarima ? Math.min(TARIMA, c.h * 0.4) : 0;
      mat.makeScale(c.l * M - sep, (c.h - base) * M - sep, c.a * M - sep).setPosition(c.x * M + sep / 2, (c.z + base) * M, c.y * M + sep / 2);
      cuerpos.setMatrixAt(i, mat);
      cuerpos.setColorAt(i, col.set(colorDe(c.renglon)));
      const x0 = c.x * M,
        x1 = (c.x + c.l) * M,
        y0 = c.z * M,
        y1 = (c.z + c.h) * M,
        z0 = c.y * M,
        z1 = (c.y + c.a) * M;
      // 12 aristas
      bordes.push(
        x0, y0, z0, x1, y0, z0, x1, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0, z1, x0, y0, z1, x0, y0, z0,
        x0, y1, z0, x1, y1, z0, x1, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1, z1, x0, y1, z1, x0, y1, z0,
        x0, y0, z0, x0, y1, z0, x1, y0, z0, x1, y1, z0, x1, y0, z1, x1, y1, z1, x0, y0, z1, x0, y1, z1,
      );
    });
    tarimasIdx.forEach((c, i) => {
      const base = Math.min(TARIMA, c.h * 0.4);
      mat.makeScale(c.l * M - 0.004, base * M, c.a * M - 0.004).setPosition(c.x * M + 0.002, c.z * M, c.y * M + 0.002);
      tarimas.setMatrixAt(i, mat);
    });
    const gB = new THREE.BufferGeometry();
    gB.setAttribute('position', new THREE.Float32BufferAttribute(bordes, 3));
    const lineas = new THREE.LineSegments(gB, new THREE.LineBasicMaterial({ color: oscuro ? 0x0d0f12 : 0x2b2118, transparent: true, opacity: 0.45 }));
    m.grupoCarga.add(cuerpos, tarimas, lineas);
    m.cuerpos = cuerpos;
    m.bordes = lineas;
    m.tarimas = { mesh: tarimas, pasos: tarimasIdx.map((c) => c.paso) };
    tarimas.visible = tarimasIdx.length > 0;
  }, [carga, renglones, oscuro]);

  // Qué tanto se ve: las primeras `paso` piezas, y un marco en la última
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const n = carga ? Math.min(paso, carga.colocadas.length) : 0;
    if (m.cuerpos) m.cuerpos.count = n;
    if (m.bordes) m.bordes.geometry.setDrawRange(0, n * 24);
    if (m.tarimas) m.tarimas.mesh.count = m.tarimas.pasos.filter((p) => p <= n).length;
    const ultima = carga && n > 0 && n < carga.colocadas.length ? carga.colocadas[n - 1] : null;
    m.marca.visible = !!ultima;
    if (ultima) {
      m.marca.scale.set(ultima.l * M + 0.01, ultima.h * M + 0.01, ultima.a * M + 0.01);
      m.marca.position.set((ultima.x + ultima.l / 2) * M, (ultima.z + ultima.h / 2) * M, (ultima.y + ultima.a / 2) * M);
      (m.marca.material as THREE.LineBasicMaterial).color.set(oscuro ? 0xffffff : 0x111111);
    }
    m.dibujar();
  }, [carga, paso, oscuro]);

  // La cámara
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    m.ajustar = () => {
    const L = contenedor.largo * M;
    const A = contenedor.ancho * M;
    const H = contenedor.alto * M;
    const centro = new THREE.Vector3(L / 2, H / 2, A / 2);
    // Distancia para que quepa todo el contenedor según el ángulo de la cámara y la forma del lienzo
    const fv = THREE.MathUtils.degToRad(m.camera.fov);
    const fh = 2 * Math.atan(Math.tan(fv / 2) * m.camera.aspect);
    const cabe = (radio: number) => radio / Math.sin(Math.min(fv, fh) / 2);
    const radio = 0.5 * Math.hypot(L, A, H);
    const dir: Record<Exclude<Vista, 'puerta'>, THREE.Vector3> = {
      libre: new THREE.Vector3(0.62, 0.5, 0.6),
      lado: new THREE.Vector3(0, 0.12, 1),
      arriba: new THREE.Vector3(0, 1, 0.002),
    };
    if (vista === 'puerta') {
      // Parado frente a la puerta, viendo hacia el fondo
      const d = cabe(0.5 * Math.hypot(A, H));
      m.camera.position.set(L + d, H * 0.62, A / 2 + 0.25);
      m.controls.target.set(L * 0.5, H * 0.45, A / 2);
    } else {
      const fondo = vista === 'libre' ? 0.92 : vista === 'lado' ? 0.62 : 0.6;
      m.camera.position.copy(centro).addScaledVector(dir[vista].normalize(), cabe(radio) * fondo);
      m.controls.target.copy(centro);
    }
    m.controls.update();
    m.dibujar();
    };
    m.ajustar();
  }, [contenedor, vista, vistaPedida]);

  return (
    <div className="visor-lienzo" ref={lienzo}>
      {sin3d && <p className="sin-3d">Este navegador no puede mostrar el 3D. El acomodo y sus cifras sí están calculados.</p>}
    </div>
  );
}

function limpiar(g: THREE.Group) {
  for (const o of [...g.children]) {
    g.remove(o);
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  }
}
