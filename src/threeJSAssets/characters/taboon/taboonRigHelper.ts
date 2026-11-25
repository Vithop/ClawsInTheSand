import * as THREE from 'three';
import { type RigJointInfo, solveTwoBoneIK } from '../../shared/rigTypes';

export const FRONT_UPPER_LEN = 0.145;
export const FRONT_LOWER_LEN = 0.15;
export const BACK_UPPER_LEN = 0.148;
export const BACK_LOWER_LEN = 0.148;

export const TORSO_REST_POS = new THREE.Vector3(0, 0.34, 0);
export const NECK_REST_POS = new THREE.Vector3(0, 0.075, 0.19);

export const LOCAL_LEFT_SHOULDER = new THREE.Vector3(-0.095, -0.02, 0.155);
export const LOCAL_RIGHT_SHOULDER = new THREE.Vector3(0.095, -0.02, 0.155);
export const LOCAL_LEFT_HIP = new THREE.Vector3(-0.105, -0.01, -0.175);
export const LOCAL_RIGHT_HIP = new THREE.Vector3(0.105, -0.01, -0.175);

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const _shoulderPos = new THREE.Vector3();
const _hipPos = new THREE.Vector3();
const _wristTarget = new THREE.Vector3();
const _hockTarget = new THREE.Vector3();
const _ankleTarget = new THREE.Vector3();
const _metaDir = new THREE.Vector3();

/**
 * Solves 2-bone IK for a Taboon front leg from local torso shoulder to paw position.
 */
export function solveTaboonFrontLeg(
  torsoMatrix: THREE.Matrix4,
  localShoulder: THREE.Vector3,
  paw: THREE.Group,
  pole: THREE.Vector3,
  upper: THREE.Group,
  elbow: THREE.Group
): void {
  _shoulderPos.copy(localShoulder).applyMatrix4(torsoMatrix);
  _wristTarget.copy(paw.position).add(new THREE.Vector3(0, 0.045, -0.004));
  solveTwoBoneIK(_shoulderPos, _wristTarget, FRONT_UPPER_LEN, FRONT_LOWER_LEN, pole, upper, elbow);
}

/**
 * Solves 3-part digitigrade IK (thigh -> knee -> shin -> hock -> metatarsus) for a hind leg.
 */
export function solveTaboonBackLeg(
  torsoMatrix: THREE.Matrix4,
  localHip: THREE.Vector3,
  paw: THREE.Group,
  pole: THREE.Vector3,
  upper: THREE.Group,
  knee: THREE.Group,
  hock: THREE.Group,
  metatarsus: THREE.Group
): void {
  _hipPos.copy(localHip).applyMatrix4(torsoMatrix);
  _ankleTarget.copy(paw.position).add(new THREE.Vector3(0, 0.038, -0.005));
  _hockTarget.copy(paw.position).add(new THREE.Vector3(0, 0.095, -0.048));

  solveTwoBoneIK(_hipPos, _hockTarget, BACK_UPPER_LEN, BACK_LOWER_LEN, pole, upper, knee);

  hock.position.copy(_hockTarget);
  _metaDir.subVectors(_ankleTarget, _hockTarget);
  const metaLen = Math.max(0.01, _metaDir.length());
  _metaDir.normalize();
  metatarsus.quaternion.setFromUnitVectors(UP_AXIS, _metaDir);
  metatarsus.scale.set(1, metaLen, 1);
}

export interface TaboonJointGroups {
  torsoGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tailBase: THREE.Group;
  tailMid1: THREE.Group;
  tailMid2: THREE.Group;
  tailTip: THREE.Group;
  frontLeftPaw: THREE.Group;
  frontRightPaw: THREE.Group;
  backLeftPaw: THREE.Group;
  backRightPaw: THREE.Group;
}

export function buildTaboonRigJoints(g: TaboonJointGroups): RigJointInfo[] {
  return [
    {
      name: 'torso',
      label: 'Torso',
      group: g.torsoGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.7, -0.7, -0.5],
      max: [0.7, 0.7, 0.5],
    },
    {
      name: 'neck',
      label: 'Neck',
      group: g.neckGroup,
      defaultRotation: [0.1, 0, 0],
      min: [-0.6, -0.7, -0.4],
      max: [0.7, 0.7, 0.4],
    },
    {
      name: 'head',
      label: 'Head',
      group: g.headGroup,
      defaultRotation: [-0.05, 0, 0],
      min: [-0.7, -0.9, -0.5],
      max: [0.7, 0.9, 0.5],
    },
    {
      name: 'jaw',
      label: 'Jaw',
      group: g.jawGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.1, -0.1, -0.1],
      max: [0.6, 0.1, 0.1],
    },
    {
      name: 'leftEar',
      label: 'Left Ear',
      group: g.leftEar,
      defaultRotation: [0.12, -0.16, 0.35],
      min: [-0.5, -0.5, -0.2],
      max: [0.6, 0.5, 0.9],
    },
    {
      name: 'rightEar',
      label: 'Right Ear',
      group: g.rightEar,
      defaultRotation: [0.12, 0.16, -0.35],
      min: [-0.5, -0.5, -0.9],
      max: [0.6, 0.5, 0.2],
    },
    {
      name: 'tailBase',
      label: 'Tail Base',
      group: g.tailBase,
      defaultRotation: [-0.85, 0, 0],
      min: [-1.4, -0.9, -0.9],
      max: [0.6, 0.9, 0.9],
    },
    {
      name: 'tailMid1',
      label: 'Tail Mid 1',
      group: g.tailMid1,
      defaultRotation: [0.42, 0, 0],
      min: [-1.0, -0.9, -0.9],
      max: [1.0, 0.9, 0.9],
    },
    {
      name: 'tailMid2',
      label: 'Tail Mid 2',
      group: g.tailMid2,
      defaultRotation: [0.35, 0, 0],
      min: [-1.0, -0.9, -0.9],
      max: [1.0, 0.9, 0.9],
    },
    {
      name: 'tailTip',
      label: 'Tail Tip',
      group: g.tailTip,
      defaultRotation: [0.22, 0, 0],
      min: [-1.0, -0.9, -0.9],
      max: [1.0, 0.9, 0.9],
    },
    {
      name: 'frontLeftPaw',
      label: 'Front L Paw',
      group: g.frontLeftPaw,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
    {
      name: 'frontRightPaw',
      label: 'Front R Paw',
      group: g.frontRightPaw,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
    {
      name: 'backLeftPaw',
      label: 'Back L Paw',
      group: g.backLeftPaw,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
    {
      name: 'backRightPaw',
      label: 'Back R Paw',
      group: g.backRightPaw,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
  ];
}
