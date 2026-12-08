import * as THREE from 'three';

/**
 * A unicorn's mark, drawn simply: a flat shape this wide (m), facing +z, centred on the origin. A
 * heart, or a five-pointed star (anything else is drawn as a star till it has its own shape).
 */
export function markGeometry(shape: string, size: number): THREE.BufferGeometry {
  const s = size / 2;
  const outline = new THREE.Shape();
  if (shape === 'heart') {
    outline.moveTo(0, -s);
    outline.bezierCurveTo(-s * 0.2, -s * 0.55, -s, -s * 0.25, -s, s * 0.25);
    outline.bezierCurveTo(-s, s * 0.8, -s * 0.2, s * 0.9, 0, s * 0.4);
    outline.bezierCurveTo(s * 0.2, s * 0.9, s, s * 0.8, s, s * 0.25);
    outline.bezierCurveTo(s, -s * 0.25, s * 0.2, -s * 0.55, 0, -s);
  } else {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = (i * Math.PI) / 5;
      const x = Math.sin(a) * r;
      const y = Math.cos(a) * r;
      if (i === 0) outline.moveTo(x, y);
      else outline.lineTo(x, y);
    }
    outline.closePath();
  }
  const geometry = new THREE.ShapeGeometry(outline, 10);
  geometry.center();
  return geometry;
}
