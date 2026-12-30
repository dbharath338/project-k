import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import { MODEL_STAGES } from '../data/modelRegistry';

// Zero text inside 3D canvas per PDF §6 rules; all labels are in accessible HTML UI.
function StageNode({ stage, active, onSelect }) {
  return (
    <group position={stage.position} onClick={() => onSelect(stage.id)}>
      <mesh scale={active ? 1.28 : 1}>
        <dodecahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          color={stage.color}
          emissive={stage.color}
          emissiveIntensity={active ? 0.9 : 0.2}
          roughness={0.35}
          metalness={0.2}
        />
      </mesh>
    </group>
  );
}

export default function Pipeline3D({ activeStageId, onSelectStage }) {
  const points = MODEL_STAGES.map((s) => s.position);

  return (
    <div className="h-72 w-full overflow-hidden rounded-2xl bg-[#0F1F0F] sm:h-96">
      <Canvas
        dpr={[1, 1.5]}
        frameloop="demand"
        camera={{ position: [0, 2.2, 9.5], fov: 45 }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 8, 5]} intensity={1.1} />
        <Line points={points} color="#86EFAC" lineWidth={2} />
        {MODEL_STAGES.map((stage) => (
          <StageNode
            key={stage.id}
            stage={stage}
            active={stage.id === activeStageId}
            onSelect={onSelectStage}
          />
        ))}
        <OrbitControls enablePan={false} minDistance={5} maxDistance={15} />
      </Canvas>
    </div>
  );
}
