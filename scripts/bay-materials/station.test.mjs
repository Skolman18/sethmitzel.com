// Run check-build.mjs first to install the repository's pinned Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as Three from '../../.agent/bay-tools/node_modules/three/build/three.module.js';

function setup() {
  const window = {};
  const context = new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  const document = {createElement:()=>({getContext:()=>context})};
  vm.runInNewContext(readFileSync(new URL('../../billionaire-list/bay2/gas.js',import.meta.url),'utf8'),
    {window,document,queueMicrotask});
  const loads = [];
  const T = {...Three, TextureLoader:class {load(url,done){loads.push([url,done]);}}};
  const world = new T.Group(), root = new T.Group();
  world.add(root);
  const room = {id:'gas',x:1113,z:-750,W:28,H:4.5,racks:[[1,2,3,1,0,.2,.34]]};
  return {world,root,room,loads,install:()=>window.detailGasStation(T,root,room)};
}

function compile(material) {
  const shader = {...Three.ShaderLib.standard, uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
}

test('station stays local and the hardware uses the existing batches',()=>{
  const {world,root,room,loads,install}=setup();
  room.id='other';
  install();
  assert.equal(root.children.length,0);
  room.id='gas';
  install();
  const racks=root.getObjectByName('On the Run • shelf hardware');
  const pumps=world.getObjectByName('Forecourt trim');
  for(const mesh of [racks,pumps]){
    assert.ok(mesh.isInstancedMesh && mesh.instanceColor.count===mesh.count);
    assert.match(compile(mesh.material).fragmentShader,/metalnessFactor = mix/);
  }
  assert.equal(loads.length,0);
  const floor=root.getObjectByName('On the Run • polished tile');
  assert.equal(floor.material.uniforms.tileGrid.value.y,30);
  floor.onBeforeRender();
  floor.onBeforeRender();
  assert.equal(loads.length,2);
  racks.material.userData.room=1;
  loads[0][1](new Three.Texture());
  assert.equal(compile(racks.material).uniforms.aisleLight,undefined);
});

test('shared product material keeps separate finishes, label slots and pickup matrices',async()=>{
  const {root,loads,install}=setup();
  install();
  const shared=new Three.MeshStandardMaterial();
  shared.userData.room=1;
  const add=kind=>{
    const stock=new Three.InstancedMesh(new Three.BoxGeometry(),[shared],2);
    stock.geometry.userData.sculpted=kind;
    stock.userData.keep=1;
    stock.setMatrixAt(1,new Three.Matrix4().makeTranslation(1,.2,-8));
    root.add(stock);
    return stock;
  };
  const foil=add('foil');
  root.getObjectByName('On the Run • polished tile').onBeforeRender();
  loads[0][1](new Three.Texture());
  const drink=add('drink');
  await Promise.resolve();
  for(const [stock,value] of [[foil,-1],[drink,1]]){
    assert.equal(stock.material.length,1);
    assert.equal(compile(stock.material[0]).uniforms.gasFinish.value,value);
    const matrix=new Three.Matrix4();
    stock.getMatrixAt(1,matrix);
    assert.equal(matrix.elements[14],-8);
  }
  assert.equal(foil.material[0].customProgramCacheKey(),drink.material[0].customProgramCacheKey());
});

test('cooler glass remains attached to the moving hinge, even if lighting loads late',()=>{
  const {root,loads,install}=setup();
  const hinge=new Three.Group();
  hinge.position.set(-.48,0,-7.61);
  hinge.userData.move=1;
  const glass=new Three.MeshPhysicalMaterial({transparent:true,depthWrite:false});
  glass.userData.room=1;
  const pane=new Three.Mesh(new Three.BoxGeometry(.92,2.22,.012),glass);
  pane.position.set(.48,1.27,0);
  hinge.add(pane);
  root.add(hinge);
  install();
  root.getObjectByName('On the Run • polished tile').onBeforeRender();
  hinge.rotation.y=-1.43;
  const open=pane.getWorldPosition(new Three.Vector3());
  assert.equal(pane.material,glass);
  loads[0][1](new Three.Texture());
  assert.equal(pane.parent,hinge);
  assert.ok(pane.getWorldPosition(new Three.Vector3()).equals(open));
  assert.equal(pane.material.depthWrite,false);
  assert.match(compile(pane.material).fragmentShader,/#define GAS_GLASS/);
});
