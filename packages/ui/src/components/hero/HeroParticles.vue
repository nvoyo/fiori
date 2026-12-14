<script setup lang="ts">
import { useLoop, useTresContext } from "@tresjs/core";
import {
	BufferAttribute,
	BufferGeometry,
	Plane,
	Points,
	Raycaster,
	ShaderMaterial,
	Vector2,
	Vector3,
} from "three";
import { onMounted, onUnmounted } from "vue";

// The reference's perspective particle surface, with the fragment tone supplied by the site theme.
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uSize;
  varying float vH;
  void main() {
    vec3 p = position;
    float w = sin(p.x * 1.3 + uTime * 0.35) * 0.35
            + sin(p.y * 1.7 - uTime * 0.28) * 0.3
            + sin((p.x + p.y) * 0.8 + uTime * 0.2) * 0.25;
    float d = distance(p.xy, uMouse);
    float ripple = exp(-d * d * 0.9) * sin(d * 7.0 - uTime * 3.0) * 0.55;
    p.z = w + ripple;
    vH = p.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (1.0 / -mv.z) * (1.0 + p.z * 0.35);
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 uInk;
  uniform float uContrastBoost;
  varying float vH;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float edge = 1.0 - smoothstep(0.35, 0.5, r);
    float light = clamp(0.22 + vH * 0.5, 0.08, 0.9);
    float dark = clamp(0.48 + vH * 0.53, 0.26, 0.95);
    float a = edge * mix(light, dark, uContrastBoost);
    gl_FragColor = vec4(uInk, a);
  }
`;

const compact = window.innerWidth < 768;
const count = compact ? 90 : 150;
const width = compact ? 11 : 16;
const positions = new Float32Array(count * count * 3);
for (let x = 0; x < count; x++) {
	for (let y = 0; y < count; y++) {
		const index = (x * count + y) * 3;
		positions[index] = (x / (count - 1) - 0.5) * width;
		positions[index + 1] = (y / (count - 1) - 0.5) * width;
	}
}

// [DOC] https://threejs.org/docs/#api/en/materials/ShaderMaterial
const geometry = new BufferGeometry();
geometry.setAttribute("position", new BufferAttribute(positions, 3));
const uniforms = {
	uTime: { value: 0 },
	uSize: { value: 0 },
	uMouse: { value: new Vector2(99, 99) },
	uInk: { value: new Vector3() },
	uContrastBoost: { value: 0 },
};
const material = new ShaderMaterial({
	vertexShader,
	fragmentShader,
	uniforms,
	transparent: true,
	depthWrite: false,
});
const points = new Points(geometry, material);
points.rotation.x = -1.05;
points.position.y = -0.6;

// [DOC] https://docs.tresjs.org/api/composables/use-loop
// [TYPES] @tresjs/core@5.12.0/dist/index-Db13D0ot.d.ts
const { camera, renderer, sizes } = useTresContext();
const { start, stop, onBeforeRender } = useLoop();
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const ray = new Raycaster();
const plane = new Plane();
const normal = new Vector3();
const ndc = new Vector2();
const hit = new Vector3();
const target = new Vector2(99, 99);
let visible = true;
let intersection: IntersectionObserver | undefined;
const root = document.documentElement;
const theme = new MutationObserver(updateInk);

function updateInk() {
	const style = getComputedStyle(root);
	const tone = style
		.getPropertyValue("--editorial-particle-tone")
		.trim()
		.split(/\s+/)
		.map(Number);
	uniforms.uInk.value.set(tone[0] ?? 0, tone[1] ?? 0, tone[2] ?? 0);
	uniforms.uContrastBoost.value = Number(
		style.getPropertyValue("--editorial-particle-boost"),
	);
}

function onPointer(event: PointerEvent) {
	if (
		!visible ||
		motion.matches ||
		event.pointerType === "touch" ||
		!camera.activeCamera.value
	)
		return;
	const rect = renderer.instance.domElement.getBoundingClientRect();
	if (
		!rect.width ||
		!rect.height ||
		event.clientY < rect.top ||
		event.clientY > rect.bottom
	)
		return;
	ndc.set(
		((event.clientX - rect.left) / rect.width) * 2 - 1,
		-((event.clientY - rect.top) / rect.height) * 2 + 1,
	);
	points.updateMatrixWorld();
	plane.setFromNormalAndCoplanarPoint(
		normal.set(0, 0, 1).transformDirection(points.matrixWorld),
		points.position,
	);
	ray.setFromCamera(ndc, camera.activeCamera.value);
	if (ray.ray.intersectPlane(plane, hit)) {
		points.worldToLocal(hit);
		target.set(hit.x, hit.y);
	}
}

const frame = onBeforeRender(({ elapsed }) => {
	const pixelRatio =
		"getPixelRatio" in renderer.instance
			? renderer.instance.getPixelRatio()
			: Math.min(devicePixelRatio, 2);
	uniforms.uSize.value =
		sizes.height.value *
		pixelRatio *
		(compact ? 0.011 : 0.0085) *
		(1 + uniforms.uContrastBoost.value * 0.4);
	uniforms.uTime.value = motion.matches ? 0 : elapsed;
	if (motion.matches) uniforms.uMouse.value.set(99, 99);
	else if (uniforms.uMouse.value.x > 90) uniforms.uMouse.value.copy(target);
	else uniforms.uMouse.value.lerp(target, 0.08);
});

onMounted(() => {
	updateInk();
	theme.observe(root, { attributes: true, attributeFilter: ["class"] });
	window.addEventListener("pointermove", onPointer, { passive: true });
	intersection = new IntersectionObserver(([entry]) => {
		visible = entry?.isIntersecting ?? false;
		if (visible) start();
		else stop();
	});
	intersection.observe(renderer.instance.domElement);
});

onUnmounted(() => {
	frame.off();
	window.removeEventListener("pointermove", onPointer);
	intersection?.disconnect();
	theme.disconnect();
	geometry.dispose();
	material.dispose();
});
</script>

<template>
	<!-- [DOC] https://docs.tresjs.org/api/advanced/primitives -->
	<primitive :object="points" />
</template>
