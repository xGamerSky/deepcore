/**
 * Gezielte Babylon.js-Importe (statt des kompletten '@babylonjs/core'-Pakets).
 * So landet nur das im Bundle, was DEEPCORE wirklich nutzt – das Spiel lädt deutlich schneller.
 * Neue Babylon-Klassen bitte hier ergänzen und von hier importieren.
 */
export { Engine } from '@babylonjs/core/Engines/engine.js';
export { Scene } from '@babylonjs/core/scene.js';
export { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
export { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
export { PointLight } from '@babylonjs/core/Lights/pointLight.js';
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
export { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
export { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters.js';
export { Effect } from '@babylonjs/core/Materials/effect.js';
export { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
export { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
export { ProceduralTexture } from '@babylonjs/core/Materials/Textures/Procedurals/proceduralTexture.js';
export { ToHalfFloat } from '@babylonjs/core/Misc/halfFloat.js';
export { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
export { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture.js';
export { Plane } from '@babylonjs/core/Maths/math.plane.js';
export { Mesh } from '@babylonjs/core/Meshes/mesh.js';
export { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
export { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
export { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
export { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
export { Vector2, Vector3, Vector4, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';

export { OverrideMatrixFunctions } from '@babylonjs/core/Materials/floatingOriginMatrixOverrides.js';
export { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
export { PostProcess } from '@babylonjs/core/PostProcesses/postProcess.js';
export { fxaaPixelShader } from '@babylonjs/core/Shaders/fxaa.fragment.js';
import '@babylonjs/core/Shaders/fxaa.vertex.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';

// Seiteneffekte: Instanzen, Thin Instances, dynamische Texturen
import '@babylonjs/core/Meshes/instancedMesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js';
// Sichtbarkeitsabfrage der Grafikkarte (Wasserspiegelung nur, wenn die Wasserfläche nicht verdeckt ist)
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.query.js';
import '@babylonjs/core/Engines/Extensions/engine.query.js';
import '@babylonjs/core/Rendering/boundingBoxRenderer.js';
// Zeichenausschnitt für das Spiegelbild
import '@babylonjs/core/Engines/thinEngine.scissor.js';
export { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
