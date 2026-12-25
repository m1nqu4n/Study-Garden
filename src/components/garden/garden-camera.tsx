"use client";

import * as React from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, OrthographicCamera } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useGardenUiStore } from "@/stores/study-store";

const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0);
const INITIAL_POSITION = new THREE.Vector3(13, 11, 13);
const DESIRED_TARGET = new THREE.Vector3();
const CURRENT_TARGET = new THREE.Vector3();

export function GardenCamera({
  radius,
  zoomPreference,
  autoRotate,
}: {
  radius: number;
  zoomPreference: number;
  autoRotate: boolean;
}) {
  const controlsRef = React.useRef<OrbitControlsImpl>(null);
  const { size, invalidate, gl } = useThree();
  const cameraRequest = useGardenUiStore((s) => s.cameraRequest);
  const selectTree = useGardenUiStore((s) => s.selectTree);

  const baseZoom = React.useMemo(() => {
    const screen = size.width < 640 ? 26 : size.width < 1024 ? 33 : 40;
    return Math.max(10, screen * zoomPreference * Math.min(1, 7.5 / Math.max(7.5, radius)));
  }, [size.width, zoomPreference, radius]);

  const desiredZoom = React.useRef(baseZoom);
  const transitioning = React.useRef(false);
  const resettingView = React.useRef(false);
  const hadFocus = React.useRef(false);

  React.useEffect(() => {
    const focused = !!cameraRequest;
    if (!focused && !hadFocus.current) return;
    hadFocus.current = focused;
    resettingView.current = false;
    if (cameraRequest) {
      DESIRED_TARGET.set(cameraRequest.x, 0, cameraRequest.z);
      desiredZoom.current = baseZoom * 1.65;
    } else {
      DESIRED_TARGET.copy(DEFAULT_TARGET);
      desiredZoom.current = baseZoom;
    }
    transitioning.current = true;
    invalidate();
  }, [cameraRequest, baseZoom, invalidate]);

  React.useEffect(() => {
    const element = gl.domElement;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 20 : event.deltaY;
      const factor = Math.exp(-delta * 0.0015);
      desiredZoom.current = Math.min(90, Math.max(10, desiredZoom.current * factor));
      transitioning.current = true;
      invalidate();
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [gl, invalidate]);

  React.useEffect(() => {
    const onCommand = (event: Event) => {
      const detail = (event as CustomEvent<{ type: string; factor?: number }>).detail;
      if (detail.type === "zoom") {
        desiredZoom.current = Math.min(90, Math.max(10, desiredZoom.current * (detail.factor ?? 1.2)));
      } else if (detail.type === "reset") {
        DESIRED_TARGET.copy(DEFAULT_TARGET);
        desiredZoom.current = baseZoom;
        resettingView.current = true;
        hadFocus.current = false;
        selectTree(null);
      }
      transitioning.current = true;
      invalidate();
    };
    window.addEventListener("garden:camera", onCommand);
    return () => window.removeEventListener("garden:camera", onCommand);
  }, [baseZoom, invalidate, selectTree]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const ortho = controls.object as THREE.OrthographicCamera;
    if (!ortho.isOrthographicCamera) return;
    const step = Math.min(1, delta * 5);
    let changed = false;

    if (Math.abs(ortho.zoom - desiredZoom.current) > 0.05) {
      ortho.zoom += (desiredZoom.current - ortho.zoom) * step;
      if (Math.abs(ortho.zoom - desiredZoom.current) <= 0.05) ortho.zoom = desiredZoom.current;
      ortho.updateProjectionMatrix();
      changed = true;
    }

    if (resettingView.current) {
      ortho.position.lerp(INITIAL_POSITION, step);
      if (ortho.position.distanceTo(INITIAL_POSITION) < 0.02) {
        ortho.position.copy(INITIAL_POSITION);
        resettingView.current = false;
      }
      changed = true;
    }

    if (transitioning.current) {
      CURRENT_TARGET.copy(controls.target);
      CURRENT_TARGET.lerp(DESIRED_TARGET, step);
      controls.target.copy(CURRENT_TARGET);
      if (CURRENT_TARGET.distanceTo(DESIRED_TARGET) < 0.02) {
        controls.target.copy(DESIRED_TARGET);
        transitioning.current = false;
      }
      changed = true;
    }

    if (changed || autoRotate) {
      controls.update();
      invalidate();
    }
  });

  return (
    <>
      <OrthographicCamera makeDefault position={[13, 11, 13]} zoom={baseZoom} near={-60} far={120} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping={false}
        minPolarAngle={0.45}
        maxPolarAngle={1.18}
        enableZoom={false}
        autoRotate={autoRotate}
        autoRotateSpeed={0.45}
        onStart={() => {
          resettingView.current = false;
          transitioning.current = false;
        }}
        onChange={() => invalidate()}
      />
    </>
  );
}
