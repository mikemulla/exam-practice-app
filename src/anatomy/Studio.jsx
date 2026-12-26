// Studio light for the anatomy models: a warm key from the upper left of the viewer, a cool rim from
// behind, and soft reflections. The shadow in grooves and under muscles is baked into the model files
// (vertex colours), so phones do no extra shadow work.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const KEY = new THREE.Vector3(-0.55, 0.75, 1); // right, up, towards the viewer
const RIM = new THREE.Vector3(0.9, 0.35, -0.9);
const FILL = new THREE.Vector3(0.9, -0.25, 0.8);

export default function Studio() {
  const get = useThree((s) => s.get);
  const key = useRef();
  const rim = useRef();
  const fill = useRef();

  useEffect(() => {
    const { gl, scene } = get();
    const maker = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const soft = maker.fromScene(room, 0.05);
    room.dispose();
    maker.dispose();
    const before = [scene.environment, scene.environmentIntensity, gl.toneMapping, gl.toneMappingExposure];
    scene.environment = soft.texture;
    scene.environmentIntensity = 0.4;
    gl.toneMapping = THREE.NeutralToneMapping; // keeps tissue colours true; the default one washes them out
    gl.toneMappingExposure = 1.02;
    return () => {
      [scene.environment, scene.environmentIntensity, gl.toneMapping, gl.toneMappingExposure] = before;
      soft.dispose();
    };
  }, [get]);

  // The lights turn with the viewer, so the side being looked at is always well lit and never flat.
  useFrame(({ controls, camera }) => {
    const target = controls?.target;
    if (!target) return;
    const reach = Math.max(camera.position.distanceTo(target), 0.1);
    for (const [light, from] of [[key, KEY], [rim, RIM], [fill, FILL]]) {
      if (!light.current) continue;
      light.current.position.copy(from).applyQuaternion(camera.quaternion).multiplyScalar(reach).add(target);
      light.current.target.position.copy(target);
      light.current.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <directionalLight ref={key} intensity={1.75} color="#fff6ea" />
      <directionalLight ref={rim} intensity={1.25} color="#a9ccff" />
      <directionalLight ref={fill} intensity={0.35} color="#dfe8ff" />
    </>
  );
}
